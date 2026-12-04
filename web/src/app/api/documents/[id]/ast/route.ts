import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess, readAnonTokenHash } from "@/lib/a11y/documents";
import { DocumentASTSchema, validateSlimAst } from "@/lib/a11y/ast-schema";

export const dynamic = "force-dynamic";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in required" }, { status: 401 });

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id, anonHash);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const rawBody = await request.json().catch(() => null);
  const parsed = DocumentASTSchema.safeParse(rawBody?.ast ?? rawBody);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid document structure", issues: parsed.error.issues.slice(0, 8) },
      { status: 400 }
    );
  }

  const slim = validateSlimAst(parsed.data);
  if (!slim.ok) {
    return Response.json(
      { error: slim.error, code: slim.code },
      { status: 400 }
    );
  }

  const astKey = `docs/${doc.id}/ast.json`;
  await bindings.bucket.put(astKey, slim.serialized, {
    httpMetadata: { contentType: "application/json; charset=utf-8" },
  });

  await bindings.db
    .prepare(
      `UPDATE "documents" SET "astR2Key" = ?, "detectedLang" = ?, "updatedAt" = ? WHERE "id" = ?`
    )
    .bind(astKey, parsed.data.lang, new Date().toISOString(), doc.id)
    .run();

  return Response.json({ saved: true, byteLength: slim.byteLength, ast: parsed.data });
}
