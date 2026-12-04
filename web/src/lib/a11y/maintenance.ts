import type { D1Like, R2BucketLike } from "../cf/bindings";
import { refundPageCredits } from "../accounts/credits";
import { deleteDocumentWithRefcount, type DeletableDocumentRef } from "./storage-cleanup";

/**
 * Scheduled every 15 minutes via worker.ts:
 * Finds jobs stuck in `processing` or `compiling` for > 10 minutes:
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
       WHERE "status" IN ('processing', 'compiling') AND "updatedAt" < ?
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
             "errorMessage" = 'Processing exceeded 10 minutes. Credits were automatically refunded.',
             "updatedAt" = ?
         WHERE "id" = ? AND "status" IN ('processing', 'compiling')`
      )
      .bind(now, row.id)
      .run();

    if (res.meta.changes && res.meta.changes > 0) {
      reaped += 1;
      const ref = await refundPageCredits(db, row.id, "Automatic refund: stale job timeout (>10m)");
      if (ref.refunded) refunded += 1;
    }
  }

  return { reaped, refunded };
}

/**
 * Scheduled hourly (`0 * * * *`) via worker.ts:
 * Purges up to 500 documents per run:
 *  1. Abandoned `uploading` documents older than 1 hour
 *  2. Expired anonymous documents (`expiresAt < now` or unowned docs > 6 hours old)
 * Uses paginated R2 deletion + `r2SourceKey` refcount checks so Split-Part siblings
 * never break shared `source.pdf`.
 */
export async function cleanupExpiredAnonymousDocs(
  db: D1Like,
  bucket: R2BucketLike | null
): Promise<{ deleted: number }> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const abandonedUploadCutoff = new Date(nowMs - 60 * 60 * 1000).toISOString();
  const expiredAnonCutoff = new Date(nowMs - 6 * 60 * 60 * 1000).toISOString();

  const { results } = await db
    .prepare(
      `SELECT
         "id", "r2SourceKey", "astR2Key", "previewR2Key",
         "outputPdfR2Key", "outputHtmlR2Key", "outputCanvasHtmlR2Key",
         "outputCertR2Key", "outputWebFormR2Key", "outputZipR2Key"
       FROM "documents"
       WHERE ("status" = 'uploading' AND "updatedAt" < ?)
          OR ("userId" IS NULL AND "expiresAt" IS NOT NULL AND "expiresAt" < ?)
          OR ("userId" IS NULL AND "expiresAt" IS NULL AND "createdAt" < ?)
       LIMIT 500`
    )
    .bind(abandonedUploadCutoff, nowIso, expiredAnonCutoff)
    .all<DeletableDocumentRef>();

  let deleted = 0;
  for (const doc of results) {
    await deleteDocumentWithRefcount(db, bucket, doc);
    deleted += 1;
  }

  return { deleted };
}
