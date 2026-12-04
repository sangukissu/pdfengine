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
    const listRes = await bucket
      .list({ prefix, cursor, limit: 1000 })
      .catch(() => null);
    if (!listRes) break;
    const keys = listRes.objects
      .map((o) => o.key)
      .filter((k) => !excludeKey || k !== excludeKey);
    if (keys.length > 0) {
      await bucket.delete(keys).catch(() => {});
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
  let sourceShared = false;
  if (doc.r2SourceKey) {
    const refRow = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM "documents" WHERE "r2SourceKey" = ? AND "id" != ?`)
      .bind(doc.r2SourceKey, doc.id)
      .first<{ cnt: number }>();
    sourceShared = Number(refRow?.cnt ?? 0) > 0;
  }

  if (bucket) {
    const excludeKey = sourceShared ? doc.r2SourceKey : null;

    // 1. Delete all V2 objects under docs/${doc.id}/ (paginated), preserving shared source.pdf if referenced
    await deleteR2PrefixPaginated(bucket, `docs/${doc.id}/`, excludeKey);

    // 2. Delete any legacy V1 figure prefix (paginated)
    await deleteR2PrefixPaginated(bucket, `figures/${doc.id}/`, excludeKey);

    // 3. Delete explicit tracked keys (including shared source.pdf when this is the LAST referencing doc)
    const explicitKeys = [
      !sourceShared ? doc.r2SourceKey : null,
      doc.astR2Key,
      doc.previewR2Key ?? null,
      doc.outputPdfR2Key,
      doc.outputHtmlR2Key,
      doc.outputCanvasHtmlR2Key,
      doc.outputCertR2Key,
      doc.outputWebFormR2Key ?? null,
      doc.outputZipR2Key ?? null,
    ].filter((k): k is string => Boolean(k));

    if (explicitKeys.length > 0) {
      await bucket.delete(Array.from(new Set(explicitKeys))).catch(() => {});
    }
  }

  await db.prepare(`DELETE FROM "documents" WHERE "id" = ?`).bind(doc.id).run();

  // Race guard: if a sibling was deleted concurrently right before our row delete,
  // re-check whether any reference remains and clean up orphan source.pdf.
  if (bucket && sourceShared && doc.r2SourceKey) {
    const remaining = await db
      .prepare(`SELECT COUNT(*) AS cnt FROM "documents" WHERE "r2SourceKey" = ?`)
      .bind(doc.r2SourceKey)
      .first<{ cnt: number }>();
    if (Number(remaining?.cnt ?? 0) === 0) {
      await bucket.delete(doc.r2SourceKey).catch(() => {});
      return { sourcePreserved: false };
    }
  }

  return { sourcePreserved: sourceShared };
}
