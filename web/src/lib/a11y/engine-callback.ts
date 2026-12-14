import type { D1Like, R2BucketLike } from "../cf/bindings";
import { checkStoredReview } from "./review-check";
import { refundPageCredits } from "../accounts/credits";
import { releaseFreeTrialIfUnverified } from "./free-trial";
import { meterOf, recordEngineRun } from "./engine-runs";
import { DeliveryAuditSchema } from "./delivery";

export interface EngineCallbackOutputKeys {
  pdf?: string | null;
  html?: string | null;
  canvas?: string | null;
  canvas_html?: string | null;
  webform?: string | null;
  web_form?: string | null;
  cert?: string | null;
  certificate?: string | null;
  zip?: string | null;
}

export interface EngineCallbackPayload {
  document_id?: string;
  job_type?: "extract" | "compile";
  event?:
    | "progress"
    | "complete"
    | "extract_complete"
    | "compile_complete"
    | "compile_failed"
    | "failed";
  status?: string;
  pages_processed?: number;
  page_count?: number;
  ast_r2_key?: string | null;
  word_recall_min?: number | null;
  detected_lang?: string | null;
  is_scanned?: boolean | number;
  is_form_pdf?: boolean | number;
  output_version?: number;
  output_keys?: EngineCallbackOutputKeys | null;
  verapdf_after?: unknown;
  delivery_audit?: unknown;
  verified_zero_errors?: boolean;
  audit_after?: unknown;
  repair_pass_used?: boolean | number;
  error_code?: string | null;
  error?: string | null;
  /** Cost meter for the job (pdf-engine/app/metering.py), stored in engine_runs. */
  meter?: unknown;
}

function normalizeDocR2Key(docId: string, rawKey: string | null | undefined): string | null {
  if (!rawKey || typeof rawKey !== "string") return null;
  const trimmed = rawKey.trim().replace(/^\/+/, "");
  if (!trimmed) return null;
  if (
    trimmed.startsWith("docs/") ||
    trimmed.startsWith(`outputs/${docId}/`) ||
    trimmed.startsWith(`ast/${docId}/`) ||
    trimmed.startsWith(`sources/${docId}/`)
  ) {
    return trimmed;
  }
  return `docs/${docId}/${trimmed}`;
}

export async function processEngineCallback(
  db: D1Like,
  body: EngineCallbackPayload,
  bucket?: Pick<R2BucketLike, "get">
): Promise<{ status: number; body: Record<string, unknown> }> {
  const docId = body.document_id?.trim();
  if (!docId) {
    return { status: 400, body: { error: "Missing document_id" } };
  }

  const now = new Date().toISOString();
  if (body.event === "extract_complete" && bucket) {
    const key = normalizeDocR2Key(docId, body.ast_r2_key) ?? `docs/${docId}/ast.json`;
    const code = await checkStoredReview(bucket, key);
    if (code) {
      body = { ...body, event: "failed", error_code: code, error: "The extracted document could not be opened for review." };
    }
  }
  // Never publish a partial upload or let a contradictory completion bypass recovery.
  if (body.event === "compile_complete") {
    let audit = body.verapdf_after ?? body.audit_after;
    if (typeof audit === "string") {
      try {
        audit = JSON.parse(audit);
      } catch {
        audit = null;
      }
    }
    const delivery = body.delivery_audit == null ? null : DeliveryAuditSchema.safeParse(body.delivery_audit);
    const passed = audit && typeof audit === "object" && "is_compliant" in audit && audit.is_compliant === true
      && "failed_checks" in audit && audit.failed_checks === 0;
    const keys = body.output_keys;
    const complete = [keys?.pdf, keys?.html].every(k => typeof k === "string" && k.trim());
    if (!complete || body.verified_zero_errors === false || !passed || (delivery && !delivery.success)) {
      body = { ...body, event: "compile_failed", error_code: "EXPORT_INTEGRITY",
        error: "The exported files did not pass verification." };
    } else if (delivery?.success && audit && typeof audit === "object") {
      body = { ...body, verapdf_after: { ...audit, delivery_audit: delivery.data } };
    }
  }
  const event = body.event;

  // Every finished job reports what it used; keep it before acting on the result.
  const meter = event === "progress" ? null : meterOf(body);
  if (meter) {
    const isCompile = body.job_type === "compile" || event === "compile_complete" || event === "compile_failed";
    await recordEngineRun(db, {
      documentId: docId,
      jobType: isCompile ? "compile" : "extract",
      outcome: event === "failed" || event === "compile_failed" ? "failed" : "ok",
      meter,
      pages: typeof body.page_count === "number" ? body.page_count : null,
    });
  }

  if (event === "progress") {
    await db
      .prepare(`UPDATE "documents" SET "pagesProcessed" = ?, "updatedAt" = ? WHERE "id" = ?`)
      .bind(Math.max(0, Number(body.pages_processed || 0)), now, docId)
      .run();
    return { status: 200, body: { ok: true, event: "progress" } };
  }

  if (event === "extract_complete") {
    const astKey = normalizeDocR2Key(docId, body.ast_r2_key) ?? `docs/${docId}/ast.json`;
    const pagesProcessed =
      typeof body.pages_processed === "number"
        ? Math.max(0, Math.floor(body.pages_processed))
        : typeof body.page_count === "number"
          ? Math.max(0, Math.floor(body.page_count))
          : null;
    const isScanned =
      body.is_scanned === undefined ? null : body.is_scanned ? 1 : 0;
    const isFormPdf =
      body.is_form_pdf === undefined ? null : body.is_form_pdf ? 1 : 0;

    const opened = await db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'review',
             "astR2Key" = COALESCE(?, "astR2Key"),
             "pagesProcessed" = COALESCE(?, "pagesProcessed"),
             "wordRecallMin" = COALESCE(?, "wordRecallMin"),
             "detectedLang" = COALESCE(?, "detectedLang"),
             "isScanned" = COALESCE(?, "isScanned"),
             "isFormPdf" = COALESCE(?, "isFormPdf"),
             "errorCode" = NULL,
             "errorMessage" = NULL,
             "updatedAt" = ?
         WHERE "id" = ? AND "status" = 'processing' AND "firstVerifiedAt" IS NULL`
      )
      .bind(
        astKey,
        pagesProcessed,
        body.word_recall_min ?? null,
        body.detected_lang || null,
        isScanned,
        isFormPdf,
        now,
        docId
      )
      .run();
    if (!opened.meta.changes) return { status: 200, body: { ok: true, ignored: true } };
    return { status: 200, body: { ok: true, event: "extract_complete", status: "review" } };
  }

  // Legacy V1 `complete` event backward compatibility
  if (event === "complete") {
    const nextStatus = body.status === "preview_ready" ? "audited" : "review_ready";
    await db
      .prepare(
        `UPDATE "documents"
         SET "status" = ?,
             "wordRecallMin" = COALESCE(?, "wordRecallMin"),
             "errorCode" = NULL,
             "errorMessage" = NULL,
             "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(nextStatus, body.word_recall_min ?? null, now, docId)
      .run();
    return { status: 200, body: { ok: true, event: "complete", status: nextStatus } };
  }

  if (event === "compile_complete") {
    const keys = body.output_keys ?? {};
    const pdfKey = normalizeDocR2Key(docId, keys.pdf);
    const htmlKey = normalizeDocR2Key(docId, keys.html);
    const canvasKey = normalizeDocR2Key(docId, keys.canvas ?? keys.canvas_html);
    const webFormKey = normalizeDocR2Key(docId, keys.webform ?? keys.web_form);
    const certKey = normalizeDocR2Key(docId, keys.cert ?? keys.certificate);
    const zipKey = normalizeDocR2Key(docId, keys.zip);

    const verapdfObj = body.verapdf_after ?? body.audit_after ?? null;
    const auditAfterJson =
      verapdfObj === null
        ? null
        : typeof verapdfObj === "string"
          ? verapdfObj
          : JSON.stringify(verapdfObj);

    const outputVersion =
      typeof body.output_version === "number" && Number.isInteger(body.output_version)
        ? body.output_version
        : null;
    const repairPassUsed = body.repair_pass_used ? 1 : 0;

    const published = await db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'verified',
             "outputVersion" = COALESCE(?, COALESCE("outputVersion", 0) + 1),
             "firstVerifiedAt" = COALESCE("firstVerifiedAt", ?),
             "outputPdfR2Key" = ?,
             "outputHtmlR2Key" = ?,
             "outputCanvasHtmlR2Key" = ?,
             "outputWebFormR2Key" = ?,
             "outputCertR2Key" = ?,
             "outputZipR2Key" = ?,
             "auditAfterJson" = ?,
             "repairPassUsed" = ?,
             "errorCode" = NULL,
             "errorMessage" = NULL,
             "updatedAt" = ?
         WHERE "id" = ? AND "status" = 'compiling' AND "creditsRefunded" = 0
           AND COALESCE("outputVersion", 0) < COALESCE(?, COALESCE("outputVersion", 0) + 1)`
      )
      .bind(
        outputVersion,
        now,
        pdfKey,
        htmlKey,
        canvasKey,
        webFormKey,
        certKey,
        zipKey,
        auditAfterJson,
        repairPassUsed,
        now,
        docId,
        outputVersion
      )
      .run();

    if (!published.meta.changes) return { status: 200, body: { ok: true, ignored: true } };
    return { status: 200, body: { ok: true, event: "compile_complete", status: "verified" } };
  }

  if (event === "compile_failed") {
    const existing = await db
      .prepare(`SELECT "firstVerifiedAt" FROM "documents" WHERE "id" = ?`)
      .bind(docId)
      .first<{ firstVerifiedAt: string | null }>();

    const errMsg = (body.error || "Document did not pass our zero-error PDF/UA-1 verification.").slice(
      0,
      500
    );

    if (existing?.firstVerifiedAt) {
      // Already verified once before: keep prior verified output*R2Key untouched,
      // revert status to 'verified', and issue ZERO refund (blocks post-download refund exploit).
      const reverted = await db
        .prepare(
          `UPDATE "documents"
           SET "status" = 'verified',
               "errorCode" = ?,
               "errorMessage" = ?,
               "updatedAt" = ?
           WHERE "id" = ? AND "status" = 'compiling'`
        )
        .bind(body.error_code || "RECOMPILE_FAILED", errMsg, now, docId)
        .run();

      if (!reverted.meta.changes) return { status: 200, body: { ok: true, ignored: true } };
      return {
        status: 200,
        body: { ok: true, event: "compile_failed", status: "verified", refunded: false },
      };
    }

    const verapdfObj = body.verapdf_after ?? body.audit_after ?? null;
    const auditAfterJson =
      verapdfObj === null
        ? null
        : typeof verapdfObj === "string"
          ? verapdfObj
          : JSON.stringify(verapdfObj);

    const marked = await db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'failed',
             "auditAfterJson" = COALESCE(?, "auditAfterJson"),
             "errorCode" = ?,
             "errorMessage" = ?,
             "updatedAt" = ?
         WHERE "id" = ? AND "firstVerifiedAt" IS NULL AND "status" IN ('compiling', 'failed')`
      )
      .bind(auditAfterJson, body.error_code || "COMPILE_FAILED", errMsg, now, docId)
      .run();

    if (!marked.meta.changes) return { status: 200, body: { ok: true, ignored: true } };
    const refund = await refundPageCredits(
      db,
      docId,
      "Automatic refund: compile failed before first verification",
      true
    );
    const trialReleased = await releaseFreeTrialIfUnverified(db, docId);
    return {
      status: 200,
      body: {
        ok: true,
        event: "compile_failed",
        status: "failed",
        refunded: refund.refunded,
        pagesRestored: refund.pagesRestored,
        trialReleased,
      },
    };
  }

  if (event === "failed") {
    const marked = await db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'failed',
             "errorCode" = ?,
             "errorMessage" = ?,
             "updatedAt" = ?
         WHERE "id" = ? AND "status" IN ('processing', 'failed') AND "firstVerifiedAt" IS NULL`
      )
      .bind(
        body.error_code || "EXTRACTION_FAILED",
        (body.error || "Extraction failed").slice(0, 500),
        now,
        docId
      )
      .run();
    if (!marked.meta.changes) return { status: 200, body: { ok: true, ignored: true } };
    const refund = await refundPageCredits(db, docId, "Automatic refund: extraction failed", true);
    const trialReleased = await releaseFreeTrialIfUnverified(db, docId);
    return {
      status: 200,
      body: { ok: true, event: "failed", refunded: refund.refunded, trialReleased },
    };
  }

  return { status: 200, body: { ok: true, ignored: true } };
}
