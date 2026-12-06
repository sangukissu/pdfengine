/**
 * Unified Cloudflare bindings (D1 + R2 + RateLimiters + PDF_ENGINE Service Binding).
 * In `next dev`, seamlessly falls back to Node's built-in SQLite + local disk R2 bucket
 * (see dev-bindings.ts) so the entire app runs locally with ZERO external services.
 */

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{
    results: T[];
    meta: { changes?: number; last_row_id?: number | null };
  }>;
  run(): Promise<{ meta: { changes?: number; last_row_id?: number | null } }>;
}

export interface D1Like {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown[]>;
  exec(sql: string): Promise<unknown>;
}

export interface R2ObjectHeadLike {
  size: number;
  httpMetadata?: { contentType?: string };
}

export interface R2ObjectLike extends R2ObjectHeadLike {
  body: ReadableStream<Uint8Array>;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

export interface R2ListResultLike {
  objects: Array<{ key: string }>;
  truncated: boolean;
  cursor?: string;
}

export interface R2BucketLike {
  head?(key: string): Promise<R2ObjectHeadLike | null>;
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | Uint8Array | string | null,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
  list(options?: { prefix?: string; cursor?: string; limit?: number }): Promise<R2ListResultLike>;
}

export interface RateLimiterLike {
  limit(input: { key: string }): Promise<{ success: boolean }>;
}

export interface ServiceFetcherLike {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface AppBindings {
  db: D1Like;
  bucket: R2BucketLike;
  /** Uploads per signed-in account (6 a minute). */
  uploadLimiter: RateLimiterLike | null;
  /** Public forms such as the invoice request, per IP (5 a minute). */
  formLimiter: RateLimiterLike | null;
  pdfEngine: ServiceFetcherLike | null;
  authSecret?: string;
  waitUntil?: (promise: Promise<unknown>) => void;
}

let devBindingsPromise: Promise<AppBindings> | undefined;

export async function getBindings(): Promise<AppBindings | null> {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return null;
  }
  if (process.env.NODE_ENV === "development" || process.env.A11Y_LOCAL_DEV === "1") {
    devBindingsPromise ??= import("./dev-bindings").then((m) => m.createDevBindings());
    return devBindingsPromise;
  }

  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env, ctx } = await getCloudflareContext({ async: true });
    const bound = env as unknown as {
      DB?: D1Like;
      DOCS_BUCKET?: R2BucketLike;
      UPLOAD_RATE_LIMITER?: RateLimiterLike;
      FORM_RATE_LIMITER?: RateLimiterLike;
      PDF_ENGINE?: ServiceFetcherLike;
      BETTER_AUTH_SECRET?: string;
    };
    if (!bound.DB || !bound.DOCS_BUCKET) return null;
    return {
      db: bound.DB,
      bucket: bound.DOCS_BUCKET,
      uploadLimiter: bound.UPLOAD_RATE_LIMITER ?? null,
      formLimiter: bound.FORM_RATE_LIMITER ?? null,
      pdfEngine: bound.PDF_ENGINE ?? null,
      authSecret: typeof bound.BETTER_AUTH_SECRET === "string" ? bound.BETTER_AUTH_SECRET : undefined,
      waitUntil: ctx && typeof ctx.waitUntil === "function" ? (p) => ctx.waitUntil(p) : undefined,
    };
  } catch {
    return null;
  }
}

export function scheduleBackground(bindings: AppBindings, promise: Promise<unknown>): void {
  const safe = promise.catch(() => {});
  if (bindings.waitUntil) {
    bindings.waitUntil(safe);
  }
}
