import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess, readAnonTokenHash } from "@/lib/a11y/documents";
import {
  buildDownloadHeaders,
  resolveDownloadFormat,
} from "@/lib/a11y/download-headers";

export const dynamic = "force-dynamic";

export async function GET(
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

  if (doc.status !== "verified" || doc.creditsCharged <= 0 || doc.creditsRefunded === 1) {
    return Response.json(
      { error: "Complete paid remediation and 0-error verification before downloading." },
      { status: 402 }
    );
  }

  const spec = resolveDownloadFormat(doc, request.nextUrl.searchParams.get("format"));
  if (!spec || !spec.r2Key) {
    return Response.json({ error: "Requested output format not available." }, { status: 404 });
  }

  const obj = await bindings.bucket.get(spec.r2Key);
  if (!obj) {
    return Response.json({ error: "File missing in storage." }, { status: 404 });
  }

  const inline = request.nextUrl.searchParams.get("inline") === "1";
  const headers = buildDownloadHeaders(spec, inline, obj.size);

  return new Response(obj.body, {
    status: 200,
    headers,
  });
}
