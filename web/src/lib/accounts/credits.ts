import crypto from "crypto";
import type { D1Like } from "../cf/bindings";

export interface UserWallet {
  userId: string;
  pageCredits: number;
  planTier: string;
  dodoCustomerId: string | null;
  dodoSubscriptionId: string | null;
  updatedAt: string;
}

export interface DebitPageCreditsOptions {
  astKey?: string;
  pageRangeStart?: number | null;
  pageRangeEnd?: number | null;
  ownerRestrictionAck?: boolean;
}

export interface DebitPageCreditsResult {
  success: boolean;
  remainingCredits: number;
  debited?: boolean;
  alreadyCharged?: boolean;
  conflict?: boolean;
  error?: string;
}

export async function ensureWallet(db: D1Like, userId: string): Promise<UserWallet> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO "user_wallet" ("userId", "pageCredits", "planTier", "updatedAt")
       VALUES (?, 0, 'free', ?)`
    )
    .bind(userId, now)
    .run();

  const row = await db
    .prepare(
      `SELECT "userId", "pageCredits", "planTier", "dodoCustomerId", "dodoSubscriptionId", "updatedAt"
       FROM "user_wallet" WHERE "userId" = ?`
    )
    .bind(userId)
    .first<UserWallet>();

  return (
    row ?? {
      userId,
      pageCredits: 0,
      planTier: "free",
      dodoCustomerId: null,
      dodoSubscriptionId: null,
      updatedAt: now,
    }
  );
}

/**
 * Atomic lock-first conditional debit on D1 (SQLite):
 * 1. Checks if the document was already genuinely debited (verified via net credit_ledger balance)
 *    for safe sequential idempotent replays.
 * 2. Atomically locks the `documents` row FIRST:
 *    `UPDATE documents SET status='processing', creditsCharged=?, creditsRefunded=0 ...
 *     WHERE id=? AND userId=? AND status IN ('audited','failed') AND (creditsCharged=0 OR creditsRefunded=1)`
 *    so two concurrent calls can NEVER both proceed to debit `user_wallet`!
 * 3. Only if `changes === 1`, atomically debits `user_wallet` (`WHERE pageCredits >= ?`).
 * 4. If `user_wallet` has insufficient credits, immediately reverts the `documents` row back to
 *    its previous state so the user can purchase credits and retry cleanly.
 */
export async function debitPageCredits(
  db: D1Like,
  userId: string,
  documentId: string,
  pages: number,
  options: DebitPageCreditsOptions = {}
): Promise<DebitPageCreditsResult> {
  if (!Number.isInteger(pages) || pages <= 0) {
    return { success: false, remainingCredits: 0, error: "Invalid page count" };
  }

  const wallet = await ensureWallet(db, userId);

  const doc = await db
    .prepare(
      `SELECT "userId", "status", "creditsCharged", "creditsRefunded", "astR2Key",
              "pageRangeStart", "pageRangeEnd", "ownerRestrictionAck"
       FROM "documents" WHERE "id" = ?`
    )
    .bind(documentId)
    .first<{
      userId: string | null;
      status: string;
      creditsCharged: number;
      creditsRefunded: number;
      astR2Key: string | null;
      pageRangeStart: number | null;
      pageRangeEnd: number | null;
      ownerRestrictionAck: number;
    }>();

  if (!doc || doc.userId !== userId) {
    return {
      success: false,
      remainingCredits: wallet.pageCredits,
      error: "Document not found",
    };
  }

  // Sequential idempotent pass ONLY when a real net debit already exists in credit_ledger
  if (doc.creditsCharged >= pages && doc.creditsRefunded === 0) {
    const ledgerNet = await db
      .prepare(
        `SELECT COALESCE(SUM("delta"), 0) AS net
         FROM "credit_ledger"
         WHERE "documentId" = ? AND "userId" = ? AND "reason" IN ('remediation_debit', 'remediation_refund')`
      )
      .bind(documentId, userId)
      .first<{ net: number }>();

    if (Number(ledgerNet?.net ?? 0) <= -pages) {
      return {
        success: true,
        debited: false,
        alreadyCharged: true,
        remainingCredits: wallet.pageCredits,
      };
    }
  }

  const now = new Date().toISOString();
  const nextAstKey = options.astKey ?? doc.astR2Key;
  const nextRangeStart =
    options.pageRangeStart !== undefined ? options.pageRangeStart : doc.pageRangeStart;
  const nextRangeEnd =
    options.pageRangeEnd !== undefined ? options.pageRangeEnd : doc.pageRangeEnd;
  const nextOwnerAck = options.ownerRestrictionAck ? 1 : doc.ownerRestrictionAck;

  // Step 1: Atomic lock-first conditional UPDATE on documents row BEFORE touching user_wallet
  const lockRes = await db
    .prepare(
      `UPDATE "documents"
       SET "status" = 'processing',
           "pagesProcessed" = 0,
           "creditsCharged" = ?,
           "creditsRefunded" = 0,
           "astR2Key" = ?,
           "pageRangeStart" = ?,
           "pageRangeEnd" = ?,
           "ownerRestrictionAck" = ?,
           "errorCode" = NULL,
           "errorMessage" = NULL,
           "updatedAt" = ?
       WHERE "id" = ?
         AND "userId" = ?
         AND "status" IN ('audited', 'failed')
         AND ("creditsCharged" = 0 OR "creditsRefunded" = 1)`
    )
    .bind(
      pages,
      nextAstKey,
      nextRangeStart,
      nextRangeEnd,
      nextOwnerAck,
      now,
      documentId,
      userId
    )
    .run();

  if (!lockRes.meta.changes || lockRes.meta.changes === 0) {
    const freshWallet = await ensureWallet(db, userId);
    return {
      success: false,
      debited: false,
      conflict: true,
      remainingCredits: freshWallet.pageCredits,
      error: "Remediation is already in progress or this document is not eligible for debit.",
    };
  }

  // Step 2: Atomic conditional wallet debit (only executed by the single lock winner)
  const debitRes = await db
    .prepare(
      `UPDATE "user_wallet"
       SET "pageCredits" = "pageCredits" - ?, "updatedAt" = ?
       WHERE "userId" = ? AND "pageCredits" >= ?`
    )
    .bind(pages, now, userId, pages)
    .run();

  if (!debitRes.meta.changes || debitRes.meta.changes === 0) {
    // Insufficient credits -> revert the document row lock cleanly
    await db
      .prepare(
        `UPDATE "documents"
         SET "status" = ?,
             "creditsCharged" = ?,
             "creditsRefunded" = ?,
             "astR2Key" = ?,
             "pageRangeStart" = ?,
             "pageRangeEnd" = ?,
             "ownerRestrictionAck" = ?,
             "updatedAt" = ?
         WHERE "id" = ? AND "status" = 'processing' AND "creditsCharged" = ? AND "creditsRefunded" = 0`
      )
      .bind(
        doc.status,
        doc.creditsCharged,
        doc.creditsRefunded,
        doc.astR2Key,
        doc.pageRangeStart,
        doc.pageRangeEnd,
        doc.ownerRestrictionAck,
        new Date().toISOString(),
        documentId,
        pages
      )
      .run();

    const fresh = await ensureWallet(db, userId);
    return {
      success: false,
      debited: false,
      remainingCredits: fresh.pageCredits,
      error: `Need ${pages} page credits, but you have ${fresh.pageCredits}.`,
    };
  }

  // Step 3: Append immutable ledger debit record
  const ledgerId = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO "credit_ledger" ("id", "userId", "delta", "reason", "documentId", "note", "createdAt")
       VALUES (?, ?, ?, 'remediation_debit', ?, ?, ?)`
    )
    .bind(ledgerId, userId, -pages, documentId, `Remediate ${pages} pages`, now)
    .run();

  const updated = await ensureWallet(db, userId);
  return { success: true, debited: true, remainingCredits: updated.pageCredits };
}

/**
 * Atomic idempotent refund (Zero-Error Guarantee Contract):
 * Uses conditional UPDATE (`WHERE creditsCharged > 0 AND creditsRefunded = 0 AND firstVerifiedAt IS NULL`)
 * so retries / crons can NEVER double-refund AND post-verification re-compile failures can NEVER
 * be exploited to refund credits after verified outputs were already delivered.
 */
export async function refundPageCredits(
  db: D1Like,
  documentId: string,
  reason = "Automatic refund: zero-error veraPDF gate did not pass"
): Promise<{ refunded: boolean; pagesRestored: number }> {
  const doc = await db
    .prepare(
      `SELECT "userId", "creditsCharged", "creditsRefunded", "firstVerifiedAt"
       FROM "documents" WHERE "id" = ?`
    )
    .bind(documentId)
    .first<{
      userId: string | null;
      creditsCharged: number;
      creditsRefunded: number;
      firstVerifiedAt: string | null;
    }>();

  if (
    !doc ||
    !doc.userId ||
    doc.creditsCharged <= 0 ||
    doc.creditsRefunded !== 0 ||
    doc.firstVerifiedAt !== null
  ) {
    return { refunded: false, pagesRestored: 0 };
  }

  const now = new Date().toISOString();
  const markRes = await db
    .prepare(
      `UPDATE "documents"
       SET "creditsRefunded" = 1, "updatedAt" = ?
       WHERE "id" = ? AND "creditsCharged" > 0 AND "creditsRefunded" = 0 AND "firstVerifiedAt" IS NULL`
    )
    .bind(now, documentId)
    .run();

  if (!markRes.meta.changes || markRes.meta.changes === 0) {
    return { refunded: false, pagesRestored: 0 };
  }

  await ensureWallet(db, doc.userId);
  const ledgerId = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `UPDATE "user_wallet"
         SET "pageCredits" = "pageCredits" + ?, "updatedAt" = ?
         WHERE "userId" = ?`
      )
      .bind(doc.creditsCharged, now, doc.userId),
    db
      .prepare(
        `INSERT INTO "credit_ledger" ("id", "userId", "delta", "reason", "documentId", "note", "createdAt")
         VALUES (?, ?, ?, 'remediation_refund', ?, ?, ?)`
      )
      .bind(ledgerId, doc.userId, doc.creditsCharged, documentId, reason, now),
  ]);

  return { refunded: true, pagesRestored: doc.creditsCharged };
}

/**
 * Idempotent credit grant for Dodo `payment.succeeded` webhooks (deduplicated via UNIQUE dodoPaymentId).
 */
export async function grantCreditsIdempotent(
  db: D1Like,
  input: {
    userId: string;
    pages: number;
    planCode: string;
    dodoPaymentId: string;
    reason?: "purchase" | "subscription_grant";
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
  }
): Promise<{ granted: boolean; newBalance: number }> {
  await ensureWallet(db, input.userId);
  const now = new Date().toISOString();
  const ledgerId = crypto.randomUUID();

  const insertRes = await db
    .prepare(
      `INSERT OR IGNORE INTO "credit_ledger"
       ("id", "userId", "delta", "reason", "planCode", "dodoPaymentId", "note", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      ledgerId,
      input.userId,
      input.pages,
      input.reason ?? "purchase",
      input.planCode,
      input.dodoPaymentId,
      `Dodo ${input.planCode} (+${input.pages} pages)`,
      now
    )
    .run();

  if (!insertRes.meta.changes || insertRes.meta.changes === 0) {
    const existing = await ensureWallet(db, input.userId);
    return { granted: false, newBalance: existing.pageCredits };
  }

  await db
    .prepare(
      `UPDATE "user_wallet"
       SET "pageCredits" = "pageCredits" + ?,
           "planTier" = ?,
           "dodoCustomerId" = COALESCE(?, "dodoCustomerId"),
           "dodoSubscriptionId" = COALESCE(?, "dodoSubscriptionId"),
           "updatedAt" = ?
       WHERE "userId" = ?`
    )
    .bind(
      input.pages,
      input.planCode,
      input.dodoCustomerId ?? null,
      input.dodoSubscriptionId ?? null,
      now,
      input.userId
    )
    .run();

  const updated = await ensureWallet(db, input.userId);
  return { granted: true, newBalance: updated.pageCredits };
}

/**
 * Syncs subscription metadata (`planTier`, `dodoCustomerId`, `dodoSubscriptionId`) ONLY —
 * grants ZERO page credits so `subscription.active` + `payment.succeeded` can never double-grant!
 */
export async function syncWalletSubscriptionOnly(
  db: D1Like,
  input: {
    userId: string;
    planCode: string;
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
  }
): Promise<void> {
  await ensureWallet(db, input.userId);
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE "user_wallet"
       SET "planTier" = ?,
           "dodoCustomerId" = COALESCE(?, "dodoCustomerId"),
           "dodoSubscriptionId" = COALESCE(?, "dodoSubscriptionId"),
           "updatedAt" = ?
       WHERE "userId" = ?`
    )
    .bind(
      input.planCode,
      input.dodoCustomerId ?? null,
      input.dodoSubscriptionId ?? null,
      now,
      input.userId
    )
    .run();
}

/**
 * Marks a cancelled Dodo subscription back to `free` tier while keeping unused rollover pageCredits.
 */
export async function cancelWalletSubscription(
  db: D1Like,
  input: {
    userId?: string | null;
    dodoSubscriptionId?: string | null;
    dodoCustomerId?: string | null;
  }
): Promise<boolean> {
  const now = new Date().toISOString();
  if (input.userId) {
    const res = await db
      .prepare(
        `UPDATE "user_wallet"
         SET "planTier" = 'free', "dodoSubscriptionId" = NULL, "updatedAt" = ?
         WHERE "userId" = ?`
      )
      .bind(now, input.userId)
      .run();
    return Boolean(res.meta.changes && res.meta.changes > 0);
  }
  if (input.dodoSubscriptionId) {
    const res = await db
      .prepare(
        `UPDATE "user_wallet"
         SET "planTier" = 'free', "dodoSubscriptionId" = NULL, "updatedAt" = ?
         WHERE "dodoSubscriptionId" = ?`
      )
      .bind(now, input.dodoSubscriptionId)
      .run();
    return Boolean(res.meta.changes && res.meta.changes > 0);
  }
  if (input.dodoCustomerId) {
    const res = await db
      .prepare(
        `UPDATE "user_wallet"
         SET "planTier" = 'free', "dodoSubscriptionId" = NULL, "updatedAt" = ?
         WHERE "dodoCustomerId" = ?`
      )
      .bind(now, input.dodoCustomerId)
      .run();
    return Boolean(res.meta.changes && res.meta.changes > 0);
  }
  return false;
}

/**
 * Records an immutable audit trail entry when Dodo emits `payment.refunded`.
 */
export async function recordPaymentRefundAudit(
  db: D1Like,
  input: {
    userId: string;
    dodoPaymentId: string;
    note?: string;
  }
): Promise<boolean> {
  await ensureWallet(db, input.userId);
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO "credit_ledger"
       ("id", "userId", "delta", "reason", "dodoPaymentId", "note", "createdAt")
       VALUES (?, ?, 0, 'payment_refunded', ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      input.userId,
      `refund:${input.dodoPaymentId}`,
      input.note || `Dodo payment refunded (${input.dodoPaymentId})`,
      now
    )
    .run();
  return Boolean(res.meta.changes && res.meta.changes > 0);
}

/**
 * Records a guest checkout payment until the buyer signs in with that verified email.
 */
export async function recordPendingGuestGrant(
  db: D1Like,
  input: {
    email: string;
    pages: number;
    planCode: string;
    dodoPaymentId: string;
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
  }
): Promise<boolean> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT OR IGNORE INTO "pending_credit_grants"
       ("id", "email", "pages", "planCode", "dodoPaymentId", "dodoCustomerId", "dodoSubscriptionId", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      input.email.trim().toLowerCase(),
      input.pages,
      input.planCode,
      input.dodoPaymentId,
      input.dodoCustomerId ?? null,
      input.dodoSubscriptionId ?? null,
      now
    )
    .run();
  return Boolean(res.meta.changes && res.meta.changes > 0);
}

/**
 * Called automatically when a user signs in with a verified email (Better Auth hook).
 */
export async function claimPendingGrantsByEmail(
  db: D1Like,
  userId: string,
  email: string
): Promise<number> {
  const cleanEmail = email.trim().toLowerCase();
  const { results } = await db
    .prepare(
      `SELECT "id", "pages", "planCode", "dodoPaymentId", "dodoCustomerId", "dodoSubscriptionId"
       FROM "pending_credit_grants"
       WHERE lower("email") = ? AND "claimedByUserId" IS NULL`
    )
    .bind(cleanEmail)
    .all<{
      id: string;
      pages: number;
      planCode: string;
      dodoPaymentId: string;
      dodoCustomerId: string | null;
      dodoSubscriptionId: string | null;
    }>();

  let totalClaimed = 0;
  for (const row of results) {
    const claimRes = await db
      .prepare(
        `UPDATE "pending_credit_grants"
         SET "claimedByUserId" = ?
         WHERE "id" = ? AND "claimedByUserId" IS NULL`
      )
      .bind(userId, row.id)
      .run();
    if (!claimRes.meta.changes) continue;

    const granted = await grantCreditsIdempotent(db, {
      userId,
      pages: row.pages,
      planCode: row.planCode,
      dodoPaymentId: row.dodoPaymentId,
      dodoCustomerId: row.dodoCustomerId,
      dodoSubscriptionId: row.dodoSubscriptionId,
    });
    if (granted.granted) totalClaimed += row.pages;
  }
  return totalClaimed;
}
