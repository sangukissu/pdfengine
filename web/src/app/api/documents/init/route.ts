import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getBindings, scheduleBackground } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { ANON_COOKIE_NAME, getOrCreateAnonCookie } from "@/lib/a11y/documents";
import { MAX_PDF_UPLOAD_BYTES, mintSignedR2Token } from "@/lib/a11y/r2-signed";
import { warmAuditContainer } from "@/lib/a11y/engine-client";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/init
 * Step 1 of 2-step zero-buffer streaming PDF upload:
 * validates filename & sizeBytes (1..52,428,800), inserts `uploading` row,
 * sets anon cookie, warms Fast Lane container non-blockingly, and returns
 * a short-lived exact-key PUT `uploadUrl`.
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
        { error: "Too many uploads right now. Please wait a minute and try again." },
        { status: 429 }
      );
    }
  }

  const body = (await request.json().catch(() => null)) as {
    filename?: unknown;
    sizeBytes?: unknown;
  } | null;

  if (!body || typeof body !== "object") {
    return Response.json(
      { error: "Expected JSON body with filename and sizeBytes." },
      { status: 400 }
    );
  }

  const sizeBytes = Number(body.sizeBytes);
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_PDF_UPLOAD_BYTES) {
    return Response.json(
      {
        error: `PDF sizeBytes must be an integer between 1 and ${MAX_PDF_UPLOAD_BYTES} bytes (50 MB).`,
      },
      { status: 400 }
    );
  }

  const rawFilename =
    typeof body.filename === "string" && body.filename.trim().length > 0
      ? body.filename.trim()
      : "document.pdf";
  const safeName = rawFilename.replace(/[^\w.\- ()]/g, "_").slice(0, 180) || "document.pdf";

  const session = await getSession();
  const anon = await getOrCreateAnonCookie();
  const docId = crypto.randomUUID();
  const sourceKey = `docs/${docId}/source.pdf`;
  const now = new Date().toISOString();
  const expiresAt = session ? null : new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

  await bindings.db
    .prepare(
      `INSERT INTO "documents"
       ("id", "userId", "anonTokenHash", "filename", "fileSizeBytes", "r2SourceKey", "status", "createdAt", "updatedAt", "expiresAt")
       VALUES (?, ?, ?, ?, ?, ?, 'uploading', ?, ?, ?)`
    )
    .bind(
      docId,
      session?.user.id ?? null,
      anon.tokenHash,
      safeName,
      sizeBytes,
      sourceKey,
      now,
      now,
      expiresAt
    )
    .run();

  // Return a same-origin relative URL so browser XHR PUT never triggers cross-origin CORS preflight
  const exp = Math.floor(Date.now() / 1000) + 900;
  const uploadToken = mintSignedR2Token({
    op: "put",
    key: sourceKey,
    maxBytes: sizeBytes,
    exp,
  });
  const uploadUrl = `/api/internal/r2?token=${encodeURIComponent(uploadToken)}`;

  // Warm the Fast Lane container in the background while the browser streams the PDF to R2
  scheduleBackground(bindings, warmAuditContainer(bindings, docId));

  const response = NextResponse.json({ id: docId, uploadUrl }, { status: 201 });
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
}
