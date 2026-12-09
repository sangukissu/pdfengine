import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBindings } from "@/lib/cf/bindings";
import { getCachedWallet, requireSession } from "@/lib/accounts/session";
import { freeTrialAvailable } from "@/lib/a11y/free-trial";
import {
  authorizeDocumentAccess,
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
  const [doc, wallet, freeTrial] = await Promise.all([
    authorizeDocumentAccess(bindings.db, id, session.user.id),
    getCachedWallet(session.user.id),
    freeTrialAvailable(bindings.db, session.user.id),
  ]);
  if (!doc) notFound();

  let ast: DocumentAST | null = null;
  const skipAst =
    doc.status === "uploading" || doc.status === "processing" || doc.status === "compiling";
  if (!skipAst && doc.astR2Key) {
    try {
      const obj = await bindings.bucket.get(doc.astR2Key);
      if (obj) {
        ast = JSON.parse(await obj.text()) as DocumentAST;
      }
    } catch (err) {
      console.error(`[documents/${id}] failed to load AST from R2:`, err);
    }
  }

  return (
    <ReviewStudio
      initialDoc={serializeDocumentForClient(doc)}
      initialAst={ast}
      initialCredits={wallet?.pageCredits ?? 0}
      initialFreeTrial={freeTrial}
    />
  );
}
