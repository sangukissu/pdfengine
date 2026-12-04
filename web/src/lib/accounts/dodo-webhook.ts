import {
  PER_PAGE_CODE,
  getPack,
  getPackByDodoProductId,
  isPageProduct,
  purchaseLabel,
} from "../../data/plans";
import type { D1Like } from "../cf/bindings";
import { grantCreditsIdempotent, recordPaymentRefundAudit, recordPendingGuestGrant } from "./credits";

export interface DodoWebhookEvent {
  type?: string;
  data?: {
    payment_id?: string;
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
 * The pages a payment bought. The cart Dodo charged for decides: a pack line adds its pages, a
 * "1 page" line adds its quantity. The checkout's own metadata (written by our server) is the
 * fallback when the event carries no cart.
 */
export function resolvePurchase(
  data: NonNullable<DodoWebhookEvent["data"]>
): { pages: number; planCode: string } | null {
  const cart = data.product_cart?.length
    ? data.product_cart
    : data.product_id
      ? [{ product_id: data.product_id, quantity: 1 }]
      : [];

  let pages = 0;
  let planCode: string | null = null;
  for (const line of cart) {
    const qty = Number.isInteger(line.quantity) && (line.quantity ?? 0) > 0 ? line.quantity! : 1;
    const pack = getPackByDodoProductId(line.product_id);
    if (pack) {
      pages += pack.pages * qty;
      planCode ??= pack.code;
    } else if (isPageProduct(line.product_id)) {
      pages += qty;
      planCode ??= PER_PAGE_CODE;
    }
  }
  if (pages > 0 && planCode) return { pages, planCode };

  const metaPack = getPack(data.metadata?.plan_code);
  if (metaPack) return { pages: metaPack.pages, planCode: metaPack.code };
  if (data.metadata?.plan_code === PER_PAGE_CODE) {
    const metaPages = Number(data.metadata.pages);
    if (Number.isInteger(metaPages) && metaPages > 0) return { pages: metaPages, planCode: PER_PAGE_CODE };
  }
  return null;
}

/**
 * Dodo webhook business logic:
 * - Pages are granted ONLY on `payment.succeeded`, once per `payment_id`.
 * - `payment.refunded` / `refund.succeeded` writes an audit row in the ledger.
 * There are no subscriptions: every other event is ignored.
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

  if (eventType === "payment.refunded" || eventType === "refund.succeeded") {
    const paymentId = data.payment_id?.trim();
    if (!paymentId) return { status: 400, body: { error: "Missing payment_id on refund event" } };
    const targetUserId = await resolveTargetUserId(db, data.metadata?.user_id, customerEmail);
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

  const targetUserId = await resolveTargetUserId(db, data.metadata?.user_id, customerEmail);
  if (targetUserId) {
    const res = await grantCreditsIdempotent(db, {
      userId: targetUserId,
      pages: purchase.pages,
      planCode: purchase.planCode,
      dodoPaymentId: paymentId,
      dodoCustomerId: customerId,
    });
    return {
      status: 200,
      body: { ok: true, granted: res.granted, newBalance: res.newBalance },
      notifyEmail:
        res.granted && customerEmail ? { email: customerEmail, planName: label, pages: purchase.pages } : undefined,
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
    });
    return {
      status: 200,
      body: { ok: true, pendingGuestClaim: true, inserted },
      notifyEmail: inserted ? { email: customerEmail, planName: label, pages: purchase.pages } : undefined,
    };
  }

  return { status: 200, body: { ok: true, skipped: "no_user_or_email" } };
}
