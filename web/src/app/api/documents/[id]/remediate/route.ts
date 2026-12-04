import { NextRequest } from "next/server";
import { getBindings, type AppBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { adjustDocumentCharge, debitPageCredits, refundPageCredits } from "@/lib/accounts/credits";
import { authorizeDocumentAccess, getDocumentById, type DocumentRow } from "@/lib/a11y/documents";
import { buildSignedInternalR2Url, buildSignedPrefixR2Url } from "@/lib/a11y/r2-signed";
import { callPdfEngine } from "@/lib/a11y/engine-client";
import {
  MAX_PAGES_PER_JOB,
  paidRangeAfterCount,
  validateRemediateRequest,
  type RemediateRequestOptions,
} from "@/lib/a11y/remediate-guard";
import { runSourceAudit, sourceSize } from "@/lib/a11y/run-audit";
import type { ExtractResponse } from "@/lib/a11y/ast-schema";
import { meterOf, recordEngineRun } from "@/lib/a11y/engine-runs";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/[id]/remediate starts a paid job.
 *
 * A fresh upload (never checked on the server) is charged first, for the range the browser
 * counted, and only then checked (veraPDF, triage). The check's own page count settles the
 * charge: fewer pages give the difference back, more take it from the wallet. A file we can't
 * fix gets every page back and stays in the account to look at. Then the AI reading starts.
 *
 * A document that was already checked (a re-run, a later page range, a split part) is
 * validated and charged as before.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Sign in to fix a PDF.", requiresAuth: true }, { status: 401 });
  }

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const rawBody = (await request.json().catch(() => ({}))) as RemediateRequestOptions | null;
  const body: RemediateRequestOptions = rawBody && typeof rawBody === "object" ? rawBody : {};

  if ((doc.status === "review" || doc.status === "review_ready" || doc.status === "verified") && doc.astR2Key) {
    return Response.json({ status: doc.status, documentId: doc.id, alreadyReady: true });
  }
  if (doc.status === "processing" || doc.status === "auditing") {
    return Response.json(
      { error: "This document is already being fixed.", status: doc.status },
      { status: 409 }
    );
  }

  const origin = request.nextUrl.origin;
  const fresh = !doc.auditBeforeJson && (doc.status === "uploading" || doc.status === "failed");
  if (fresh) return startFreshJob(bindings, session.user.id, doc, body, origin);

  const check = validateRemediateRequest(doc, body);
  if (!check.ok) {
    return Response.json({ error: check.error, code: check.code, ...(check.extra ?? {}) }, { status: check.status });
  }

  const debit = await debitPageCredits(bindings.db, session.user.id, doc.id, check.selectedPages, {
    astKey: `docs/${doc.id}/ast.json`,
    pageRangeStart: check.pageRangeStart,
    pageRangeEnd: check.pageRangeEnd,
    ownerRestrictionAck: check.ownerRestrictionAck,
  });
  if (debit.conflict || (debit.alreadyCharged && (await runningNow(bindings.db, doc.id)))) {
    return Response.json(
      { error: debit.error || "This document is already being fixed.", remainingCredits: debit.remainingCredits },
      { status: 409 }
    );
  }
  if (!debit.success) {
    return Response.json(
      {
        error: debit.error || "Not enough pages.",
        requiresCredits: true,
        neededPages: check.selectedPages,
        remainingCredits: debit.remainingCredits,
      },
      { status: 402 }
    );
  }

  return dispatchReading(bindings, doc, origin, {
    start: check.pageRangeStart,
    end: check.pageRangeEnd,
    remainingCredits: debit.remainingCredits,
  });
}

/** Charge, check on the server, settle the charge, then read. */
/** True while another request is checking, reading or building this document. */
async function runningNow(db: AppBindings["db"], documentId: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT "status" FROM "documents" WHERE "id" = ?`)
    .bind(documentId)
    .first<{ status: string }>();
  return row?.status === "auditing" || row?.status === "processing" || row?.status === "compiling";
}

async function startFreshJob(
  bindings: AppBindings,
  userId: string,
  doc: DocumentRow,
  body: RemediateRequestOptions,
  origin: string
): Promise<Response> {
  const claimedPages = doc.pageCount;
  const claimedStart = doc.pageRangeStart ?? 1;
  const claimedEnd = doc.pageRangeEnd ?? Math.min(claimedPages, MAX_PAGES_PER_JOB);
  const charge = claimedEnd - claimedStart + 1;
  if (!Number.isInteger(charge) || charge < 1) {
    return Response.json({ error: "Upload the PDF again." }, { status: 400 });
  }

  const size = await sourceSize(bindings, doc.r2SourceKey);
  if (size === null) {
    return Response.json({ error: "The upload didn't finish. Upload the PDF again." }, { status: 400 });
  }

  const debit = await debitPageCredits(bindings.db, userId, doc.id, charge, {
    fromStatuses: ["uploading", "failed"],
    toStatus: "auditing",
    astKey: `docs/${doc.id}/ast.json`,
    pageRangeStart: claimedStart,
    pageRangeEnd: claimedEnd,
    ownerRestrictionAck: body.acknowledgeOwnerRestricted === true,
  });
  // Two starts at once: one wins the charge, the other finds it already charged and running.
  if (debit.conflict || (debit.alreadyCharged && (await runningNow(bindings.db, doc.id)))) {
    return Response.json({ error: "This document is already being fixed." }, { status: 409 });
  }
  if (!debit.success) {
    return Response.json(
      {
        error: debit.error || "Not enough pages.",
        requiresCredits: true,
        neededPages: charge,
        remainingCredits: debit.remainingCredits,
      },
      { status: 402 }
    );
  }

  try {
    await bindings.db
      .prepare(`UPDATE "documents" SET "fileSizeBytes" = ? WHERE "id" = ?`)
      .bind(size, doc.id)
      .run();
    await runSourceAudit(bindings, { ...doc, fileSizeBytes: size }, origin);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Check failed";
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'failed', "errorCode" = 'AUDIT_FAILED', "errorMessage" = ?, "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();
    await refundPageCredits(bindings.db, doc.id, "Automatic refund: the file couldn't be read");
    return Response.json(
      { error: "We couldn't read this PDF. Your pages are back. Try again in a moment.", documentId: doc.id },
      { status: 502 }
    );
  }

  const audited = await getDocumentById(bindings.db, doc.id);
  if (!audited) return Response.json({ error: "Document not found" }, { status: 404 });

  // Back to `audited` with every page returned: the studio shows why and what can be done.
  const stopAndRefund = async (reason: string, status: number, payload: Record<string, unknown>) => {
    await refundPageCredits(bindings.db, doc.id, `Automatic refund: ${reason}`);
    await bindings.db
      .prepare(`UPDATE "documents" SET "status" = 'audited', "updatedAt" = ? WHERE "id" = ? AND "status" = 'auditing'`)
      .bind(new Date().toISOString(), doc.id)
      .run();
    return Response.json({ documentId: doc.id, refunded: true, ...payload }, { status });
  };

  const range = paidRangeAfterCount({
    claimedPages,
    claimedStart,
    claimedEnd,
    actualPages: audited.pageCount,
  });
  if (!range) {
    return stopAndRefund("the chosen pages aren't in the file", 400, {
      error: `This PDF has ${audited.pageCount} pages. Your pages are back; choose pages again.`,
      code: "INVALID_PAGE_RANGE",
    });
  }

  const check = validateRemediateRequest(audited, {
    allowHtmlConversion: body.allowHtmlConversion,
    acknowledgeOwnerRestricted: body.acknowledgeOwnerRestricted,
    pageRangeStart: range.start,
    pageRangeEnd: range.end,
  });
  if (!check.ok) {
    return stopAndRefund(check.code.toLowerCase(), check.status, {
      error: check.error,
      code: check.code,
      ...(check.extra ?? {}),
    });
  }

  let remainingCredits = debit.remainingCredits;
  if (check.selectedPages !== charge) {
    const adjusted = await adjustDocumentCharge(
      bindings.db,
      doc.id,
      check.selectedPages,
      check.selectedPages < charge
        ? `The file has fewer pages: ${charge - check.selectedPages} back`
        : `The file has more pages: ${check.selectedPages - charge} more`
    );
    if (!adjusted.success) {
      return stopAndRefund("not enough pages for the whole file", 402, {
        error: `This PDF has ${audited.pageCount} pages, more than were paid for. Your pages are back.`,
        requiresCredits: true,
        neededPages: check.selectedPages,
        remainingCredits: adjusted.remainingCredits + charge,
      });
    }
    remainingCredits = adjusted.remainingCredits;
  }

  const moved = await bindings.db
    .prepare(
      `UPDATE "documents"
       SET "status" = 'processing', "pageRangeStart" = ?, "pageRangeEnd" = ?, "ownerRestrictionAck" = ?, "updatedAt" = ?
       WHERE "id" = ? AND "status" = 'auditing'`
    )
    .bind(check.pageRangeStart, check.pageRangeEnd, check.ownerRestrictionAck ? 1 : 0, new Date().toISOString(), doc.id)
    .run();
  if (!moved.meta.changes) {
    // The reaper gave up on it meanwhile (and refunded): don't read it.
    return Response.json({ error: "This took too long. Your pages are back; try again." }, { status: 409 });
  }

  return dispatchReading(bindings, audited, origin, {
    start: check.pageRangeStart,
    end: check.pageRangeEnd,
    remainingCredits,
  });
}

/** Sends the paid job to the engine. On failure the pages go back. */
async function dispatchReading(
  bindings: AppBindings,
  doc: Pick<DocumentRow, "id" | "filename" | "r2SourceKey">,
  origin: string,
  job: { start: number; end: number; remainingCredits: number }
): Promise<Response> {
  const astKey = `docs/${doc.id}/ast.json`;
  const payload = {
    document_id: doc.id,
    source_url: buildSignedInternalR2Url(origin, doc.r2SourceKey, "get", 1200),
    filename: doc.filename,
    preview_page_1_only: false,
    page_range_start: job.start,
    page_range_end: job.end,
    ast_upload_url: buildSignedInternalR2Url(origin, astKey, "put", 1200, 10 * 1024 * 1024),
    asset_upload_prefix_url: buildSignedPrefixR2Url(origin, doc.id, "put_prefix", 1200, 25 * 1024 * 1024),
    callback_url: `${origin}/api/engine/callback`,
    callback_secret: process.env.ENGINE_SHARED_SECRET?.trim() || "",
  };
  const reply = {
    documentId: doc.id,
    chargedPages: job.end - job.start + 1,
    pageRangeStart: job.start,
    pageRangeEnd: job.end,
    remainingCredits: job.remainingCredits,
  };

  try {
    if (bindings.pdfEngine) {
      // Cloudflare Container: the job runs on its own and reports back to the callback.
      await callPdfEngine<{ accepted: boolean }>(bindings, "/jobs/extract", payload, {
        documentId: doc.id,
        timeoutMs: 30_000,
      });
      return Response.json({ status: "processing", ...reply }, { status: 202 });
    }

    // Local uvicorn: run it here and update D1 directly.
    const extracted = await callPdfEngine<ExtractResponse>(bindings, "/extract", payload, {
      documentId: doc.id,
      timeoutMs: 180_000,
    });
    await recordEngineRun(bindings.db, {
      documentId: doc.id,
      jobType: "extract",
      outcome: "ok",
      meter: meterOf(extracted),
      pages: extracted.page_count,
    });
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'review_ready', "pagesProcessed" = ?, "wordRecallMin" = ?, "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(extracted.page_count, extracted.word_recall_min ?? null, new Date().toISOString(), doc.id)
      .run();
    return Response.json({ status: "review_ready", ...reply });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Extraction dispatch failed";
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'failed', "errorCode" = 'DISPATCH_FAILED', "errorMessage" = ?, "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();
    await refundPageCredits(bindings.db, doc.id, "Automatic refund: extraction dispatch failed");
    return Response.json(
      { error: "The job didn't start. Your pages are back; try again.", documentId: doc.id },
      { status: 502 }
    );
  }
}
