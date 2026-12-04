import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import {
  authorizeDocumentAccess,
  readAnonTokenHash,
  serializeDocumentForClient,
} from "@/lib/a11y/documents";
import type { DocumentAST } from "@/lib/a11y/ast-schema";
import { ReviewStudio } from "@/components/review-studio";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Document" };

export default async function DocumentStudioPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const session = await requireSession(`/documents/${id}`);

  const bindings = await getBindings();
  if (!bindings) notFound();

  const anonHash = await readAnonTokenHash();
  const doc = await authorizeDocumentAccess(bindings.db, id, session.user.id, anonHash);
  if (!doc) notFound();

  const wallet = await ensureWallet(bindings.db, session.user.id);

  let ast: DocumentAST | null = null;
  const skipAst =
    doc.status === "uploading" || doc.status === "processing" || doc.status === "compiling";
  if (!skipAst && doc.astR2Key) {
    const obj = await bindings.bucket.get(doc.astR2Key);
    if (obj) {
      try {
        ast = JSON.parse(await obj.text()) as DocumentAST;
      } catch {}
    }
  }

  return (
    <ReviewStudio
      initialDoc={serializeDocumentForClient(doc)}
      initialAst={ast}
      initialCredits={wallet.pageCredits}
    />
  );
}
