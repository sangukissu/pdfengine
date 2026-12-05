import type { AppBindings } from "../cf/bindings";

type Db = AppBindings["db"];

/**
 * One free server check per signed-in account: veraPDF on the uploaded file, the same check a
 * paid job starts with. Public pages never use it; their check runs in the visitor's browser.
 */
export async function freeCheckAvailable(db: Db, userId: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT 1 AS "used" FROM "free_checks" WHERE "userId" = ?`)
    .bind(userId)
    .first<{ used: number }>();
  return !row;
}

/** Takes the account's free check for this document. False when it was already taken. */
export async function claimFreeCheck(db: Db, userId: string, documentId: string): Promise<boolean> {
  const res = await db
    .prepare(
      `INSERT INTO "free_checks" ("userId", "documentId", "createdAt") VALUES (?, ?, ?)
       ON CONFLICT ("userId") DO NOTHING`
    )
    .bind(userId, documentId, new Date().toISOString())
    .run();
  return (res.meta?.changes ?? 0) === 1;
}

/** Gives the free check back when the server couldn't read the file: that wasn't the user's doing. */
export async function releaseFreeCheck(db: Db, userId: string, documentId: string): Promise<void> {
  await db
    .prepare(`DELETE FROM "free_checks" WHERE "userId" = ? AND "documentId" = ?`)
    .bind(userId, documentId)
    .run();
}
