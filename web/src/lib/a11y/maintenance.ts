import type { D1Like, R2BucketLike } from "../cf/bindings";
import { refundPageCredits } from "../accounts/credits";
import { releaseFreeTrialIfUnverified } from "./free-trial";
import { deleteDocumentWithRefcount, type DeletableDocumentRef } from "./storage-cleanup";

/**
 * Scheduled every 15 minutes via worker.ts:
 * Finds jobs stuck in `auditing` (a paid job's first step), `processing` or `compiling` for > 10 minutes:
 * - If never verified (`firstVerifiedAt IS NULL`), marks `failed` and auto-refunds credits.
 * - If already verified (`firstVerifiedAt IS NOT NULL`), reverts status to `verified`
 *   so prior verified outputs remain downloadable with ZERO refund abuse.
 */
export async function reapStaleJobs(db: D1Like): Promise<{ reaped: number; refunded: number }> {
  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { results } = await db
    .prepare(
      `SELECT "id", "firstVerifiedAt"
       FROM "documents"
       WHERE "status" IN ('auditing', 'processing', 'compiling') AND "updatedAt" < ?
       LIMIT 50`
    )
    .bind(cutoff)
    .all<{ id: string; firstVerifiedAt: string | null }>();

  let reaped = 0;
  let refunded = 0;
  const now = new Date().toISOString();

  for (const row of results) {
    if (row.firstVerifiedAt) {
      const res = await db
        .prepare(
          `UPDATE "documents"
           SET "status" = 'verified',
               "errorCode" = 'COMPILE_TIMEOUT',
               "errorMessage" = 'Re-compile exceeded 10 minutes. Your previous verified outputs are still available.',
               "updatedAt" = ?
           WHERE "id" = ? AND "status" IN ('processing', 'compiling')`
        )
        .bind(now, row.id)
        .run();
      if (res.meta.changes && res.meta.changes > 0) {
        reaped += 1;
      }
      continue;
    }

    const res = await db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'failed',
             "errorCode" = 'JOB_TIMEOUT',
             "errorMessage" = 'Processing exceeded 10 minutes. Your pages are back.',
             "updatedAt" = ?
         WHERE "id" = ? AND "status" IN ('auditing', 'processing', 'compiling')`
      )
      .bind(now, row.id)
      .run();

    if (res.meta.changes && res.meta.changes > 0) {
      reaped += 1;
      const ref = await refundPageCredits(db, row.id, "Automatic refund: stale job timeout (>10m)");
      if (ref.refunded) refunded += 1;
      await releaseFreeTrialIfUnverified(db, row.id);
    }
  }

  return { reaped, refunded };
}

/** How long a document and its files are kept before automatic purge. People can delete sooner anytime. */
export const RETENTION_DAYS = 14;

/**
 * Scheduled hourly (`0 * * * *`) via worker.ts. Purges up to 500 documents per run:
 *  1. Uploads that never started a job (`uploading` for more than an hour).
 *  2. Documents older than 14 days, with every file they made.
 *  3. Any document without an account (left from the time checks ran on the server).
 * Jobs still running are left until they finish. R2 deletion is paginated and respects
 * `r2SourceKey` reference counts, so split parts never lose a shared `source.pdf`.
 */
export async function purgeExpiredDocuments(
  db: D1Like,
  bucket: R2BucketLike | null
): Promise<{ deleted: number }> {
  const nowMs = Date.now();
  const abandonedUploadCutoff = new Date(nowMs - 60 * 60 * 1000).toISOString();
  const retentionCutoff = new Date(nowMs - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { results } = await db
    .prepare(
      `SELECT
         "id", "r2SourceKey", "astR2Key", "previewR2Key",
         "outputPdfR2Key", "outputHtmlR2Key", "outputCanvasHtmlR2Key",
         "outputCertR2Key", "outputWebFormR2Key", "outputZipR2Key"
       FROM "documents"
       WHERE ("status" = 'uploading' AND "updatedAt" < ?)
          OR ("createdAt" < ? AND "status" NOT IN ('auditing', 'processing', 'compiling'))
          OR ("userId" IS NULL AND "status" NOT IN ('auditing', 'processing', 'compiling'))
       LIMIT 500`
    )
    .bind(abandonedUploadCutoff, retentionCutoff)
    .all<DeletableDocumentRef>();

  let deleted = 0;
  for (const doc of results) {
    await deleteDocumentWithRefcount(db, bucket, doc);
    deleted += 1;
  }
  return { deleted };
}
