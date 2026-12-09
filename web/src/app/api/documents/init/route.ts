import crypto from "crypto";
import { NextRequest } from "next/server";
import { getBindings, scheduleBackground } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { MAX_PDF_UPLOAD_BYTES, mintSignedR2Token } from "@/lib/a11y/r2-signed";
import { warmAuditContainer } from "@/lib/a11y/engine-client";
import { MAX_PAGES_PER_JOB, MAX_TOTAL_PAGES } from "@/lib/a11y/remediate-guard";
import { freeCheckAvailable } from "@/lib/a11y/free-check";
import { FREE_TRIAL_MAX_PAGES, freeTrialAvailable } from "@/lib/a11y/free-trial";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/init
 * The first server step of a paid job, after the browser has checked the file:
 * `{ filename, sizeBytes, pageCount, pageRangeStart?, pageRangeEnd?, acknowledgeOwnerRestricted? }`.
 * Needs a session and enough pages in the wallet for the range (1 to 50 pages). Inserts an
 * `uploading` row and returns a short-lived PUT URL for the file. Nothing is charged here: the
 * charge happens when the job starts (`/remediate`), which counts the pages again.
 *
 * `purpose: "check"` is the account's one free server check (`/check`): it needs no pages,
 * only that the account hasn't used its free check.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Sign in to fix a PDF.", requiresAuth: true }, { status: 401 });
  }

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  if (bindings.uploadLimiter) {
    const { success } = await bindings.uploadLimiter.limit({ key: `upload:${session.user.id}` });
    if (!success) {
      return Response.json({ error: "Too many uploads right now. Wait a minute and try again." }, { status: 429 });
    }
  }

  const body = (await request.json().catch(() => null)) as {
    filename?: unknown;
    sizeBytes?: unknown;
    pageCount?: unknown;
    pageRangeStart?: unknown;
    pageRangeEnd?: unknown;
    acknowledgeOwnerRestricted?: unknown;
    purpose?: unknown;
  } | null;
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Expected JSON with filename, sizeBytes and pageCount." }, { status: 400 });
  }

  const sizeBytes = Number(body.sizeBytes);
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_PDF_UPLOAD_BYTES) {
    return Response.json({ error: "The PDF must be between 1 byte and 50 MB." }, { status: 400 });
  }

  const pageCount = Number(body.pageCount);
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    return Response.json({ error: "Expected the PDF's page count." }, { status: 400 });
  }
  if (pageCount > MAX_TOTAL_PAGES) {
    return Response.json(
      { error: `This PDF has ${pageCount} pages. Split it into files of ${MAX_TOTAL_PAGES} pages or fewer.` },
      { status: 422 }
    );
  }

  const start = body.pageRangeStart === undefined ? 1 : Number(body.pageRangeStart);
  const end =
    body.pageRangeEnd === undefined ? Math.min(pageCount, start + MAX_PAGES_PER_JOB - 1) : Number(body.pageRangeEnd);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end > pageCount) {
    return Response.json({ error: `Choose pages between 1 and ${pageCount}.` }, { status: 400 });
  }
  const pages = end - start + 1;
  if (pages > MAX_PAGES_PER_JOB) {
    return Response.json({ error: `Choose up to ${MAX_PAGES_PER_JOB} pages at a time.` }, { status: 400 });
  }

  // Uploads only for pages already paid for, the account's one free 5-page document trial,
  // or the account's one free server check: an account with none of those can't make the server work.
  const forFreeCheck = body.purpose === "check";
  const forFreeTrial = body.purpose === "trial";
  if (forFreeCheck && !(await freeCheckAvailable(bindings.db, session.user.id))) {
    return Response.json(
      { error: "You've used your free check. Fixing a PDF runs the same check.", freeCheckUsed: true },
      { status: 403 }
    );
  }
  if (forFreeTrial) {
    if (pageCount > FREE_TRIAL_MAX_PAGES || start !== 1 || end !== pageCount) {
      return Response.json(
        {
          error: `Your free trial covers 1 complete document up to ${FREE_TRIAL_MAX_PAGES} pages. This PDF has ${pageCount} pages.`,
          code: "FREE_TRIAL_PAGE_LIMIT",
        },
        { status: 422 }
      );
    }
    if (!(await freeTrialAvailable(bindings.db, session.user.id))) {
      return Response.json(
        { error: "You've already used your free document conversion.", freeTrialUsed: true },
        { status: 403 }
      );
    }
  }
  const wallet = await ensureWallet(bindings.db, session.user.id);
  if (!forFreeCheck && !forFreeTrial && wallet.pageCredits < pages) {
    return Response.json(
      {
        error: `Fixing ${pages} ${pages === 1 ? "page" : "pages"} needs ${pages} pages. You have ${wallet.pageCredits}.`,
        requiresCredits: true,
        neededPages: pages,
        remainingCredits: wallet.pageCredits,
      },
      { status: 402 }
    );
  }

  const rawFilename =
    typeof body.filename === "string" && body.filename.trim().length > 0 ? body.filename.trim() : "document.pdf";
  const safeName = rawFilename.replace(/[^\w.\- ()]/g, "_").slice(0, 180) || "document.pdf";

  const docId = crypto.randomUUID();
  const sourceKey = `docs/${docId}/source.pdf`;
  const now = new Date().toISOString();

  // The browser's page count and range are kept until the job counts the pages itself.
  await bindings.db
    .prepare(
      `INSERT INTO "documents"
       ("id", "userId", "filename", "fileSizeBytes", "pageCount", "r2SourceKey", "status",
        "pageRangeStart", "pageRangeEnd", "ownerRestrictionAck", "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, ?, ?, 'uploading', ?, ?, ?, ?, ?)`
    )
    .bind(
      docId,
      session.user.id,
      safeName,
      sizeBytes,
      pageCount,
      sourceKey,
      start,
      end,
      body.acknowledgeOwnerRestricted === true ? 1 : 0,
      now,
      now
    )
    .run();

  // Same-origin relative URL: the browser's PUT never needs a CORS preflight.
  const uploadToken = mintSignedR2Token({
    op: "put",
    key: sourceKey,
    maxBytes: sizeBytes,
    exp: Math.floor(Date.now() / 1000) + 900,
  });
  const uploadUrl = `/api/internal/r2?token=${encodeURIComponent(uploadToken)}`;

  // A paying job is about to start: wake the engine while the file uploads.
  scheduleBackground(bindings, warmAuditContainer(bindings, docId));

  return Response.json({ id: docId, uploadUrl, chargedPages: pages }, { status: 201 });
}
