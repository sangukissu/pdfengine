import {
  AGENCY_SUBSCRIPTION,
  LEGACY_PACK_6000_CODE,
  PER_PAGE_CODE,
  getPack,
  getPackByDodoProductId,
  getSubscriptionPlan,
  isAgencySubscriptionProduct,
  isLegacyPack6000Product,
  isPageProduct,
  purchaseLabel,
} from "../../data/plans";
import type { D1Like } from "../cf/bindings";
import {
  grantCreditsIdempotent,
  recordPaymentRefundAudit,
  recordPendingGuestGrant,
  syncWalletSubscriptionState,
} from "./credits";

export interface DodoWebhookEvent {
  type?: string;
  data?: {
    payment_id?: string;
    subscription_id?: string;
    status?: string;
    metadata?: Record<string, string>;
    customer?: { customer_id?: string; email?: string };
    product_cart?: Array<{ product_id?: string; quantity?: number }>;
    product_id?: string;
  };
}

export interface DodoWebhookProcessResult {
  status: number;
  body: Record<string, unknown>;
  notifyEmail?: { email: string; planName: string; pages: number };
}

async function resolveTargetUserId(
  db: D1Like,
  metadataUserId: string | undefined,
  customerEmail: string,
  dodoCustomerId?: string | null,
  dodoSubscriptionId?: string | null
): Promise<string | null> {
  const explicit = metadataUserId?.trim() || null;
  if (explicit) return explicit;
  if (dodoSubscriptionId) {
    const subRow = await db
      .prepare(`SELECT "userId" FROM "user_wallet" WHERE "dodoSubscriptionId" = ?`)
      .bind(dodoSubscriptionId)
      .first<{ userId: string }>();
    if (subRow?.userId) return subRow.userId;
  }
  if (dodoCustomerId) {
    const cusRow = await db
      .prepare(`SELECT "userId" FROM "user_wallet" WHERE "dodoCustomerId" = ?`)
      .bind(dodoCustomerId)
      .first<{ userId: string }>();
    if (cusRow?.userId) return cusRow.userId;
  }
  if (!customerEmail) return null;
  const userRow = await db
    .prepare(`SELECT "id" FROM "user" WHERE lower("email") = ?`)
    .bind(customerEmail)
    .first<{ id: string }>();
  return userRow?.id ?? null;
}

/**
 * Resolves the pages and plan code from a Dodo `payment.succeeded` payload.
 * The cart Dodo actually charged for decides first; server-written metadata is the fallback.
 * Recognizes active packs, the Agency / Team monthly subscription, and retired legacy products
 * (`pages_6000`, `page`) so in-flight payments settle without loss.
 */
export function resolvePurchase(
  data: NonNullable<DodoWebhookEvent["data"]>
): { pages: number; planCode: string; isSubscription: boolean } | null {
  const cart = data.product_cart?.length
    ? data.product_cart
    : data.product_id
      ? [{ product_id: data.product_id, quantity: 1 }]
      : [];

  let pages = 0;
  let planCode: string | null = null;
  let isSubscription = Boolean(data.subscription_id);

  for (const line of cart) {
    const qty = Number.isInteger(line.quantity) && (line.quantity ?? 0) > 0 ? line.quantity! : 1;
    const pack = getPackByDodoProductId(line.product_id);
    if (pack) {
      pages += pack.pages * qty;
      planCode ??= pack.code;
    } else if (isAgencySubscriptionProduct(line.product_id)) {
      pages += AGENCY_SUBSCRIPTION.pagesPerMonth * qty;
      planCode ??= AGENCY_SUBSCRIPTION.code;
      isSubscription = true;
    } else if (isLegacyPack6000Product(line.product_id)) {
      pages += 6000 * qty;
      planCode ??= LEGACY_PACK_6000_CODE;
    } else if (isPageProduct(line.product_id)) {
      pages += qty;
      planCode ??= PER_PAGE_CODE;
    }
  }
  if (pages > 0 && planCode) return { pages, planCode, isSubscription };

  const metaSub = getSubscriptionPlan(data.metadata?.plan_code);
  if (metaSub) {
    return { pages: metaSub.pagesPerMonth, planCode: metaSub.code, isSubscription: true };
  }
  const metaPack = getPack(data.metadata?.plan_code);
  if (metaPack) return { pages: metaPack.pages, planCode: metaPack.code, isSubscription: false };
  if (data.metadata?.plan_code === LEGACY_PACK_6000_CODE) {
    return { pages: 6000, planCode: LEGACY_PACK_6000_CODE, isSubscription: false };
  }
  if (data.metadata?.plan_code === PER_PAGE_CODE) {
    const metaPages = Number(data.metadata.pages);
    if (Number.isInteger(metaPages) && metaPages > 0) {
      return { pages: metaPages, planCode: PER_PAGE_CODE, isSubscription: false };
    }
  }
  return null;
}

const SUBSCRIPTION_ACTIVE_EVENTS = new Set(["subscription.active", "subscription.renewed"]);
const SUBSCRIPTION_ENDED_EVENTS = new Set(["subscription.cancelled", "subscription.expired"]);
const SUBSCRIPTION_HOLD_EVENTS = new Set(["subscription.on_hold", "subscription.failed"]);

/**
 * Dodo webhook business logic:
 * - Credits are granted ONLY on `payment.succeeded`, strictly once per `payment_id`
 *   (Dodo emits `payment.succeeded` alongside `subscription.renewed`, so ignoring credit grants
 *   on `subscription.*` prevents double-crediting renewals).
 * - `subscription.active` / `subscription.renewed` / `subscription.cancelled` / `subscription.expired`
 *   / `subscription.on_hold` sync `user_wallet.planTier` and `dodoSubscriptionId` without touching
 *   rolled-over `pageCredits`.
 * - `payment.refunded` / `refund.succeeded` writes an audit row in `credit_ledger`.
 */
export async function processDodoWebhookEvent(
  db: D1Like,
  event: DodoWebhookEvent
): Promise<DodoWebhookProcessResult> {
  const eventType = (event.type || "").trim();
  const data = event.data;
  if (!data) return { status: 200, body: { ignored: true } };

  const customerEmail = data.customer?.email?.trim().toLowerCase() || "";
  const customerId = data.customer?.customer_id || null;
  const subscriptionId = data.subscription_id?.trim() || null;

  if (eventType === "payment.refunded" || eventType === "refund.succeeded") {
    const paymentId = data.payment_id?.trim();
    if (!paymentId) return { status: 400, body: { error: "Missing payment_id on refund event" } };
    const targetUserId = await resolveTargetUserId(
      db,
      data.metadata?.user_id,
      customerEmail,
      customerId,
      subscriptionId
    );
    let auditRecorded = false;
    if (targetUserId) {
      auditRecorded = await recordPaymentRefundAudit(db, {
        userId: targetUserId,
        dodoPaymentId: paymentId,
        note: `Dodo ${eventType} (${paymentId})`,
      });
    }
    console.warn("[dodo-webhook] Payment refunded:", { eventType, paymentId, targetUserId });
    return { status: 200, body: { ok: true, refundLogged: true, auditRecorded } };
  }

  if (
    SUBSCRIPTION_ACTIVE_EVENTS.has(eventType) ||
    SUBSCRIPTION_ENDED_EVENTS.has(eventType) ||
    SUBSCRIPTION_HOLD_EVENTS.has(eventType)
  ) {
    const targetUserId = await resolveTargetUserId(
      db,
      data.metadata?.user_id,
      customerEmail,
      customerId,
      subscriptionId
    );
    if (!targetUserId) {
      return { status: 200, body: { ok: true, subscriptionSynced: false, reason: "user_not_found" } };
    }
    const nextTier = SUBSCRIPTION_ACTIVE_EVENTS.has(eventType)
      ? AGENCY_SUBSCRIPTION.code
      : SUBSCRIPTION_HOLD_EVENTS.has(eventType)
        ? "past_due"
        : "free";
    await syncWalletSubscriptionState(db, {
      userId: targetUserId,
      planTier: nextTier,
      dodoCustomerId: customerId,
      dodoSubscriptionId: subscriptionId,
    });
    return {
      status: 200,
      body: { ok: true, subscriptionSynced: true, planTier: nextTier, granted: false },
    };
  }

  if (eventType !== "payment.succeeded") {
    return { status: 200, body: { ignored: true, type: eventType } };
  }

  const paymentId = data.payment_id?.trim();
  if (!paymentId) return { status: 400, body: { error: "Missing canonical payment_id" } };

  const purchase = resolvePurchase(data);
  if (!purchase) {
    console.warn("[dodo-webhook] Payment for an unknown product:", {
      productIds: (data.product_cart ?? []).map((l) => l.product_id),
      planCode: data.metadata?.plan_code,
    });
    return { status: 200, body: { ignored: true, reason: "unknown_product" } };
  }
  const label = purchaseLabel(purchase.planCode, purchase.pages);

  const targetUserId = await resolveTargetUserId(
    db,
    data.metadata?.user_id,
    customerEmail,
    customerId,
    subscriptionId
  );
  if (targetUserId) {
    const res = await grantCreditsIdempotent(db, {
      userId: targetUserId,
      pages: purchase.pages,
      planCode: purchase.planCode,
      dodoPaymentId: paymentId,
      dodoCustomerId: customerId,
      dodoSubscriptionId: purchase.isSubscription ? subscriptionId : null,
      planTier: purchase.isSubscription ? AGENCY_SUBSCRIPTION.code : null,
      reason: purchase.isSubscription ? "subscription_grant" : "purchase",
    });
    return {
      status: 200,
      body: { ok: true, granted: res.granted, newBalance: res.newBalance },
      notifyEmail:
        res.granted && customerEmail
          ? { email: customerEmail, planName: label, pages: purchase.pages }
          : undefined,
    };
  }

  // Bought before having an account: held for whoever signs in with that verified email.
  if (customerEmail) {
    const inserted = await recordPendingGuestGrant(db, {
      email: customerEmail,
      pages: purchase.pages,
      planCode: purchase.planCode,
      dodoPaymentId: paymentId,
      dodoCustomerId: customerId,
      dodoSubscriptionId: purchase.isSubscription ? subscriptionId : null,
    });
    return {
      status: 200,
      body: { ok: true, pendingGuestClaim: true, inserted },
      notifyEmail: inserted ? { email: customerEmail, planName: label, pages: purchase.pages } : undefined,
    };
  }

  return { status: 200, body: { ok: true, skipped: "no_user_or_email" } };
}
