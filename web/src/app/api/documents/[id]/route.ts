import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import {
  authorizeDocumentAccess,
  deleteDocumentWithRefcount,
  serializeDocumentForClient,
} from "@/lib/a11y/documents";
import type { DocumentAST } from "@/lib/a11y/ast-schema";

export const dynamic = "force-dynamic";

const SKIP_AST_STATUSES = new Set(["uploading", "processing", "compiling", "failed"]);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const session = await getSession();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null
  );

  if (!doc) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  const includeAstParam = request.nextUrl.searchParams.get("includeAst");
  const skipAst =
    includeAstParam === "0" ||
    includeAstParam === "false" ||
    SKIP_AST_STATUSES.has(doc.status);

  let ast: DocumentAST | null = null;
  if (!skipAst && doc.astR2Key) {
    const obj = await bindings.bucket.get(doc.astR2Key);
    if (obj) {
      try {
        ast = JSON.parse(await obj.text()) as DocumentAST;
      } catch {}
    }
  }

  return Response.json({
    document: serializeDocumentForClient(doc),
    ast,
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  const session = await getSession();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null
  );

  if (!doc) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  try {
    await deleteDocumentWithRefcount(bindings.db, bindings.bucket, doc);
  } catch {
    return Response.json({ error: "We couldn’t finish deleting all files. Please try again." }, { status: 503 });
  }
  return Response.json({ deleted: true });
}
