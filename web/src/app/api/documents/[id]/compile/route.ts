import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess, hasDocumentFix } from "@/lib/a11y/documents";
import {
  DocumentASTSchema,
  validateSlimAst,
  type AuditReport,
} from "@/lib/a11y/ast-schema";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
} from "@/lib/a11y/r2-signed";
import { callPdfEngine } from "@/lib/a11y/engine-client";

export const dynamic = "force-dynamic";

/** Initial build (v1) plus up to 10 free post-edit rebuilds per document. */
const MAX_REBUILDS_PER_DOC = 10;

/**
 * POST /api/documents/[id]/compile (Async 202 Accepted)
 * 1. Validates slim DocumentAST (<500 KB, zero base64 data URIs) and saves to R2 `docs/${id}/ast.json`.
 * 2. Atomically locks `status = 'compiling'` (409 if already compiling).
 * 3. Computes `nextVersion = outputVersion + 1`, mints exact `ast_read_url` + server-only
 *    `asset_read_prefix_url` & `asset_upload_prefix_url`, and dispatches ~1 KB JSON to
 *    Heavy Lane `/jobs/compile`.
 * 4. Returns `202 Accepted { status: "compiling", outputVersion: nextVersion }`.
 *    Completion (`compile_complete` / `compile_failed`) arrives via `POST /api/engine/callback`.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in required" }, { status: 401 });

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });
  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  if (!(await hasDocumentFix(bindings.db, doc))) {
    return Response.json(
      { error: "This PDF has no active fix. Start a new fix from Fix PDF." },
      { status: 402 }
    );
  }

  if (doc.status === "compiling") {
    return Response.json(
      { error: "Compilation is already in progress for this document.", status: "compiling" },
      { status: 409 }
    );
  }

  // The free fix is reserved during the initial check, before extraction is complete.
  if (doc.status !== "review" && doc.status !== "review_ready" && doc.status !== "verified") {
    return Response.json({ error: "This PDF isn’t ready to build yet." }, { status: 409 });
  }

  if ((doc.outputVersion || 0) >= MAX_REBUILDS_PER_DOC + 1) {
    return Response.json(
      {
        error: `This document has reached the ${MAX_REBUILDS_PER_DOC}-rebuild limit.`,
        code: "REBUILD_LIMIT_REACHED",
      },
      { status: 429 }
    );
  }

  // Validate optional inline AST update or existing stored AST (strict <500 KB, zero base64)
  const body = (await request.json().catch(() => null)) as { ast?: unknown } | null;
  const astKey = `docs/${doc.id}/ast.json`;

  if (body?.ast) {
    const parsed = DocumentASTSchema.safeParse(body.ast);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid document AST", issues: parsed.error.issues.slice(0, 8) },
        { status: 400 }
      );
    }
    const slim = validateSlimAst(parsed.data);
    if (!slim.ok) {
      return Response.json({ error: slim.error, code: slim.code }, { status: 400 });
    }
    await bindings.bucket.put(astKey, slim.serialized, {
      httpMetadata: { contentType: "application/json; charset=utf-8" },
    });
  } else {
    const sourceAstKey = doc.astR2Key || astKey;
    const stored = await bindings.bucket.get(sourceAstKey);
    if (!stored) {
      return Response.json({ error: "Extracted document AST not found." }, { status: 404 });
    }
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(await stored.text());
    } catch {
      return Response.json({ error: "Stored AST is not valid JSON." }, { status: 500 });
    }
    const parsed = DocumentASTSchema.safeParse(rawJson);
    if (!parsed.success) {
      return Response.json({ error: "Stored AST failed validation." }, { status: 500 });
    }
    const slim = validateSlimAst(parsed.data);
    if (!slim.ok) {
      return Response.json({ error: slim.error, code: slim.code }, { status: 400 });
    }
    if (sourceAstKey !== astKey) {
      await bindings.bucket.put(astKey, slim.serialized, {
        httpMetadata: { contentType: "application/json; charset=utf-8" },
      });
    }
  }

  // Atomic lock: only 1 compile can run at a time per document
  const previousStatus = doc.status;
  const now = new Date().toISOString();
  const lockRes = await bindings.db
    .prepare(
      `UPDATE "documents"
       SET "status" = 'compiling',
           "astR2Key" = ?,
           "errorCode" = NULL,
           "errorMessage" = NULL,
           "updatedAt" = ?
       WHERE "id" = ? AND "status" != 'compiling'`
    )
    .bind(astKey, now, doc.id)
    .run();

  if (!lockRes.meta.changes || lockRes.meta.changes === 0) {
    return Response.json(
      { error: "Compilation is already in progress for this document.", status: "compiling" },
      { status: 409 }
    );
  }

  const nextVersion = (doc.outputVersion || 0) + 1;
  const origin = request.nextUrl.origin;
  const astReadUrl = buildSignedInternalR2Url(origin, astKey, "get", 1200);
  const assetReadPrefixUrl = buildSignedPrefixR2Url(
    origin,
    doc.id,
    "get_prefix",
    1200,
    52_428_800
  );
  const assetUploadPrefixUrl = buildSignedPrefixR2Url(
    origin,
    doc.id,
    "put_prefix",
    1200,
    52_428_800
  );

  let beforeFailed: number | null = doc.beforeFailedChecks ?? null;
  if (beforeFailed === null && doc.auditBeforeJson) {
    try {
      const parsedBefore = JSON.parse(doc.auditBeforeJson) as AuditReport;
      beforeFailed = parsedBefore.verapdf?.failed_checks ?? null;
    } catch {}
  }

  const payload = {
    document_id: doc.id,
    ast_read_url: astReadUrl,
    source_url: buildSignedInternalR2Url(origin, doc.r2SourceKey, "get", 1200),
    page_range_start: doc.pageRangeStart ?? 1,
    page_range_end: doc.pageRangeEnd ?? doc.pageCount,
    asset_read_prefix_url: assetReadPrefixUrl,
    asset_upload_prefix_url: assetUploadPrefixUrl,
    output_version: nextVersion,
    source_sha256: doc.sourceSha256,
    filename: doc.filename,
    before_failed_checks: beforeFailed,
    callback_url: `${origin}/api/engine/callback`,
    callback_secret: process.env.ENGINE_SHARED_SECRET?.trim() || "",
  };

  try {
    await callPdfEngine<{ accepted: boolean }>(bindings, "/jobs/compile", payload, {
      documentId: doc.id,
      timeoutMs: 30_000,
    });

    return Response.json(
      {
        status: "compiling",
        outputVersion: nextVersion,
        documentId: doc.id,
      },
      { status: 202 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Compile dispatch failed";
    const revertStatus =
      previousStatus === "verified" || doc.firstVerifiedAt
        ? "verified"
        : previousStatus === "review" || previousStatus === "review_ready"
          ? previousStatus
          : "review";

    await bindings.db
      .prepare(
        `UPDATE "documents"
         SET "status" = ?, "errorCode" = 'COMPILE_DISPATCH_FAILED', "errorMessage" = ?, "updatedAt" = ?
         WHERE "id" = ? AND "status" = 'compiling'`
      )
      .bind(revertStatus, msg.slice(0, 400), new Date().toISOString(), doc.id)
      .run();

    return Response.json(
      { error: "Could not start compilation right now. Please try again." },
      { status: 502 }
    );
  }
}
