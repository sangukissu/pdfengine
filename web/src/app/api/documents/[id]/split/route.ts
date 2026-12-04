import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess, readAnonTokenHash } from "@/lib/a11y/documents";
import { splitDocumentIntoParts } from "@/lib/a11y/split-document";

export const dynamic = "force-dynamic";

/**
 * POST /api/documents/[id]/split
 * Splits a 51–150 page audited PDF into 50-page child document rows sharing
 * the parent's `r2SourceKey` (zero re-upload; refcount-protected on delete).
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }

  const session = await getSession();
  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(
    bindings.db,
    id,
    session?.user.id ?? null,
    anonHash
  );
  if (!doc) {
    return Response.json({ error: "Document not found" }, { status: 404 });
  }

  const result = await splitDocumentIntoParts(bindings.db, doc);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json(
    { parentId: result.parentId, parts: result.parts },
    { status: 201 }
  );
}
