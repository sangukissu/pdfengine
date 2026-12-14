import { getBindings } from "@/lib/cf/bindings";
import { getSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { freeTrialAvailable } from "@/lib/a11y/free-trial";
import { listUserDocuments, serializeDocumentSummaryForClient } from "@/lib/a11y/documents";

export const dynamic = "force-dynamic";

/** GET /api/documents: the wallet and the signed-in account's documents. Uploads go through `/init`. */
export async function GET() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }
  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Database unavailable" }, { status: 503 });
  }

  const [wallet, docs, canUseFreeTrial] = await Promise.all([
    ensureWallet(bindings.db, session.user.id),
    listUserDocuments(bindings.db, session.user.id, 50),
    freeTrialAvailable(bindings.db, session.user.id),
  ]);

  return Response.json({
    wallet,
    freeTrialAvailable: canUseFreeTrial,
    documents: docs.map(serializeDocumentSummaryForClient),
  });
}
