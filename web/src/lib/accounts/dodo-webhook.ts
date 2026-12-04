import { getPlan, getPlanByDodoProductId } from "../../data/plans";
import type { D1Like } from "../cf/bindings";
import {
  cancelWalletSubscription,
  grantCreditsIdempotent,
  recordPaymentRefundAudit,
  recordPendingGuestGrant,
  syncWalletSubscriptionOnly,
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
  customerEmail: string
): Promise<string | null> {
  const explicit = metadataUserId?.trim() || null;
  if (explicit) return explicit;
  if (!customerEmail) return null;
  const userRow = await db
    .prepare(`SELECT "id" FROM "user" WHERE lower("email") = ?`)
    .bind(customerEmail)
    .first<{ id: string }>();
  return userRow?.id ?? null;
}

/**
 * Pure Dodo webhook business logic:
 * - Grants credits ONLY on `payment.succeeded` (deduplicated strictly by canonical `payment_id`).
 * - `subscription.active` / `subscription.renewed` updates `planTier`/`dodoSubscriptionId` ONLY (0 page grant).
 * - `subscription.cancelled` / `subscription.canceled` resets `planTier='free'` & clears `dodoSubscriptionId`.
 * - `payment.refunded` / `refund.succeeded` writes an immutable `payment_refunded` ledger audit record.
 */
export async function processDodoWebhookEvent(
  db: D1Like,
  event: DodoWebhookEvent
): Promise<DodoWebhookProcessResult> {
  const eventType = (event.type || "").trim();
  const data = event.data;
  if (!data) {
    return { status: 200, body: { ignored: true } };
  }

  const customerEmail = data.customer?.email?.trim().toLowerCase() || "";
  const customerId = data.customer?.customer_id || null;
  const subscriptionId = data.subscription_id || null;
  const targetUserId = await resolveTargetUserId(db, data.metadata?.user_id, customerEmail);

  // 1. Subscription cancellation
  if (eventType === "subscription.cancelled" || eventType === "subscription.canceled") {
    const updated = await cancelWalletSubscription(db, {
      userId: targetUserId,
      dodoSubscriptionId: subscriptionId,
      dodoCustomerId: customerId,
    });
    return { status: 200, body: { ok: true, subscriptionCancelled: true, updated } };
  }

  // 2. Payment refund audit logging
  if (eventType === "payment.refunded" || eventType === "refund.succeeded") {
    const paymentId = data.payment_id?.trim();
    if (!paymentId) {
      return { status: 400, body: { error: "Missing payment_id on refund event" } };
    }
    let auditRecorded = false;
    if (targetUserId) {
      auditRecorded = await recordPaymentRefundAudit(db, {
        userId: targetUserId,
        dodoPaymentId: paymentId,
        note: `Dodo ${eventType} (${paymentId})`,
      });
    }
    console.warn("[dodo-webhook] Payment refunded:", {
      eventType,
      paymentId,
      targetUserId,
      customerEmail,
    });
    return { status: 200, body: { ok: true, refundLogged: true, auditRecorded } };
  }

  // Resolve plan for payment / subscription activation events
  const metaPlan = getPlan(data.metadata?.plan_code);
  const productId = data.product_id || data.product_cart?.[0]?.product_id || null;
  const plan = metaPlan || getPlanByDodoProductId(productId);

  // 3. Subscription activation / status sync ONLY (0 page credits granted -> prevents 2x double-grant!)
  if (eventType === "subscription.active" || eventType === "subscription.renewed") {
    if (!plan) {
      return { status: 200, body: { ignored: true, reason: "unknown_plan" } };
    }
    if (targetUserId) {
      await syncWalletSubscriptionOnly(db, {
        userId: targetUserId,
        planCode: plan.code,
        dodoCustomerId: customerId,
        dodoSubscriptionId: subscriptionId,
      });
    }
    return {
      status: 200,
      body: { ok: true, granted: false, subscriptionSynced: Boolean(targetUserId) },
    };
  }

  // 4. Canonical credit grant ONLY on `payment.succeeded`
  if (eventType !== "payment.succeeded") {
    return { status: 200, body: { ignored: true, type: eventType } };
  }

  const paymentId = data.payment_id?.trim();
  if (!paymentId) {
    return { status: 400, body: { error: "Missing canonical payment_id" } };
  }

  if (!plan) {
    console.warn("[dodo-webhook] Unmapped product/plan:", {
      eventType,
      productId,
      meta: data.metadata,
    });
    return { status: 200, body: { ignored: true, reason: "unknown_plan" } };
  }

  if (targetUserId) {
    const res = await grantCreditsIdempotent(db, {
      userId: targetUserId,
      pages: plan.pages,
      planCode: plan.code,
      dodoPaymentId: paymentId,
      reason: plan.billing === "monthly" ? "subscription_grant" : "purchase",
      dodoCustomerId: customerId,
      dodoSubscriptionId: subscriptionId,
    });
    return {
      status: 200,
      body: { ok: true, granted: res.granted, newBalance: res.newBalance },
      notifyEmail:
        res.granted && customerEmail
          ? { email: customerEmail, planName: plan.name, pages: plan.pages }
          : undefined,
    };
  }

  // Guest checkout before account creation -> store pending grant claimed on verified email sign-in
  if (customerEmail) {
    const inserted = await recordPendingGuestGrant(db, {
      email: customerEmail,
      pages: plan.pages,
      planCode: plan.code,
      dodoPaymentId: paymentId,
      dodoCustomerId: customerId,
      dodoSubscriptionId: subscriptionId,
    });
    return {
      status: 200,
      body: { ok: true, pendingGuestClaim: true, inserted },
      notifyEmail: inserted
        ? { email: customerEmail, planName: plan.name, pages: plan.pages }
        : undefined,
    };
  }

  return { status: 200, body: { ok: true, skipped: "no_user_or_email" } };
}
