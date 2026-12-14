import assert from "node:assert/strict";
import test from "node:test";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import {
  adjustDocumentCharge, claimPendingGrantsByEmail, debitPageCredits,
  ensureWallet, grantCreditsIdempotent, recordPendingGuestGrant,
} from "../src/lib/accounts/credits.ts";

const grant = { userId: "u", planCode: "pages_60", pages: 60, dodoPaymentId: "p" };

async function fixture() {
  const db = await openDevDatabase(process.cwd(), ":memory:");
  await db.exec(`
    INSERT INTO user (id,name,email,emailVerified,createdAt,updatedAt)
    VALUES ('u','Test','u@example.invalid',1,'now','now');
    INSERT INTO documents (id,userId,filename,r2SourceKey,status,createdAt,updatedAt)
    VALUES ('d','u','test.pdf','docs/d/source.pdf','audited','now','now');
  `);
  await ensureWallet(db, "u");
  const snapshot = () => db.prepare(`
    SELECT pageCredits, status, creditsCharged,
      (SELECT COUNT(*) FROM credit_ledger) AS entries,
      (SELECT COUNT(*) FROM pending_credit_grants WHERE claimedByUserId IS NOT NULL) AS claims
    FROM user_wallet JOIN documents USING(userId)
  `).first();
  return { db, snapshot };
}

for (const step of ["purchase", "guest", "start", "adjust up", "adjust down"]) {
  test(`An interrupted ${step} leaves a retryable wallet, ledger and document`, async () => {
    const { db, snapshot } = await fixture();
    const buy = () => grantCreditsIdempotent(db, grant);
    const start = () => debitPageCredits(db, "u", "d", 10);
    const email = "u@example.invalid";
    if (step === "guest") await recordPendingGuestGrant(db, { ...grant, email });
    const purchase = step === "purchase" || step === "guest";
    if (!purchase) await buy();
    if (step.startsWith("adjust")) await start();
    const perform = async () => {
      if (step === "guest") return claimPendingGrantsByEmail(db, "u", email);
      if (step === "purchase") return buy();
      if (step === "start") return start();
      return adjustDocumentCharge(db, "d", step === "adjust up" ? 12 : 8, "server count");
    };
    const before = await snapshot();
    for (const target of ["UPDATE OF pageCredits ON user_wallet", "INSERT ON credit_ledger"]) {
      await db.exec(`CREATE TRIGGER interrupt BEFORE ${target}
        BEGIN SELECT RAISE(ABORT, 'interrupted'); END;`);
      await assert.rejects(perform, /interrupted/);
      assert.deepEqual(await snapshot(), before);
      await db.exec("DROP TRIGGER interrupt");
    }
    await perform();
    const settled = await snapshot();
    await perform();
    assert.deepEqual(await snapshot(), settled);
    assert.equal(settled?.pageCredits, purchase ? 60 : step === "start" ? 50 : step === "adjust up" ? 48 : 52);
    assert.equal(settled?.claims, Number(step === "guest"));
  });
}
