import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import {
  authorizeDocumentAccess,
  getDocumentById,
  readAnonTokenHash,
  serializeDocumentForClient,
  stripAuditBase64,
} from "@/lib/a11y/documents";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
} from "@/lib/a11y/r2-signed";
import { auditPdf } from "@/lib/a11y/engine-client";
import { meterOf, recordEngineRun } from "@/lib/a11y/engine-runs";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/[id]/audit
 * Step 2 of 2-step streaming upload: verifies R2 source.pdf exists, invokes
 * Fast Lane `/audit` with exact read URL + server-only asset prefix PUT URL,
 * persists V2 triage + summary columns (stripping base64), and returns `{ document, audit }`.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }

  const session = await getSession();
  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null,
    anonHash
  );
  if (!doc) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  let r2Size = doc.fileSizeBytes;
  if (bindings.bucket.head) {
    const head = await bindings.bucket.head(doc.r2SourceKey);
    if (!head || head.size <= 0) {
      return Response.json(
        { error: "Uploaded PDF not found in storage. Complete the file upload first." },
        { status: 400 }
      );
    }
    r2Size = head.size;
  } else {
    const obj = await bindings.bucket.get(doc.r2SourceKey);
    if (!obj || obj.size <= 0) {
      return Response.json(
        { error: "Uploaded PDF not found in storage. Complete the file upload first." },
        { status: 400 }
      );
    }
    r2Size = obj.size;
    await obj.body.cancel().catch(() => {});
  }

  const auditingAt = new Date().toISOString();
  await bindings.db
    .prepare(
      `UPDATE "documents"
       SET "status" = 'auditing', "fileSizeBytes" = ?, "errorCode" = NULL, "errorMessage" = NULL, "updatedAt" = ?
       WHERE "id" = ?`
    )
    .bind(r2Size, auditingAt, doc.id)
    .run();

  try {
    const origin = request.nextUrl.origin;
    const sourceUrl = buildSignedInternalR2Url(origin, doc.r2SourceKey, "get", 600);
    const assetUploadPrefixUrl = buildSignedPrefixR2Url(
      origin,
      doc.id,
      "put_prefix",
      600,
      10 * 1024 * 1024
    );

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
    const triageTier = triage?.tier ?? null;
    const triageMode = triage?.mode ?? null;
    const triageJson = triage ? JSON.stringify(triage) : null;
    const beforeFailedChecks =
      typeof audit.verapdf?.failed_checks === "number" ? audit.verapdf.failed_checks : null;
    const beforeScore = typeof audit.score_0_100 === "number" ? audit.score_0_100 : null;
    const updatedAt = new Date().toISOString();

    await bindings.db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'audited',
             "pageCount" = ?,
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
             "errorCode" = NULL,
             "errorMessage" = NULL,
             "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(
        audit.page_count,
        audit.sha256 || null,
        audit.file_size_bytes > 0 ? audit.file_size_bytes : r2Size,
        audit.is_scanned ? 1 : 0,
        audit.is_form_pdf ? 1 : 0,
        audit.detected_lang || "en",
        triageTier,
        triageMode,
        triageJson,
        beforeFailedChecks,
        beforeScore,
        JSON.stringify(audit),
        updatedAt,
        doc.id
      )
      .run();

    const freshDoc = await getDocumentById(bindings.db, doc.id);
    return Response.json({
      document: serializeDocumentForClient(freshDoc ?? { ...doc, status: "audited" }),
      audit,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Audit failed";
    await bindings.db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'failed', "errorCode" = 'AUDIT_FAILED', "errorMessage" = ?, "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();
    return Response.json(
      { error: "Could not audit this PDF right now. Please try again in a moment." },
      { status: 502 }
    );
  }
}
