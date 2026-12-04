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
  };
  const plan = getPlan(body.planCode);
  if (!plan) {
    return Response.json({ error: "Unknown plan code." }, { status: 400 });
  }

  const session = await getSession();
  const returnPath = body.documentId
    ? `/documents/${encodeURIComponent(body.documentId)}?paid=1`
    : `/dashboard?paid=1`;

  // Local dev convenience ONLY when Dodo API keys are not configured yet
  if (process.env.NODE_ENV === "development" && !dodoConfigured()) {
    if (!session) {
      return Response.json(
        { error: "Sign in first to test local credit packs.", signInUrl: `/sign-in?next=${encodeURIComponent(returnPath)}` },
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
    return Response.json(
      { error: "Payments are not configured yet (set DODO_PAYMENTS_API_KEY and product IDs)." },
      { status: 503 }
    );
  }

  try {
    const checkout = await createDodoCheckout({
      planCode: plan.code,
      email: session?.user.email,
      name: session?.user.name,
      userId: session?.user.id,
      documentId: body.documentId,
      returnUrl: absoluteUrl(returnPath),
      cancelUrl: absoluteUrl("/pricing"),
    });

    if (!checkout.checkout_url || !isDodoCheckoutUrl(checkout.checkout_url)) {
      throw new Error("Dodo returned an invalid checkout URL");
    }

    return Response.json({ checkoutUrl: checkout.checkout_url, sessionId: checkout.session_id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not start checkout";
    return Response.json({ error: msg }, { status: 502 });
  }
}
