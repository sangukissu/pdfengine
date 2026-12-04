import type { D1Like } from "../cf/bindings";

export interface PreviewLockDoc {
  id: string;
  sourceSha256: string | null;
  previewR2Key: string | null;
  previewHtml: string | null;
  previewPage: number | null;
  previewVerapdfJson: string | null;
}

export interface PreviewCaller {
  userId: string | null;
  anonTokenHash: string | null;
}

export type ExistingPreviewLookup =
  | {
      status: "cached";
      previewR2Key: string | null;
      previewHtmlFallback: string | null;
      previewPage: number;
      previewVerapdfJson: string | null;
      matchedBySha: boolean;
    }
  | { status: "in_progress"; previewPage: number }
  | { status: "none" };

/**
 * Checks whether a free 1-page preview already exists for either:
 *  1. This exact `documentId`, OR
 *  2. The same `(sourceSha256, userId || anonTokenHash)` pair (blocks re-uploading
 *     the same PDF 50 times to scrape pages 1..50 for free!).
 */
export async function findExistingPreviewForDocOrCaller(
  db: D1Like,
  doc: PreviewLockDoc,
  caller: PreviewCaller
): Promise<ExistingPreviewLookup> {
  if (doc.previewR2Key || doc.previewHtml) {
    return {
      status: "cached",
      previewR2Key: doc.previewR2Key,
      previewHtmlFallback: doc.previewHtml,
      previewPage: doc.previewPage ?? 1,
      previewVerapdfJson: doc.previewVerapdfJson,
      matchedBySha: false,
    };
  }

  if (doc.sourceSha256 && (caller.userId || caller.anonTokenHash)) {
    const query = caller.userId
      ? db
          .prepare(
            `SELECT "previewR2Key", "previewHtml", "previewPage", "previewVerapdfJson"
             FROM "documents"
             WHERE "sourceSha256" = ? AND "userId" = ? AND "id" != ?
               AND ("previewR2Key" IS NOT NULL OR "previewPage" IS NOT NULL)
             ORDER BY "updatedAt" DESC
             LIMIT 1`
          )
          .bind(doc.sourceSha256, caller.userId, doc.id)
      : db
          .prepare(
            `SELECT "previewR2Key", "previewHtml", "previewPage", "previewVerapdfJson"
             FROM "documents"
             WHERE "sourceSha256" = ? AND "anonTokenHash" = ? AND "id" != ?
               AND ("previewR2Key" IS NOT NULL OR "previewPage" IS NOT NULL)
             ORDER BY "updatedAt" DESC
             LIMIT 1`
          )
          .bind(doc.sourceSha256, caller.anonTokenHash, doc.id);

    const sibling = await query.first<{
      previewR2Key: string | null;
      previewHtml: string | null;
      previewPage: number | null;
      previewVerapdfJson: string | null;
    }>();

    if (sibling) {
      if (sibling.previewR2Key || sibling.previewHtml) {
        const now = new Date().toISOString();
        const page = sibling.previewPage ?? 1;
        await db
          .prepare(
            `UPDATE "documents"
             SET "previewR2Key" = ?,
                 "previewPage" = ?,
                 "previewHtml" = NULL,
                 "previewVerapdfJson" = ?,
                 "updatedAt" = ?
             WHERE "id" = ? AND "previewR2Key" IS NULL`
          )
          .bind(sibling.previewR2Key, page, sibling.previewVerapdfJson, now, doc.id)
          .run();

        return {
          status: "cached",
          previewR2Key: sibling.previewR2Key,
          previewHtmlFallback: sibling.previewHtml,
          previewPage: page,
          previewVerapdfJson: sibling.previewVerapdfJson,
          matchedBySha: true,
        };
      }
      if (sibling.previewPage !== null) {
        return { status: "in_progress", previewPage: sibling.previewPage };
      }
    }
  }

  return { status: "none" };
}

/**
 * Atomically locks this document to a single preview page before invoking the engine.
 * Only 1 concurrent request can win (`changes === 1`).
 */
export async function acquirePreviewLock(
  db: D1Like,
  documentId: string,
  requestedPage: number
): Promise<boolean> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `UPDATE "documents"
       SET "previewPage" = ?,
           "status" = CASE WHEN "status" = 'audited' THEN 'previewing' ELSE "status" END,
           "updatedAt" = ?
       WHERE "id" = ? AND "previewR2Key" IS NULL AND "previewPage" IS NULL`
    )
    .bind(requestedPage, now, documentId)
    .run();
  return Boolean(res.meta.changes && res.meta.changes > 0);
}

export async function finalizePreviewInDb(
  db: D1Like,
  documentId: string,
  previewR2Key: string,
  previewPage: number,
  previewVerapdfJson: string | null
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE "documents"
       SET "previewR2Key" = ?,
           "previewPage" = ?,
           "previewHtml" = NULL,
           "previewVerapdfJson" = ?,
           "status" = CASE WHEN "status" = 'previewing' THEN 'audited' ELSE "status" END,
           "updatedAt" = ?
       WHERE "id" = ?`
    )
    .bind(previewR2Key, previewPage, previewVerapdfJson, now, documentId)
    .run();
}

export async function releasePreviewLockOnFailure(
  db: D1Like,
  documentId: string,
  requestedPage: number
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE "documents"
       SET "previewPage" = NULL,
           "status" = CASE WHEN "status" = 'previewing' THEN 'audited' ELSE "status" END,
           "updatedAt" = ?
       WHERE "id" = ? AND "previewR2Key" IS NULL AND "previewPage" = ?`
    )
    .bind(now, documentId, requestedPage)
    .run();
}
