/**
 * Cloudflare Worker entrypoint (wrangler.jsonc `main`).
 * - Intercepts `/api/internal/r2` BEFORE OpenNext (`next.fetch()`) for true zero-buffer
 *   streaming (<256 KB Worker RAM on 50 MB PDFs & ZIP bundles).
 * - Wraps OpenNext's generated Next.js Worker (`.open-next/worker.js`).
 * - Runs scheduled crons for stale-job refunds (every 15m) and, hourly, deletes abandoned
 *   uploads and documents past the 14-day retention.
 */
// @ts-ignore: generated during `opennextjs-cloudflare build`
import { default as next } from "./.open-next/worker.js";
import type { D1Like, R2BucketLike } from "./src/lib/cf/bindings";
import { redirectHttpToHttps } from "./src/lib/cf/https-redirect";
import { handleInternalR2 } from "./src/lib/a11y/r2-handler";
import { purgeExpiredDocuments, reapStaleJobs } from "./src/lib/a11y/maintenance";

type WorkerEnv = {
  DB?: D1Like;
  DOCS_BUCKET?: R2BucketLike;
} & Record<string, unknown>;

type WorkerContext = {
  waitUntil(promise: Promise<unknown>): void;
};

type ScheduledController = {
  cron: string;
};

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: WorkerContext): Promise<Response> {
    const httpsRedirect = redirectHttpToHttps(request);
    if (httpsRedirect) return httpsRedirect;
    const url = new URL(request.url);
    if (url.pathname === "/api/internal/r2") {
      return handleInternalR2(request, env.DOCS_BUCKET, env);
    }
    return next.fetch(request, env, ctx);
  },

  async scheduled(controller: ScheduledController, env: WorkerEnv, ctx: WorkerContext) {
    for (const [key, value] of Object.entries(env)) {
      if (typeof value === "string" && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
    if (!env.DB) return;

    if (controller.cron === "*/15 * * * *") {
      ctx.waitUntil(
        reapStaleJobs(env.DB).catch((err) =>
          console.error("[cron] reapStaleJobs failed:", err)
        )
      );
    } else if (controller.cron === "0 * * * *" || controller.cron === "0 3 * * *") {
      ctx.waitUntil(
        purgeExpiredDocuments(env.DB, env.DOCS_BUCKET ?? null).catch((err) =>
          console.error("[cron] purgeExpiredDocuments failed:", err)
        )
      );
    }
  },
};
