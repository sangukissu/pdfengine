import crypto from "crypto";
import { NextRequest } from "next/server";
import { getPlan } from "@/data/plans";
import { absoluteUrl } from "@/data/site";
import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { grantCreditsIdempotent } from "@/lib/accounts/credits";
import { createDodoCheckout, dodoConfigured, isDodoCheckoutUrl } from "@/lib/accounts/dodo";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    planCode?: string;
    documentId?: string;
    returnTo?: string;
  };
  const plan = getPlan(body.planCode);
  if (!plan) {
    return Response.json({ error: "Unknown plan code." }, { status: 400 });
  }

  const session = await getSession();
  // Back to where the purchase started; cancelling lands there too, without the paid flag.
  const backPath = body.documentId
    ? `/documents/${encodeURIComponent(body.documentId)}`
    : body.returnTo === "credits"
      ? "/credits"
      : "/dashboard";
  const returnPath = `${backPath}?paid=1`;

  // Local dev convenience ONLY when Dodo API keys are not configured yet
  if (process.env.NODE_ENV === "development" && !dodoConfigured()) {
    if (!session) {
      return Response.json(
        { error: "Sign in to buy pages.", signInUrl: `/sign-in?next=${encodeURIComponent(returnPath)}` },
        { status: 401 }
      );
    }
    const bindings = await getBindings();
    if (!bindings) return Response.json({ error: "DB unavailable" }, { status: 503 });
    const granted = await grantCreditsIdempotent(bindings.db, {
      userId: session.user.id,
      pages: plan.pages,
      planCode: plan.code,
      dodoPaymentId: `dev_local_${crypto.randomUUID()}`,
      reason: plan.billing === "monthly" ? "subscription_grant" : "purchase",
    });
    return Response.json({
      devGranted: true,
      newBalance: granted.newBalance,
      redirectUrl: returnPath,
    });
  }

  if (!dodoConfigured()) {
    console.error("[checkout] Dodo is not configured: set DODO_PAYMENTS_API_KEY and the product IDs.");
    return Response.json({ error: "Buying pages isn't available right now. Try again later." }, { status: 503 });
  }

  try {
    const checkout = await createDodoCheckout({
      planCode: plan.code,
      email: session?.user.email,
      name: session?.user.name,
      userId: session?.user.id,
      documentId: body.documentId,
      returnUrl: absoluteUrl(returnPath),
      cancelUrl: absoluteUrl(session ? backPath : "/pricing"),
    });

    if (!checkout.checkout_url || !isDodoCheckoutUrl(checkout.checkout_url)) {
      throw new Error("Dodo returned an invalid checkout URL");
    }

    return Response.json({ checkoutUrl: checkout.checkout_url, sessionId: checkout.session_id });
  } catch (err) {
    console.error("[checkout] could not start checkout:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Checkout didn't open. Try again." }, { status: 502 });
  }
}
