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
  /** Statuses the document may be in. Default: audited or failed (a re-run). */
  fromStatuses?: string[];
  /** Status while the job runs. Default: processing. A fresh upload is charged first, then checked. */
  toStatus?: "processing" | "auditing";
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
  // Read-first: avoids running concurrent D1 INSERT OR IGNORE writes on every page navigation.
  const existing = await db
    .prepare(
      `SELECT "userId", "pageCredits", "planTier", "dodoCustomerId", "dodoSubscriptionId", "updatedAt"
       FROM "user_wallet" WHERE "userId" = ?`
    )
    .bind(userId)
    .first<UserWallet>();
  if (existing) return existing;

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

  const fromStatuses = options.fromStatuses?.length ? options.fromStatuses : ["audited", "failed"];
  const toStatus = options.toStatus ?? "processing";
  const statusSlots = fromStatuses.map(() => "?").join(", ");

  // Step 1: Atomic lock-first conditional UPDATE on documents row BEFORE touching user_wallet
  const lockRes = await db
    .prepare(
      `UPDATE "documents"
       SET "status" = ?,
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
         AND "status" IN (${statusSlots})
         AND ("creditsCharged" = 0 OR "creditsRefunded" = 1)`
    )
    .bind(
      toStatus,
      pages,
      nextAstKey,
      nextRangeStart,
      nextRangeEnd,
      nextOwnerAck,
      now,
      documentId,
      userId,
      ...fromStatuses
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
         WHERE "id" = ? AND "status" = ? AND "creditsCharged" = ? AND "creditsRefunded" = 0`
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
        toStatus,
        pages
      )
      .run();

    const fresh = await ensureWallet(db, userId);
    return {
      success: false,
      debited: false,
      remainingCredits: fresh.pageCredits,
      error: `Need ${pages} pages, but you have ${fresh.pageCredits}.`,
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
 * Changes what a running job is charged, once its pages have been counted on the server.
 * Fewer pages than charged: the difference goes back. More: the difference is taken from the
 * wallet, or nothing changes and `success` is false when the wallet can't cover it.
 * Only a job that is charged, not refunded and not yet verified can change.
 */
export async function adjustDocumentCharge(
  db: D1Like,
  documentId: string,
  newPages: number,
  note: string
): Promise<{ success: boolean; delta: number; remainingCredits: number }> {
  const doc = await db
    .prepare(
      `SELECT "userId", "creditsCharged", "creditsRefunded", "firstVerifiedAt" FROM "documents" WHERE "id" = ?`
    )
    .bind(documentId)
    .first<{ userId: string | null; creditsCharged: number; creditsRefunded: number; firstVerifiedAt: string | null }>();
  if (!doc?.userId || !Number.isInteger(newPages) || newPages <= 0) {
    return { success: false, delta: 0, remainingCredits: 0 };
  }
  const userId = doc.userId;
  const charged = doc.creditsCharged;
  const delta = newPages - charged;
  if (delta === 0 || doc.creditsRefunded !== 0 || charged <= 0 || doc.firstVerifiedAt !== null) {
    const wallet = await ensureWallet(db, userId);
    return { success: delta === 0, delta: 0, remainingCredits: wallet.pageCredits };
  }

  const now = new Date().toISOString();
  // Move the document's charge first, conditional on nothing else having moved it.
  const moved = await db
    .prepare(
      `UPDATE "documents" SET "creditsCharged" = ?, "updatedAt" = ?
       WHERE "id" = ? AND "creditsCharged" = ? AND "creditsRefunded" = 0 AND "firstVerifiedAt" IS NULL`
    )
    .bind(newPages, now, documentId, charged)
    .run();
  if (!moved.meta.changes) {
    const wallet = await ensureWallet(db, userId);
    return { success: false, delta: 0, remainingCredits: wallet.pageCredits };
  }

  if (delta > 0) {
    const debit = await db
      .prepare(
        `UPDATE "user_wallet" SET "pageCredits" = "pageCredits" - ?, "updatedAt" = ?
         WHERE "userId" = ? AND "pageCredits" >= ?`
      )
      .bind(delta, now, userId, delta)
      .run();
    if (!debit.meta.changes) {
      await db
        .prepare(`UPDATE "documents" SET "creditsCharged" = ? WHERE "id" = ? AND "creditsCharged" = ?`)
        .bind(charged, documentId, newPages)
        .run();
      const wallet = await ensureWallet(db, userId);
      return { success: false, delta: 0, remainingCredits: wallet.pageCredits };
    }
  } else {
    await db
      .prepare(`UPDATE "user_wallet" SET "pageCredits" = "pageCredits" + ?, "updatedAt" = ? WHERE "userId" = ?`)
      .bind(-delta, now, userId)
      .run();
  }
  await db
    .prepare(
      `INSERT INTO "credit_ledger" ("id", "userId", "delta", "reason", "documentId", "note", "createdAt")
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      userId,
      -delta,
      delta > 0 ? "remediation_debit" : "remediation_refund",
      documentId,
      note,
      now
    )
    .run();

  const wallet = await ensureWallet(db, userId);
  return { success: true, delta, remainingCredits: wallet.pageCredits };
}

/**
 * The refund ledger entry authorizes the credit and the document update in the same
 * transaction. A retry that loses the eligibility check has no ledger ID to spend.
 */
export async function refundPageCredits(
  db: D1Like,
  documentId: string,
  reason = "Automatic refund: document did not pass PDF/UA-1 verification",
  onlyIfStillFailed = false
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
  await ensureWallet(db, doc.userId);
  const ledgerId = crypto.randomUUID();
  const [insert] = await db.batch([
    db.prepare(
      `INSERT INTO "credit_ledger" ("id", "userId", "delta", "reason", "documentId", "note", "createdAt")
       SELECT ?, "userId", "creditsCharged", 'remediation_refund', "id", ?, ?
       FROM "documents"
       WHERE "id" = ? AND "userId" = ? AND "creditsCharged" = ?
         AND "creditsRefunded" = 0 AND "firstVerifiedAt" IS NULL
         AND (? = 0 OR "status" = 'failed')`
    ).bind(ledgerId, reason, now, documentId, doc.userId, doc.creditsCharged, Number(onlyIfStillFailed)),
    db
      .prepare(
        `UPDATE "user_wallet"
         SET "pageCredits" = "pageCredits" + ?, "updatedAt" = ?
         WHERE "userId" = ? AND EXISTS (SELECT 1 FROM "credit_ledger" WHERE "id" = ?)`
      )
      .bind(doc.creditsCharged, now, doc.userId, ledgerId),
    db
      .prepare(
        `UPDATE "documents" SET "creditsRefunded" = 1, "updatedAt" = ?
         WHERE "id" = ? AND EXISTS (SELECT 1 FROM "credit_ledger" WHERE "id" = ?)`
      )
      .bind(now, documentId, ledgerId),
  ]);

  const refunded = (insert as { meta: { changes?: number } }).meta.changes === 1;
  return { refunded, pagesRestored: refunded ? doc.creditsCharged : 0 };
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
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
    planTier?: string | null;
    reason?: "purchase" | "subscription_grant";
  }
): Promise<{ granted: boolean; newBalance: number }> {
  await ensureWallet(db, input.userId);
  const now = new Date().toISOString();
  const ledgerId = crypto.randomUUID();
  const reason = input.reason ?? "purchase";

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
      reason,
      input.planCode,
      input.dodoPaymentId,
      reason === "subscription_grant"
        ? `Monthly allowance: ${input.pages} pages (${input.planCode})`
        : `Bought ${input.pages} pages (${input.planCode})`,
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
           "planTier" = COALESCE(?, "planTier"),
           "dodoCustomerId" = COALESCE(?, "dodoCustomerId"),
           "dodoSubscriptionId" = COALESCE(?, "dodoSubscriptionId"),
           "updatedAt" = ?
       WHERE "userId" = ?`
    )
    .bind(
      input.pages,
      input.planTier ?? null,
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
 * Updates subscription metadata on `user_wallet` without modifying `pageCredits`
 * (used for Dodo `subscription.active`, `subscription.renewed`, `subscription.cancelled`,
 * `subscription.expired`, and `subscription.on_hold` lifecycle webhooks).
 */
export async function syncWalletSubscriptionState(
  db: D1Like,
  input: {
    userId: string;
    planTier: string;
    dodoCustomerId?: string | null;
    dodoSubscriptionId?: string | null;
  }
): Promise<void> {
  await ensureWallet(db, input.userId);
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
      input.planTier,
      input.dodoCustomerId ?? null,
      input.dodoSubscriptionId ?? null,
      new Date().toISOString(),
      input.userId
    )
    .run();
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

    const isSub = Boolean(row.dodoSubscriptionId) || row.planCode === "agency_monthly";
    const granted = await grantCreditsIdempotent(db, {
      userId,
      pages: row.pages,
      planCode: row.planCode,
      dodoPaymentId: row.dodoPaymentId,
      dodoCustomerId: row.dodoCustomerId,
      dodoSubscriptionId: row.dodoSubscriptionId,
      planTier: isSub ? "agency_monthly" : undefined,
      reason: isSub ? "subscription_grant" : "purchase",
    });
    if (granted.granted) totalClaimed += row.pages;
  }
  return totalClaimed;
}
