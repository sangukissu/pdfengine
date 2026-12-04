import crypto from "crypto";
import { NextRequest } from "next/server";
import {
  MAX_PAGES_PER_PURCHASE,
  MIN_PAGES_PER_PURCHASE,
  PER_PAGE_CODE,
  getPack,
} from "@/data/plans";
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
 * Body: `{ pack: "pages_300" }` for a pack, or `{ pages: 12 }` for pages bought for one document
 * (6 to 1,000, signed in only). `returnTo`: "fix" (back to the waiting file), "credits", or a
 * `documentId` (back to that document); otherwise the dashboard.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    pack?: string;
    pages?: number;
    documentId?: string;
    returnTo?: string;
  };

  const session = await getSession();
  let item: CheckoutItem;
  const pack = getPack(body.pack);
  if (pack) {
    item = { kind: "pack", pack };
  } else if (body.pages !== undefined) {
    const pages = Number(body.pages);
    if (!Number.isInteger(pages) || pages < MIN_PAGES_PER_PURCHASE || pages > MAX_PAGES_PER_PURCHASE) {
      return Response.json(
        { error: `Buy between ${MIN_PAGES_PER_PURCHASE} and ${MAX_PAGES_PER_PURCHASE} pages.` },
        { status: 400 }
      );
    }
    item = { kind: "pages", pages };
  } else {
    return Response.json({ error: "Choose a pack or a number of pages." }, { status: 400 });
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
  const returnPath = `${backPath}?paid=1`;

  // Pages for one document go to the signed-in account that is fixing it.
  if (!session && item.kind === "pages") {
    return Response.json(
      { error: "Sign in to buy pages.", signInUrl: `/sign-in?next=${encodeURIComponent(backPath)}` },
      { status: 401 }
    );
  }

  const pages = item.kind === "pack" ? item.pack.pages : item.pages;
  const planCode = item.kind === "pack" ? item.pack.code : PER_PAGE_CODE;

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
    const granted = await grantCreditsIdempotent(bindings.db, {
      userId: session.user.id,
      pages,
      planCode,
      dodoPaymentId: `dev_local_${crypto.randomUUID()}`,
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
