import type { AppBindings } from "../cf/bindings";
import type { AuditReport } from "./ast-schema";
import { isProductionRuntime } from "./r2-signed";

export type EnginePath =
  | "/audit"
  | "/preview"
  | "/health"
  | "/extract"
  | "/extract-async"
  | "/compile"
  | "/jobs/extract"
  | "/jobs/compile";

const FAST_LANE_PATHS = new Set<EnginePath>(["/audit", "/preview", "/health"]);
const FAST_LANE_SHARDS = ["audit-0", "audit-1"] as const;
const HEAVY_LANE_SHARDS = ["worker-0", "worker-1", "worker-2"] as const;

let warmRr = 0;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function shardForEngineCall(path: EnginePath, documentId?: string): string {
  const isFast = FAST_LANE_PATHS.has(path);
  const pool = isFast ? FAST_LANE_SHARDS : HEAVY_LANE_SHARDS;
  const idx = documentId ? hashString(documentId) % pool.length : warmRr++ % pool.length;
  return pool[idx]!;
}

function getEngineSecret(): string {
  const secret = process.env.ENGINE_SHARED_SECRET?.trim() || "";
  if (!secret && isProductionRuntime()) {
    throw new Error("Fail-closed security error: ENGINE_SHARED_SECRET must be set in production");
  }
  return secret;
}

function mapLocalDevPath(path: EnginePath): string {
  if (path === "/extract-async") return "/jobs/extract";
  return path;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function drainBody(res: Response): Promise<void> {
  try {
    await res.body?.cancel();
  } catch {}
}

export interface EngineCallOptions {
  documentId?: string;
  timeoutMs?: number;
  shardOverride?: string;
}

export async function callPdfEngine<T>(
  bindings: AppBindings,
  path: EnginePath,
  payload?: unknown,
  options: EngineCallOptions = {}
): Promise<T> {
  const secret = getEngineSecret();
  const shard = options.shardOverride || shardForEngineCall(path, options.documentId);
  const timeoutMs = options.timeoutMs ?? 120_000;

  const headers: Record<string, string> = {
    "x-engine-shard": shard,
    ...(payload !== undefined ? { "content-type": "application/json" } : {}),
    ...(secret ? { "x-engine-secret": secret } : {}),
  };

  const method = payload !== undefined ? "POST" : "GET";
  const body = payload !== undefined ? JSON.stringify(payload) : undefined;
  const signal = AbortSignal.timeout(timeoutMs);

  let response: Response;
  if (bindings.pdfEngine) {
    const req = new Request(`https://a11ypdf-engine.internal${path}`, {
      method,
      headers,
      body,
      signal,
    });
    response = await bindings.pdfEngine.fetch(req, { signal });
  } else {
    const localPath = mapLocalDevPath(path);
    const baseUrl = (process.env.PDF_ENGINE_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
    response = await fetch(`${baseUrl}${localPath}`, {
      method,
      headers,
      body,
      signal,
    });
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    const error = new Error(
      `PDF Engine ${path} failed (HTTP ${response.status}): ${errText.slice(0, 400)}`
    ) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return (await response.json()) as T;
}

export interface AuditPdfPayload {
  document_id: string;
  source_url: string;
  filename: string;
  asset_upload_prefix_url?: string;
}

/**
 * Calls idempotent Fast Lane `/audit` with 2x backoff retry (3s, 6s) on
 * transient 502/503 container cold-start responses.
 */
export async function auditPdf(
  bindings: AppBindings,
  payload: AuditPdfPayload,
  options: { timeoutMs?: number; retryDelaysMs?: number[] } = {}
): Promise<AuditReport> {
  const retryDelays = options.retryDelaysMs ?? [3_000, 6_000];
  const timeoutMs = options.timeoutMs ?? 90_000;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      return await callPdfEngine<AuditReport>(bindings, "/audit", payload, {
        documentId: payload.document_id,
        timeoutMs,
      });
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number } | null)?.status;
      const retryable = status === 502 || status === 503;
      if (!retryable || attempt >= retryDelays.length) {
        throw err;
      }
      await sleep(retryDelays[attempt]!);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Audit failed after retries");
}

/**
 * Non-blocking warm-up ping fired during `POST /api/documents/init` so the
 * Fast Lane container (`audit-0` / `audit-1`) boots while the browser uploads.
 */
export async function warmAuditContainer(
  bindings: AppBindings,
  documentId?: string
): Promise<void> {
  try {
    const secret = process.env.ENGINE_SHARED_SECRET?.trim() || "";
    const shard = shardForEngineCall("/health", documentId);
    const signal = AbortSignal.timeout(15_000);
    const headers: Record<string, string> = {
      "x-engine-shard": shard,
      ...(secret ? { "x-engine-secret": secret } : {}),
    };

    let res: Response;
    if (bindings.pdfEngine) {
      res = await bindings.pdfEngine.fetch(
        new Request("https://a11ypdf-engine.internal/health", {
          method: "GET",
          headers,
          signal,
        }),
        { signal }
      );
    } else {
      const baseUrl = (process.env.PDF_ENGINE_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
      res = await fetch(`${baseUrl}/health`, { method: "GET", headers, signal });
    }
    await drainBody(res);
  } catch {
    // Best-effort warm-up only; never block or fail init
  }
}
