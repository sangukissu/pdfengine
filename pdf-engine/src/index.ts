import { Container, type StopParams } from "@cloudflare/containers";

export interface EngineEnv {
  PDF_ENGINE_CONTAINER: DurableObjectNamespace<PDFEngineContainer>;
  ENGINE_SHARED_SECRET?: string;
  ENVIRONMENT?: string;
  GEMINI_API_KEY?: string;
  GEMINI_PRIMARY_MODEL?: string;
  GEMINI_FALLBACK_MODEL?: string;
}

type JobType = "extract" | "compile";

interface ActiveJob {
  document_id: string;
  job_type: JobType;
  callback_url?: string;
  callback_secret?: string;
  started_at: string;
}

const ACTIVE_JOBS_KEY = "activeJobs";
const FAST_LANE_SHARDS = new Set(["audit-0", "audit-1"]);
const HEAVY_LANE_SHARDS = new Set(["worker-0", "worker-1", "worker-2"]);
const ALL_VALID_SHARDS = new Set([...FAST_LANE_SHARDS, ...HEAVY_LANE_SHARDS]);

const EXTRACT_TIMEOUT_MS = 12 * 60_000;
const COMPILE_TIMEOUT_MS = 8 * 60_000;
const HEARTBEAT_INTERVAL_MS = 60_000;

function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i]! ^ bb[i]!;
  }
  return diff === 0;
}

function resolveShardName(request: Request, pathname: string): string {
  const requested = (
    request.headers.get("x-engine-shard") ??
    request.headers.get("x-document-shard") ??
    ""
  ).trim();

  if (ALL_VALID_SHARDS.has(requested)) {
    return requested;
  }

  // Safe default lane fallback: separate heavy jobs from fast audits/previews
  if (
    pathname === "/jobs/extract" ||
    pathname === "/extract-async" ||
    pathname === "/extract" ||
    pathname === "/jobs/compile" ||
    pathname === "/compile"
  ) {
    return "worker-0";
  }
  return "audit-0";
}

export class PDFEngineContainer extends Container<EngineEnv> {
  defaultPort = 8080;
  sleepAfter = "6m";

  private storageQueue: Promise<void> = Promise.resolve();

  constructor(ctx: ConstructorParameters<typeof Container<EngineEnv>>[0], env: EngineEnv) {
    super(ctx, env);
    this.envVars = {
      ENGINE_SHARED_SECRET: env.ENGINE_SHARED_SECRET ?? "",
      ENVIRONMENT: env.ENVIRONMENT ?? "production",
      GEMINI_API_KEY: env.GEMINI_API_KEY ?? "",
      GEMINI_PRIMARY_MODEL: env.GEMINI_PRIMARY_MODEL ?? "gemini-3.5-flash-lite",
      GEMINI_FALLBACK_MODEL: env.GEMINI_FALLBACK_MODEL ?? "gemini-3.8-flash",
    };
  }

  private enqueueStorageOp<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.storageQueue.then(fn, fn);
    this.storageQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async getActiveJobs(): Promise<Record<string, ActiveJob>> {
    return (await this.ctx.storage.get<Record<string, ActiveJob>>(ACTIVE_JOBS_KEY)) ?? {};
  }

  private async putActiveJob(jobKey: string, job: ActiveJob): Promise<void> {
    await this.enqueueStorageOp(async () => {
      const jobs = await this.getActiveJobs();
      jobs[jobKey] = job;
      await this.ctx.storage.put(ACTIVE_JOBS_KEY, jobs);
    });
  }

  private async removeActiveJob(jobKey: string): Promise<void> {
    await this.enqueueStorageOp(async () => {
      const jobs = await this.getActiveJobs();
      if (jobKey in jobs) {
        delete jobs[jobKey];
        if (Object.keys(jobs).length === 0) {
          await this.ctx.storage.delete(ACTIVE_JOBS_KEY);
        } else {
          await this.ctx.storage.put(ACTIVE_JOBS_KEY, jobs);
        }
      }
    });
  }

  private async clearActiveJobs(): Promise<void> {
    await this.enqueueStorageOp(async () => {
      await this.ctx.storage.delete(ACTIVE_JOBS_KEY);
    });
  }

  private async postFailureCallback(job: ActiveJob, errorMessage: string): Promise<void> {
    if (!job.callback_url) return;
    const failureStatus = job.job_type === "compile" ? "compile_failed" : "failed";
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    const secret = job.callback_secret || this.env.ENGINE_SHARED_SECRET || "";
    if (secret) {
      headers["x-engine-secret"] = secret;
    }
    try {
      const resp = await fetch(job.callback_url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          document_id: job.document_id,
          job_type: job.job_type,
          event: failureStatus,
          status: failureStatus,
          error: errorMessage.slice(0, 500),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      await resp.body?.cancel().catch(() => {});
    } catch (err) {
      console.error("[pdf-engine] failure callback delivery error:", err);
    }
  }

  private async runBackgroundJob(
    jobKey: string,
    job: ActiveJob,
    targetPath: "/extract" | "/compile",
    bodyText: string,
    incomingSecret: string,
    timeoutMs: number,
  ): Promise<void> {
    await this.putActiveJob(jobKey, job);
    this.renewActivityTimeout();

    const heartbeat = setInterval(() => {
      try {
        this.renewActivityTimeout();
      } catch (err) {
        console.error("[pdf-engine] renewActivityTimeout failed:", err);
      }
    }, HEARTBEAT_INTERVAL_MS);

    let res: Response | null = null;
    try {
      const forwardHeaders = new Headers({
        "content-type": "application/json",
      });
      const secret = incomingSecret || this.env.ENGINE_SHARED_SECRET || "";
      if (secret) {
        forwardHeaders.set("x-engine-secret", secret);
      }

      res = await this.containerFetch(`http://container${targetPath}`, {
        method: "POST",
        headers: forwardHeaders,
        body: bodyText,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        const errText = (await res.text().catch(() => "")).slice(0, 500);
        const alreadyNotified = res.headers.get("x-callback-sent") === "1";
        if (!alreadyNotified) {
          await this.postFailureCallback(
            job,
            `Container ${job.job_type} returned HTTP ${res.status}: ${errText || res.statusText}`,
          );
        }
      } else {
        // Drain/cancel body to release @cloudflare/containers inflightRequests counter
        await res.body?.cancel().catch(() => {});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[pdf-engine] background ${job.job_type} job error:`, err);
      await this.postFailureCallback(job, `Container ${job.job_type} failed: ${msg}`);
    } finally {
      clearInterval(heartbeat);
      if (res?.body && !res.bodyUsed) {
        await res.body.cancel().catch(() => {});
      }
      await this.removeActiveJob(jobKey);
    }
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const isExtractJob =
      request.method === "POST" &&
      (url.pathname === "/jobs/extract" || url.pathname === "/extract-async");
    const isCompileJob = request.method === "POST" && url.pathname === "/jobs/compile";

    if (isExtractJob || isCompileJob) {
      const bodyText = await request.text();
      let parsed: {
        document_id?: unknown;
        callback_url?: unknown;
        callback_secret?: unknown;
      };
      try {
        parsed = JSON.parse(bodyText) as typeof parsed;
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }

      const documentId =
        typeof parsed.document_id === "string" && parsed.document_id.trim()
          ? parsed.document_id.trim()
          : "";
      if (!documentId) {
        return new Response(JSON.stringify({ error: "Missing document_id" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }

      const jobType: JobType = isCompileJob ? "compile" : "extract";
      const targetPath: "/extract" | "/compile" = isCompileJob ? "/compile" : "/extract";
      const timeoutMs = isCompileJob ? COMPILE_TIMEOUT_MS : EXTRACT_TIMEOUT_MS;
      const jobKey = `${jobType}:${documentId}:${crypto.randomUUID()}`;
      const job: ActiveJob = {
        document_id: documentId,
        job_type: jobType,
        callback_url:
          typeof parsed.callback_url === "string" && parsed.callback_url.trim()
            ? parsed.callback_url.trim()
            : undefined,
        callback_secret:
          typeof parsed.callback_secret === "string" && parsed.callback_secret.trim()
            ? parsed.callback_secret.trim()
            : undefined,
        started_at: new Date().toISOString(),
      };

      const incomingSecret = request.headers.get("x-engine-secret") ?? "";
      this.ctx.waitUntil(
        this.runBackgroundJob(jobKey, job, targetPath, bodyText, incomingSecret, timeoutMs),
      );

      return new Response(
        JSON.stringify({
          accepted: true,
          document_id: documentId,
          job_type: jobType,
        }),
        {
          status: 202,
          headers: { "content-type": "application/json" },
        },
      );
    }

    return super.fetch(request);
  }

  override async onStop(params: StopParams): Promise<void> {
    const jobs = await this.getActiveJobs();
    const pending = Object.values(jobs);
    if (pending.length === 0) return;

    const reason = `Container stopped mid-job (reason=${params.reason}, exitCode=${params.exitCode})`;
    try {
      await Promise.allSettled(
        pending.map((job) => this.postFailureCallback(job, reason)),
      );
    } finally {
      await this.clearActiveJobs();
    }
  }
}

export default {
  async fetch(request: Request, env: EngineEnv): Promise<Response> {
    const url = new URL(request.url);
    const isProd = (env.ENVIRONMENT ?? "production").toLowerCase() === "production";
    const expectedSecret = (env.ENGINE_SHARED_SECRET ?? "").trim();

    // Public health checks are answered here, so bots and uptime monitors never
    // wake (and bill) a container. Only the web app's warm-up ping, which carries
    // the shared secret, goes through to the container below.
    if (url.pathname === "/health" && !request.headers.has("x-engine-secret")) {
      return new Response(JSON.stringify({ ok: true, container: "not woken" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }

    // Edge secret verification before waking any container
    {
      if (!expectedSecret) {
        if (isProd) {
          return new Response(
            JSON.stringify({ error: "Engine misconfigured: ENGINE_SHARED_SECRET required in production" }),
            {
              status: 503,
              headers: { "content-type": "application/json" },
            },
          );
        }
      } else {
        const provided = request.headers.get("x-engine-secret") ?? "";
        if (!provided || !timingSafeEqualString(provided, expectedSecret)) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
      }
    }

    const shardName = resolveShardName(request, url.pathname);
    const id = env.PDF_ENGINE_CONTAINER.idFromName(shardName);
    const stub = env.PDF_ENGINE_CONTAINER.get(id);

    return stub.fetch(request);
  },
};
