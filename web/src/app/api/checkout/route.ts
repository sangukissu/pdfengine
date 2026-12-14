import crypto from "crypto";
import { NextRequest } from "next/server";
import { AGENCY_SUBSCRIPTION, getPack, getSubscriptionPlan } from "@/data/plans";
import { absoluteUrl } from "@/data/site";
import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { grantCreditsIdempotent } from "@/lib/accounts/credits";
import {
  createDodoCheckout,
  dodoConfigured,
  isDodoCheckoutUrl,
  type CheckoutItem,
} from "@/lib/accounts/dodo";

export const dynamic = "force-dynamic";

/**
 * POST /api/checkout
 * Body: `{ pack: "pages_60" | "pages_300" | "pages_1500" | "pages_5000" }`
 *    or `{ subscription: "agency_monthly" }` (signed in required).
 * `returnTo`: "fix" (back to the waiting file), "credits", or a `documentId`.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    pack?: string;
    subscription?: string;
    pages?: number;
    documentId?: string;
    returnTo?: string;
    checkoutId?: string;
  };

  const session = await getSession();
  let item: CheckoutItem;
  const pack = getPack(body.pack);
  const plan = getSubscriptionPlan(body.subscription);

  if (pack) {
    item = { kind: "pack", pack };
  } else if (plan) {
    item = { kind: "subscription", plan };
  } else if (body.pages !== undefined) {
    return Response.json(
      { error: "Per-document checkout has been replaced by 1 free 5-page document trial and non-expiring packs starting at $24 (60 pages)." },
      { status: 400 }
    );
  } else {
    return Response.json({ error: "Choose a page pack or the Agency / Team monthly plan." }, { status: 400 });
  }

  // Back to where the purchase started; cancelling lands there too, without the paid flag.
  const backPath =
    body.returnTo === "fix"
      ? "/fix"
      : body.documentId
        ? `/documents/${encodeURIComponent(body.documentId)}`
        : body.returnTo === "credits"
          ? "/credits"
          : "/dashboard";
  // An opaque browser correlation ID only. The wallet still determines whether a fix can start.
  const resume = body.returnTo === "fix" && typeof body.checkoutId === "string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.checkoutId)
    ? `&resume=${body.checkoutId}` : "";
  const returnPath = `${backPath}?paid=1${resume}`;

  // Subscriptions must bind cleanly to a signed-in account.
  if (!session && item.kind === "subscription") {
    return Response.json(
      { error: "Sign in to start the Agency / Team monthly plan.", signInUrl: `/sign-in?next=${encodeURIComponent(backPath)}` },
      { status: 401 }
    );
  }

  const pages = item.kind === "pack" ? item.pack.pages : item.plan.pagesPerMonth;
  const planCode = item.kind === "pack" ? item.pack.code : item.plan.code;

  // Local development without Dodo keys: grant the pages straight away.
  if (process.env.NODE_ENV === "development" && !dodoConfigured()) {
    if (!session) {
      return Response.json(
        { error: "Sign in to buy pages.", signInUrl: `/sign-in?next=${encodeURIComponent(backPath)}` },
        { status: 401 }
      );
    }
    const bindings = await getBindings();
    if (!bindings) return Response.json({ error: "DB unavailable" }, { status: 503 });
    const isSub = item.kind === "subscription";
    const granted = await grantCreditsIdempotent(bindings.db, {
      userId: session.user.id,
      pages,
      planCode,
      dodoPaymentId: `dev_local_${crypto.randomUUID()}`,
      dodoSubscriptionId: isSub ? `dev_sub_${crypto.randomUUID()}` : null,
      planTier: isSub ? AGENCY_SUBSCRIPTION.code : null,
      reason: isSub ? "subscription_grant" : "purchase",
    });
    return Response.json({ devGranted: true, newBalance: granted.newBalance, redirectUrl: returnPath });
  }

  if (!dodoConfigured()) {
    console.error("[checkout] Dodo is not configured: set DODO_PAYMENTS_API_KEY and the product IDs.");
    return Response.json({ error: "Buying pages isn't available right now. Try again later." }, { status: 503 });
  }

  try {
    const checkout = await createDodoCheckout({
      item,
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
