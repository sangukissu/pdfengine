import type { D1Like } from "../cf/bindings";

/** Maximum pages allowed for the account's one free complete document conversion. */
export const FREE_TRIAL_MAX_PAGES = 5;

/**
 * One free complete document conversion (up to 5 pages) per signed-in account.
 * Keyed strictly by userId with no cascade from `documents`, so deleting a verified
 * document ("Delete my files now") never resets the account's trial entitlement.
 */
export async function freeTrialAvailable(db: D1Like, userId: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT 1 AS "used" FROM "free_doc_trials" WHERE "userId" = ?`)
    .bind(userId)
    .first<{ used: number }>();
  return !row;
}

/**
 * Atomically claims the account's single free document trial for `documentId`.
 * Returns false if the user already claimed their trial on another (or this) document.
 */
export async function claimFreeTrial(
  db: D1Like,
  userId: string,
  documentId: string,
  pages: number
): Promise<boolean> {
  if (!Number.isInteger(pages) || pages < 1 || pages > FREE_TRIAL_MAX_PAGES) {
    return false;
  }
  const res = await db
    .prepare(
      `INSERT INTO "free_doc_trials" ("userId", "documentId", "pages", "createdAt")
       VALUES (?, ?, ?, ?)
       ON CONFLICT ("userId") DO NOTHING`
    )
    .bind(userId, documentId, pages, new Date().toISOString())
    .run();
  return (res.meta?.changes ?? 0) === 1;
}

/** Looks up whether `documentId` is the currently claimed free-trial job. */
export async function findFreeTrialByDocument(
  db: D1Like,
  documentId: string
): Promise<{ userId: string; pages: number } | null> {
  const row = await db
    .prepare(`SELECT "userId", "pages" FROM "free_doc_trials" WHERE "documentId" = ?`)
    .bind(documentId)
    .first<{ userId: string; pages: number }>();
  return row ?? null;
}

/**
 * Releases the free-trial claim ONLY when `documentId` owns it and only before first verification
 * (e.g., server recount > 5 pages, Red-tier block, already-compliant file, engine failure, or timeout).
 */
export async function releaseFreeTrial(
  db: D1Like,
  userId: string,
  documentId: string
): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM "free_doc_trials" WHERE "userId" = ? AND "documentId" = ?`)
    .bind(userId, documentId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

/**
 * Releases a free-trial claim by documentId if and only if the document has never been verified
 * (`firstVerifiedAt IS NULL`). Used by `engine-callback.ts` and `reapStaleJobs` so a technical
 * engine error never burns the user's one free conversion, while verified docs stay permanently claimed.
 */
export async function releaseFreeTrialIfUnverified(
  db: D1Like,
  documentId: string
): Promise<boolean> {
  const doc = await db
    .prepare(`SELECT "userId", "creditsCharged", "firstVerifiedAt" FROM "documents" WHERE "id" = ?`)
    .bind(documentId)
    .first<{ userId: string | null; creditsCharged: number; firstVerifiedAt: string | null }>();
  if (!doc?.userId || doc.creditsCharged > 0 || doc.firstVerifiedAt !== null) {
    return false;
  }
  return releaseFreeTrial(db, doc.userId, documentId);
}
