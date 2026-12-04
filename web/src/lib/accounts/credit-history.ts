import type { D1Like } from "@/lib/cf/bindings";

export interface CreditHistoryRow {
  id: string;
  delta: number;
  reason: string;
  planCode: string | null;
  documentId: string | null;
  filename: string | null;
  createdAt: string;
}

/** A person's page balance movements, newest first, with the document each one was for. */
export async function listCreditHistory(db: D1Like, userId: string, limit = 50): Promise<CreditHistoryRow[]> {
  const { results } = await db
    .prepare(
      `SELECT l."id", l."delta", l."reason", l."planCode", l."documentId", d."filename" AS "filename", l."createdAt"
       FROM "credit_ledger" l
       LEFT JOIN "documents" d ON d."id" = l."documentId"
       WHERE l."userId" = ?
       ORDER BY l."createdAt" DESC
       LIMIT ?`
    )
    .bind(userId, Math.max(1, Math.min(200, limit)))
    .all<CreditHistoryRow>();
  return results;
}
