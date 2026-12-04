import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { debitPageCredits, refundPageCredits } from "@/lib/accounts/credits";
import { authorizeDocumentAccess, readAnonTokenHash } from "@/lib/a11y/documents";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
} from "@/lib/a11y/r2-signed";
import { callPdfEngine } from "@/lib/a11y/engine-client";
import {
  validateRemediateRequest,
  type RemediateRequestOptions,
} from "@/lib/a11y/remediate-guard";
import type { ExtractResponse } from "@/lib/a11y/ast-schema";
import { meterOf, recordEngineRun } from "@/lib/a11y/engine-runs";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) {
    return Response.json(
      { error: "Please sign in to remediate and download full documents.", requiresAuth: true },
      { status: 401 }
    );
  }

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id, anonHash);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const rawBody = (await request.json().catch(() => ({}))) as RemediateRequestOptions | null;
  const body: RemediateRequestOptions =
    rawBody && typeof rawBody === "object" ? rawBody : {};

  // Server-side Pre-Spend Triage & Page-Range enforcement (Red -> 422, etc.)
  const check = validateRemediateRequest(doc, body);
  if (!check.ok) {
    return Response.json(
      { error: check.error, code: check.code, ...(check.extra ?? {}) },
      { status: check.status }
    );
  }

  // If AST is already ready, return immediately
  if (
    (doc.status === "review" || doc.status === "review_ready" || doc.status === "verified") &&
    doc.astR2Key
  ) {
    return Response.json({ status: doc.status, documentId: doc.id, alreadyReady: true });
  }

  if (doc.status === "processing") {
    return Response.json(
      { error: "Remediation is already in progress for this document.", status: "processing" },
      { status: 409 }
    );
  }

  const astKey = `docs/${doc.id}/ast.json`;

  // Atomic lock-first page-credit debit for exact selected pages (1..50)
  const debit = await debitPageCredits(
    bindings.db,
    session.user.id,
    doc.id,
    check.selectedPages,
    {
      astKey,
      pageRangeStart: check.pageRangeStart,
      pageRangeEnd: check.pageRangeEnd,
      ownerRestrictionAck: check.ownerRestrictionAck,
    }
  );

  if (debit.conflict) {
    return Response.json(
      {
        error: debit.error || "Remediation is already in progress for this document.",
        remainingCredits: debit.remainingCredits,
      },
      { status: 409 }
    );
  }

  if (!debit.success) {
    return Response.json(
      {
        error: debit.error || "Insufficient page credits.",
        requiresCredits: true,
        neededPages: check.selectedPages,
        remainingCredits: debit.remainingCredits,
      },
      { status: 402 }
    );
  }

  const origin = request.nextUrl.origin;
  const sourceUrl = buildSignedInternalR2Url(origin, doc.r2SourceKey, "get", 1200);
  const astUploadUrl = buildSignedInternalR2Url(origin, astKey, "put", 1200, 10 * 1024 * 1024);
  const assetUploadPrefixUrl = buildSignedPrefixR2Url(
    origin,
    doc.id,
    "put_prefix",
    1200,
    25 * 1024 * 1024
  );

  const payload = {
    document_id: doc.id,
    source_url: sourceUrl,
    filename: doc.filename,
    preview_page_1_only: false,
    page_range_start: check.pageRangeStart,
    page_range_end: check.pageRangeEnd,
    ast_upload_url: astUploadUrl,
    asset_upload_prefix_url: assetUploadPrefixUrl,
    callback_url: `${origin}/api/engine/callback`,
    callback_secret: process.env.ENGINE_SHARED_SECRET?.trim() || "",
  };

  try {
    if (bindings.pdfEngine) {
      // Production Cloudflare Container: Heavy Lane async DO dispatch
      await callPdfEngine<{ accepted: boolean }>(bindings, "/jobs/extract", payload, {
        documentId: doc.id,
        timeoutMs: 30_000,
      });
      return Response.json(
        {
          status: "processing",
          documentId: doc.id,
          chargedPages: check.selectedPages,
          pageRangeStart: check.pageRangeStart,
          pageRangeEnd: check.pageRangeEnd,
          remainingCredits: debit.remainingCredits,
        },
        { status: 202 }
      );
    } else {
      // Local dev uvicorn: run synchronously and update D1 directly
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
          `UPDATE "documents"
           SET "status" = 'review_ready',
               "pagesProcessed" = ?,
               "wordRecallMin" = ?,
               "updatedAt" = ?
           WHERE "id" = ?`
        )
        .bind(
          extracted.page_count,
          extracted.word_recall_min ?? null,
          new Date().toISOString(),
          doc.id
        )
        .run();
      return Response.json({
        status: "review_ready",
        documentId: doc.id,
        chargedPages: check.selectedPages,
        pageRangeStart: check.pageRangeStart,
        pageRangeEnd: check.pageRangeEnd,
        remainingCredits: debit.remainingCredits,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Extraction dispatch failed";
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'failed', "errorCode" = 'DISPATCH_FAILED', "errorMessage" = ?, "updatedAt" = ? WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();
    await refundPageCredits(bindings.db, doc.id, "Automatic refund: extraction dispatch failed");
    return Response.json(
      { error: "Extraction failed; your page credits were automatically refunded." },
      { status: 502 }
    );
  }
}
