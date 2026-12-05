import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess } from "@/lib/a11y/documents";
import { runSourceAudit, sourceSize } from "@/lib/a11y/run-audit";
import { claimFreeCheck, releaseFreeCheck } from "@/lib/a11y/free-check";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/[id]/check: the account's one free server check.
 *
 * Runs veraPDF and the eight checks on an uploaded file (the same step a paid job starts with)
 * and leaves the document `audited`, where the studio shows every error and how to fix it.
 * Signed-in accounts only, once each; public pages check in the browser instead.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in to check a PDF.", requiresAuth: true }, { status: 401 });

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  if (doc.auditBeforeJson) return Response.json({ documentId: doc.id, alreadyChecked: true });
  if (doc.status !== "uploading") {
    return Response.json({ error: "This document is already being checked.", status: doc.status }, { status: 409 });
  }

  const size = await sourceSize(bindings, doc.r2SourceKey);
  if (size === null) return Response.json({ error: "The upload didn't finish. Upload the PDF again." }, { status: 400 });

  // One run per document: a second click finds it already checking.
  const moved = await bindings.db
    .prepare(
      `UPDATE "documents" SET "status" = 'auditing', "fileSizeBytes" = ?, "updatedAt" = ?
       WHERE "id" = ? AND "status" = 'uploading'`
    )
    .bind(size, new Date().toISOString(), doc.id)
    .run();
  if (!moved.meta.changes) {
    return Response.json({ error: "This document is already being checked." }, { status: 409 });
  }

  // Then the account's one free check: taken by another document, this one goes back to waiting.
  if (!(await claimFreeCheck(bindings.db, session.user.id, doc.id))) {
    await bindings.db
      .prepare(`UPDATE "documents" SET "status" = 'uploading', "updatedAt" = ? WHERE "id" = ? AND "status" = 'auditing'`)
      .bind(new Date().toISOString(), doc.id)
      .run();
    return Response.json(
      { error: "You've used your free check. Fixing a PDF runs the same check.", freeCheckUsed: true },
      { status: 403 }
    );
  }

  try {
    const audit = await runSourceAudit(bindings, { ...doc, fileSizeBytes: size }, request.nextUrl.origin);
    await bindings.db
      .prepare(`UPDATE "documents" SET "status" = 'audited', "updatedAt" = ? WHERE "id" = ? AND "status" = 'auditing'`)
      .bind(new Date().toISOString(), doc.id)
      .run();
    return Response.json({
      documentId: doc.id,
      failedChecks: typeof audit.verapdf?.failed_checks === "number" ? audit.verapdf.failed_checks : null,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Check failed";
    await bindings.db
      .prepare(
        `UPDATE "documents" SET "status" = 'failed', "errorCode" = 'AUDIT_FAILED', "errorMessage" = ?, "updatedAt" = ?
         WHERE "id" = ?`
      )
      .bind(msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();
    await releaseFreeCheck(bindings.db, session.user.id, doc.id);
    return Response.json(
      { error: "We couldn't read this PDF on our server. Your free check is still yours.", documentId: doc.id },
      { status: 502 }
    );
  }
}
