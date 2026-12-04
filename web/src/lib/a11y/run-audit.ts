import type { AppBindings } from "../cf/bindings";
import type { AuditReport } from "./ast-schema";
import type { DocumentRow } from "./documents";
import { stripAuditBase64 } from "./documents";
import { buildSignedInternalR2Url, buildSignedPrefixR2Url } from "./r2-signed";
import { auditPdf } from "./engine-client";
import { meterOf, recordEngineRun } from "./engine-runs";

/** Size of the uploaded source in R2, or null when the upload never finished. */
export async function sourceSize(bindings: AppBindings, key: string): Promise<number | null> {
  if (bindings.bucket.head) {
    const head = await bindings.bucket.head(key);
    return head && head.size > 0 ? head.size : null;
  }
  const obj = await bindings.bucket.get(key);
  if (!obj || obj.size <= 0) return null;
  await obj.body.cancel().catch(() => {});
  return obj.size;
}

/**
 * The first step of a paid job: veraPDF, the eight checks and triage on the uploaded source.
 * Saves the results on the document (page count, triage, the "before" report for the
 * certificate) and leaves its status alone: the caller decides what happens next.
 * Throws when the engine can't read the file.
 */
export async function runSourceAudit(
  bindings: AppBindings,
  doc: Pick<DocumentRow, "id" | "filename" | "r2SourceKey" | "fileSizeBytes">,
  origin: string
): Promise<AuditReport> {
  const sourceUrl = buildSignedInternalR2Url(origin, doc.r2SourceKey, "get", 600);
  const assetUploadPrefixUrl = buildSignedPrefixR2Url(origin, doc.id, "put_prefix", 600, 10 * 1024 * 1024);

  const rawAudit = await auditPdf(
    bindings,
    {
      document_id: doc.id,
      source_url: sourceUrl,
      filename: doc.filename,
      asset_upload_prefix_url: assetUploadPrefixUrl,
    },
    { timeoutMs: 90_000 }
  );

  await recordEngineRun(bindings.db, {
    documentId: doc.id,
    jobType: "audit",
    outcome: "ok",
    meter: meterOf(rawAudit),
    pages: rawAudit.page_count,
  });

  const audit = stripAuditBase64(rawAudit);
  const triage = audit.triage ?? null;
  await bindings.db
    .prepare(
      `UPDATE "documents"
       SET "pageCount" = ?,
           "sourceSha256" = ?,
           "fileSizeBytes" = ?,
           "isScanned" = ?,
           "isFormPdf" = ?,
           "detectedLang" = ?,
           "triageTier" = ?,
           "triageMode" = ?,
           "triageJson" = ?,
           "beforeFailedChecks" = ?,
           "beforeScore" = ?,
           "auditBeforeJson" = ?,
           "updatedAt" = ?
       WHERE "id" = ?`
    )
    .bind(
      audit.page_count,
      audit.sha256 || null,
      audit.file_size_bytes > 0 ? audit.file_size_bytes : doc.fileSizeBytes,
      audit.is_scanned ? 1 : 0,
      audit.is_form_pdf ? 1 : 0,
      audit.detected_lang || "en",
      triage?.tier ?? null,
      triage?.mode ?? null,
      triage ? JSON.stringify(triage) : null,
      typeof audit.verapdf?.failed_checks === "number" ? audit.verapdf.failed_checks : null,
      typeof audit.score_0_100 === "number" ? audit.score_0_100 : null,
      JSON.stringify(audit),
      new Date().toISOString(),
      doc.id
    )
    .run();

  return audit;
}
