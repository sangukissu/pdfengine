import type { D1Like, R2BucketLike } from "../cf/bindings";

export interface DeletableDocumentRef {
  id: string;
  r2SourceKey: string;
  astR2Key: string | null;
  previewR2Key?: string | null;
  outputPdfR2Key: string | null;
  outputHtmlR2Key: string | null;
  outputCanvasHtmlR2Key: string | null;
  outputCertR2Key: string | null;
  outputWebFormR2Key?: string | null;
  outputZipR2Key?: string | null;
}

export async function deleteR2PrefixPaginated(
  bucket: R2BucketLike,
  prefix: string,
  excludeKey?: string | null
): Promise<void> {
  let cursor: string | undefined;
  do {
    const listRes = await bucket.list({ prefix, cursor, limit: 1000 });
    if (listRes.truncated && (!listRes.cursor || listRes.cursor === cursor)) {
      throw new Error("Incomplete storage listing");
    }
    const keys = listRes.objects
      .map((o) => o.key)
      .filter((k) => !excludeKey || k !== excludeKey);
    if (keys.length > 0) {
      await bucket.delete(keys);
    }
    cursor = listRes.truncated && listRes.cursor ? listRes.cursor : undefined;
  } while (cursor);
}

/**
 * Deletes a document's R2 objects (paginated) and D1 row while respecting
 * `r2SourceKey` reference counts so Split-Part siblings never delete a shared
 * `source.pdf`, while deleting the final referencing document cleans it up.
 */
export async function deleteDocumentWithRefcount(
  db: D1Like,
  bucket: R2BucketLike | null,
  doc: DeletableDocumentRef
): Promise<{ sourcePreserved: boolean }> {
  if (!bucket) throw new Error("Document storage unavailable");
  // Keep the source until the end so a failed cleanup retains a retryable reference.
  await deleteR2PrefixPaginated(bucket, `docs/${doc.id}/`, doc.r2SourceKey);
  await deleteR2PrefixPaginated(bucket, `figures/${doc.id}/`, doc.r2SourceKey);
  const tracked = [
    doc.astR2Key, doc.previewR2Key, doc.outputPdfR2Key, doc.outputHtmlR2Key,
    doc.outputCanvasHtmlR2Key, doc.outputCertR2Key, doc.outputWebFormR2Key, doc.outputZipR2Key,
  ].filter((key): key is string => !!key && key !== doc.r2SourceKey);
  if (tracked.length) await bucket.delete([...new Set(tracked)]);

  if (doc.r2SourceKey) {
    // Check and release a shared reference in one statement. Even simultaneous
    // sibling deletions must leave one row responsible for removing the source.
    const released = await db.prepare(
      `DELETE FROM "documents" WHERE "id" = ? AND EXISTS (
         SELECT 1 FROM "documents" WHERE "r2SourceKey" = ? AND "id" != ?
       )`
    ).bind(doc.id, doc.r2SourceKey, doc.id).run();
    if (released.meta.changes) return { sourcePreserved: true };
    const remaining = await db.prepare(
      `SELECT 1 FROM "documents" WHERE "id" = ? AND "r2SourceKey" = ?`
    ).bind(doc.id, doc.r2SourceKey).first();
    if (remaining) await bucket.delete(doc.r2SourceKey);
  }
  await db.prepare(`DELETE FROM "documents" WHERE "id" = ?`).bind(doc.id).run();
  return { sourcePreserved: false };
}
