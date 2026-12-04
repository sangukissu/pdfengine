import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import {
  authorizeDocumentAccess,
  getDocumentById,
  parseDocumentTriage,
  readAnonTokenHash,
} from "@/lib/a11y/documents";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
} from "@/lib/a11y/r2-signed";
import { callPdfEngine } from "@/lib/a11y/engine-client";
import {
  acquirePreviewLock,
  finalizePreviewInDb,
  findExistingPreviewForDocOrCaller,
  releasePreviewLockOnFailure,
} from "@/lib/a11y/preview-lock";
import type { ExtractResponse, VeraPdfSummary } from "@/lib/a11y/ast-schema";
import { meterOf, recordEngineRun } from "@/lib/a11y/engine-runs";

export const dynamic = "force-dynamic";

function parseVerapdf(jsonStr: string | null): VeraPdfSummary | null {
  if (!jsonStr) return null;
  try {
    return JSON.parse(jsonStr) as VeraPdfSummary;
  } catch {
    return null;
  }
}

/**
 * GET /api/documents/[id]/preview
 * Fetches the cached R2 1-page preview HTML + veraPDF summary for this document.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const session = await getSession();
  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null,
    anonHash
  );
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  let previewHtml: string | null = null;
  if (doc.previewR2Key) {
    const obj = await bindings.bucket.get(doc.previewR2Key);
    if (obj) previewHtml = await obj.text();
  } else if (doc.previewHtml) {
    previewHtml = doc.previewHtml;
  }

  if (!previewHtml) {
    return Response.json({ error: "No preview generated for this document yet." }, { status: 404 });
  }

  const verapdfAfter = parseVerapdf(doc.previewVerapdfJson);
  return Response.json({
    previewHtml,
    previewVerapdf: verapdfAfter,
    verapdfAfter,
    previewPage: doc.previewPage ?? 1,
    previewR2Key: doc.previewR2Key,
    cached: true,
  });
}

/**
 * POST /api/documents/[id]/preview
 * Free 1-page Live Preview (rate-limited + atomically locked to 1 page per
 * documentId AND per (sourceSha256, userId || anonTokenHash)).
 * Stores preview HTML in R2 (`docs/${id}/preview/p${page}.html`) and sets
 * `previewHtml = NULL` in D1 to eliminate D1 2 MB row bombs.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  if (bindings.previewLimiter) {
    const ip =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const { success } = await bindings.previewLimiter.limit({ key: `preview:${ip}` });
    if (!success) {
      return Response.json(
        { error: "Free preview rate limit reached. Sign in or wait a minute." },
        { status: 429 }
      );
    }
  }

  const session = await getSession();
  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null,
    anonHash
  );
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const triage = parseDocumentTriage(doc);
  if (doc.triageTier === "red" || triage?.tier === "red" || triage?.can_remediate === false) {
    return Response.json(
      { error: triage?.headline || "Preview is not available for blocked PDFs." },
      { status: 422 }
    );
  }

  const caller = { userId: session?.user.id ?? null, anonTokenHash: anonHash };
  const existing = await findExistingPreviewForDocOrCaller(bindings.db, doc, caller);

  if (existing.status === "cached") {
    let html: string | null = existing.previewHtmlFallback;
    if (existing.previewR2Key) {
      const obj = await bindings.bucket.get(existing.previewR2Key);
      if (obj) html = await obj.text();
    }
    const verapdfAfter = parseVerapdf(existing.previewVerapdfJson);
    return Response.json({
      previewHtml: html || "",
      previewVerapdf: verapdfAfter,
      verapdfAfter,
      previewPage: existing.previewPage,
      previewR2Key: existing.previewR2Key,
      cached: true,
      locked: true,
    });
  }

  if (existing.status === "in_progress") {
    return Response.json(
      { error: "A preview for this PDF is already being generated.", previewPage: existing.previewPage },
      { status: 409 }
    );
  }

  // Parse optional `{ page?: number }` (defaults to smart triage recommended_preview_page || 1)
  const rawBody = (await request.json().catch(() => ({}))) as { page?: unknown } | null;
  const defaultPage = Math.min(
    Math.max(1, triage?.recommended_preview_page ?? 1),
    Math.max(1, doc.pageCount || 1)
  );
  const requestedPage =
    rawBody && rawBody.page !== undefined && rawBody.page !== null
      ? Number(rawBody.page)
      : defaultPage;

  const maxPage = Math.max(1, doc.pageCount || 1);
  if (!Number.isInteger(requestedPage) || requestedPage < 1 || requestedPage > maxPage) {
    return Response.json(
      { error: `Preview page must be an integer between 1 and ${maxPage}.` },
      { status: 400 }
    );
  }

  // Atomic 1-page lock on this document row
  const locked = await acquirePreviewLock(bindings.db, doc.id, requestedPage);
  if (!locked) {
    const fresh = await getDocumentById(bindings.db, doc.id);
    if (fresh?.previewR2Key) {
      const obj = await bindings.bucket.get(fresh.previewR2Key);
      const html = obj ? await obj.text() : "";
      const verapdfAfter = parseVerapdf(fresh.previewVerapdfJson);
      return Response.json({
        previewHtml: html,
        previewVerapdf: verapdfAfter,
        verapdfAfter,
        previewPage: fresh.previewPage ?? 1,
        previewR2Key: fresh.previewR2Key,
        cached: true,
        locked: true,
      });
    }
    return Response.json(
      { error: "Preview is already being generated for this document." },
      { status: 409 }
    );
  }

  const previewR2Key = `docs/${doc.id}/preview/p${requestedPage}.html`;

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

    const extracted = await callPdfEngine<ExtractResponse>(
      bindings,
      "/preview",
      {
        document_id: doc.id,
        source_url: sourceUrl,
        filename: doc.filename,
        page: requestedPage,
        preview_page_1_only: requestedPage === 1,
        asset_upload_prefix_url: assetUploadPrefixUrl,
      },
      { documentId: doc.id, timeoutMs: 90_000 }
    );

    await recordEngineRun(bindings.db, {
      documentId: doc.id,
      jobType: "preview",
      outcome: "ok",
      meter: meterOf(extracted),
      pages: 1,
    });

    let previewHtml = extracted.preview_html || "";
    const uploadedObj = await bindings.bucket.get(previewR2Key);
    if (uploadedObj) {
      previewHtml = await uploadedObj.text();
    } else if (previewHtml) {
      await bindings.bucket.put(previewR2Key, previewHtml, {
        httpMetadata: { contentType: "text/html; charset=utf-8" },
      });
    }

    const verapdfAfter = extracted.verapdf_after ?? extracted.preview_verapdf ?? null;
    await finalizePreviewInDb(
      bindings.db,
      doc.id,
      previewR2Key,
      requestedPage,
      verapdfAfter ? JSON.stringify(verapdfAfter) : null
    );

    return Response.json({
      previewHtml,
      previewVerapdf: verapdfAfter,
      verapdfAfter,
      previewPage: requestedPage,
      previewR2Key,
      cached: false,
    });
  } catch (err) {
    await releasePreviewLockOnFailure(bindings.db, doc.id, requestedPage);
    const msg = err instanceof Error ? err.message : "Preview generation failed";
    return Response.json({ error: msg }, { status: 502 });
  }
}
