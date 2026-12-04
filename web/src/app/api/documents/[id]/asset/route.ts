import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { authorizeDocumentAccess, readAnonTokenHash } from "@/lib/a11y/documents";
import { hasUnsafeR2Path } from "@/lib/a11y/r2-signed";

export const dynamic = "force-dynamic";

const ASSET_PATH_RE = /^(pages\/p\d{3}\.webp|figures\/[a-zA-Z0-9_-]+\.(png|webp|jpg))$/;

function contentTypeForAsset(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg")) return "image/jpeg";
  return "application/octet-stream";
}

/**
 * GET /api/documents/[id]/asset?path=pages/p001.webp | figures/fig_1.png
 * Streams private page thumbnails and figure crops from R2 with strict
 * ownership verification and path allowlisting.
 */
export async function GET(
  request: NextRequest,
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

  const assetPath = request.nextUrl.searchParams.get("path") ?? "";
  if (hasUnsafeR2Path(assetPath) || !ASSET_PATH_RE.test(assetPath)) {
    return Response.json({ error: "Invalid asset path" }, { status: 400 });
  }

  let obj = await bindings.bucket.get(`docs/${doc.id}/${assetPath}`);
  if (!obj && assetPath.startsWith("figures/")) {
    // Fallback for legacy V1 figure storage prefix
    const figName = assetPath.slice("figures/".length);
    obj = await bindings.bucket.get(`figures/${doc.id}/${figName}`);
  }

  if (!obj) {
    return Response.json({ error: "Asset not found" }, { status: 404 });
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      "content-type": obj.httpMetadata?.contentType || contentTypeForAsset(assetPath),
      "content-length": String(obj.size),
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
