import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import {
  ANON_COOKIE_NAME,
  getOrCreateAnonCookie,
  listUserDocuments,
  serializeDocumentSummaryForClient,
  stripAuditBase64,
} from "@/lib/a11y/documents";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
  hasPdfMagicWithin,
} from "@/lib/a11y/r2-signed";
import { auditPdf } from "@/lib/a11y/engine-client";
import { meterOf, recordEngineRun } from "@/lib/a11y/engine-runs";

export const dynamic = "force-dynamic";

const MAX_LEGACY_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB cap for buffered legacy route

export async function GET() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }
  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [wallet, docs] = await Promise.all([
    ensureWallet(bindings.db, session.user.id),
    listUserDocuments(bindings.db, session.user.id, 50),
  ]);

  return Response.json({
    wallet,
    documents: docs.map(serializeDocumentSummaryForClient),
  });
}

/**
 * POST /api/documents (Legacy single-step multipart upload, capped at 10 MB).
 * Larger files (>10 MB up to 50 MB) MUST use 2-step streaming upload:
 *   1. POST /api/documents/init
 *   2. PUT <uploadUrl>
 *   3. POST /api/documents/[id]/audit
 */
export async function POST(request: NextRequest) {
  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }

  if (bindings.auditLimiter) {
    const ip =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const { success } = await bindings.auditLimiter.limit({ key: `audit:${ip}` });
    if (!success) {
      return Response.json(
        { error: "Too many audits right now. Please wait a minute and try again." },
        { status: 429 }
      );
    }
  }

  // Reject oversized uploads BEFORE buffering multipart formData in Worker RAM
  const declaredLen = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_LEGACY_UPLOAD_BYTES + 262_144) {
    return Response.json(
      {
        error:
          "Files larger than 10 MB must use the 2-step streaming upload endpoint (POST /api/documents/init).",
        useInitEndpoint: "/api/documents/init",
      },
      { status: 413 }
    );
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return Response.json(
      { error: "Expected multipart/form-data with a PDF file." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Missing PDF file field." }, { status: 400 });
  }
  if (file.size <= 0) {
    return Response.json({ error: "PDF file cannot be empty." }, { status: 400 });
  }
  if (file.size > MAX_LEGACY_UPLOAD_BYTES) {
    return Response.json(
      {
        error:
          "Files larger than 10 MB must use the 2-step streaming upload endpoint (POST /api/documents/init).",
        useInitEndpoint: "/api/documents/init",
      },
      { status: 413 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  // ISO 32000-1 compliant: `%PDF-` may appear anywhere within the first 1,024 bytes
  if (!hasPdfMagicWithin(bytes, 1024)) {
    return Response.json(
      { error: "Invalid file format. Please upload a genuine PDF document." },
      { status: 400 }
    );
  }

  const session = await getSession();
  const anon = await getOrCreateAnonCookie();
  const docId = crypto.randomUUID();
  const safeName = (file.name || "document.pdf").replace(/[^\w.\- ()]/g, "_").slice(0, 180);
  const sourceKey = `docs/${docId}/source.pdf`;
  const now = new Date().toISOString();
  const expiresAt = session ? null : new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

  await bindings.bucket.put(sourceKey, bytes, {
    httpMetadata: { contentType: "application/pdf" },
  });

  await bindings.db
    .prepare(
      `INSERT INTO "documents"
       ("id", "userId", "anonTokenHash", "filename", "fileSizeBytes", "r2SourceKey", "status", "createdAt", "updatedAt", "expiresAt")
       VALUES (?, ?, ?, ?, ?, ?, 'auditing', ?, ?, ?)`
    )
    .bind(
      docId,
      session?.user.id ?? null,
      anon.tokenHash,
      safeName,
      bytes.byteLength,
      sourceKey,
      now,
      now,
      expiresAt
    )
    .run();

  try {
    const origin = request.nextUrl.origin;
    const sourceUrl = buildSignedInternalR2Url(origin, sourceKey, "get", 600);
    const assetUploadPrefixUrl = buildSignedPrefixR2Url(
      origin,
      docId,
      "put_prefix",
      600,
      10 * 1024 * 1024
    );
    const rawAudit = await auditPdf(
      bindings,
      {
        document_id: docId,
        source_url: sourceUrl,
        filename: safeName,
        asset_upload_prefix_url: assetUploadPrefixUrl,
      },
      { timeoutMs: 90_000 }
    );

    await recordEngineRun(bindings.db, {
      documentId: docId,
      jobType: "audit",
      outcome: "ok",
      meter: meterOf(rawAudit),
      pages: rawAudit.page_count,
    });
    const audit = stripAuditBase64(rawAudit);
    const triage = audit.triage ?? null;
    const updatedAt = new Date().toISOString();

    await bindings.db
      .prepare(
        `UPDATE "documents"
         SET "status" = 'audited',
             "pageCount" = ?,
             "sourceSha256" = ?,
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
        audit.is_scanned ? 1 : 0,
        audit.is_form_pdf ? 1 : 0,
        audit.detected_lang || "en",
        triage?.tier ?? null,
        triage?.mode ?? null,
        triage ? JSON.stringify(triage) : null,
        typeof audit.verapdf?.failed_checks === "number" ? audit.verapdf.failed_checks : null,
        typeof audit.score_0_100 === "number" ? audit.score_0_100 : null,
        JSON.stringify(audit),
        updatedAt,
        docId
      )
      .run();

    const response = NextResponse.json({
      id: docId,
      filename: safeName,
      status: "audited",
      audit,
    });

    if (anon.isNew) {
      response.cookies.set(ANON_COOKIE_NAME, anon.rawToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Audit failed";
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'failed', "errorCode" = 'AUDIT_FAILED', "errorMessage" = ?, "updatedAt" = ? WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), docId)
      .run();
    return Response.json(
      { error: "Could not audit this PDF right now. Please try again in a moment." },
      { status: 502 }
    );
  }
}
