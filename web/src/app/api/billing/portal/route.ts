import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { ensureWallet } from "@/lib/accounts/credits";
import {
  createDodoCustomerPortalSession,
  dodoConfigured,
  isDodoCheckoutUrl,
} from "@/lib/accounts/dodo";

export const dynamic = "force-dynamic";

/**
 * POST /api/billing/portal
 * Generates a short-lived Dodo Customer Portal magic link so signed-in buyers can
 * download itemized receipts, update payment methods, or cancel/pause Agency subscriptions.
 */
export async function POST() {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Sign in to manage billing." }, { status: 401 });
  }

  const bindings = await getBindings();
  if (!bindings) {
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }

  const wallet = await ensureWallet(bindings.db, session.user.id);
  if (!wallet.dodoCustomerId) {
    return Response.json(
      { error: "No billing portal profile found for this account yet." },
      { status: 404 }
    );
  }

  if (!dodoConfigured()) {
    return Response.json(
      { error: "Billing portal is not configured in this environment." },
      { status: 503 }
    );
  }

  try {
    const portal = await createDodoCustomerPortalSession(wallet.dodoCustomerId);
    if (!portal.link || !isDodoCheckoutUrl(portal.link)) {
      throw new Error("Dodo returned an invalid customer portal URL");
    }
    return Response.json({ portalUrl: portal.link });
  } catch (err) {
    console.error("[billing/portal] failed to open portal:", err instanceof Error ? err.message : err);
    return Response.json(
      { error: "Couldn't open the billing portal right now. Try again or email support@pdftoua.com." },
      { status: 502 }
    );
  }
}
