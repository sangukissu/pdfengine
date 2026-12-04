import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";

import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import {
  claimPendingGrantsByEmail,
  debitPageCredits,
  ensureWallet,
  grantCreditsIdempotent,
  recordPendingGuestGrant,
  refundPageCredits,
} from "../src/lib/accounts/credits.ts";
import { verifyDodoWebhook } from "../src/lib/accounts/dodo.ts";
import { signR2Token, verifyR2Token } from "../src/lib/a11y/r2-signed.ts";
import { DocumentASTSchema, buildScreenReaderScript } from "../src/lib/a11y/ast-schema.ts";
import { reapStaleJobs } from "../src/lib/a11y/maintenance.ts";

async function seedTestUserAndDoc(db: Awaited<ReturnType<typeof openDevDatabase>>, userId: string, email: string, docId: string) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
       VALUES (?, 'Prof Test', ?, 1, ?, ?)`
    )
    .bind(userId, email, now, now)
    .run();

  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "pageCount", "r2SourceKey", "status", "createdAt", "updatedAt")
       VALUES (?, ?, 'syllabus.pdf', 12, 'sources/doc/source.pdf', 'audited', ?, ?)`
    )
    .bind(docId, userId, now, now)
    .run();
}

test("D1 atomic credit grant, debit, overdraft guard, idempotent refund & stale job reaper", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  await seedTestUserAndDoc(db, "user-1", "prof@uni.edu", "doc-1");

  // 1. Idempotent payment grant
  const g1 = await grantCreditsIdempotent(db, {
    userId: "user-1",
    pages: 50,
    planCode: "starter",
    dodoPaymentId: "pay_abc_123",
  });
  assert.equal(g1.granted, true);
  assert.equal(g1.newBalance, 50);

  // Duplicate webhook replay must NOT double-grant!
  const g2 = await grantCreditsIdempotent(db, {
    userId: "user-1",
    pages: 50,
    planCode: "starter",
    dodoPaymentId: "pay_abc_123",
  });
  assert.equal(g2.granted, false);
  assert.equal(g2.newBalance, 50);

  // 2. Overdraft rejection
  const over = await debitPageCredits(db, "user-1", "doc-1", 60);
  assert.equal(over.success, false);
  assert.equal(over.remainingCredits, 50);

  // 3. Atomic debit (12 pages) + idempotent replay
  const d1 = await debitPageCredits(db, "user-1", "doc-1", 12);
  assert.equal(d1.success, true);
  assert.equal(d1.remainingCredits, 38);

  const d2 = await debitPageCredits(db, "user-1", "doc-1", 12);
  assert.equal(d2.success, true);
  assert.equal(d2.remainingCredits, 38);

  // 4. Stale >10m job reaper automatically refunds credits cleanly
  const oldTs = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  await db
    .prepare(`UPDATE "documents" SET "status" = 'processing', "updatedAt" = ? WHERE "id" = 'doc-1'`)
    .bind(oldTs)
    .run();

  const reaped = await reapStaleJobs(db);
  assert.equal(reaped.reaped, 1);
  assert.equal(reaped.refunded, 1);

  const walletAfter = await ensureWallet(db, "user-1");
  assert.equal(walletAfter.pageCredits, 50);

  // 5. Second refund attempt must be a safe no-op
  const r2 = await refundPageCredits(db, "doc-1", "duplicate refund attempt");
  assert.equal(r2.refunded, false);
  assert.equal((await ensureWallet(db, "user-1")).pageCredits, 50);
});

test("Guest purchase pending grant is claimed once on verified email sign-in", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const inserted = await recordPendingGuestGrant(db, {
    email: "Dean@College.EDU",
    pages: 200,
    planCode: "department",
    dodoPaymentId: "pay_guest_999",
  });
  assert.equal(inserted, true);

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
       VALUES ('user-dean', 'Dean', 'dean@college.edu', 1, ?, ?)`
    )
    .bind(now, now)
    .run();

  const claimed1 = await claimPendingGrantsByEmail(db, "user-dean", "dean@college.edu");
  assert.equal(claimed1, 200);
  assert.equal((await ensureWallet(db, "user-dean")).pageCredits, 200);

  // Second sign-in claims 0
  const claimed2 = await claimPendingGrantsByEmail(db, "user-dean", "dean@college.edu");
  assert.equal(claimed2, 0);
  assert.equal((await ensureWallet(db, "user-dean")).pageCredits, 200);
});

test("Dodo Standard Webhooks HMAC-SHA256 verification accepts valid and rejects tampered/expired", async () => {
  const rawKey = crypto.randomBytes(24).toString("base64");
  const secret = `whsec_${rawKey}`;
  const body = JSON.stringify({ type: "payment.succeeded", data: { payment_id: "pay_1" } });
  const id = "msg_test_001";
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = crypto
    .createHmac("sha256", Buffer.from(rawKey, "base64"))
    .update(`${id}.${ts}.${body}`)
    .digest("base64");

  const validHeaders = new Headers({
    "webhook-id": id,
    "webhook-timestamp": ts,
    "webhook-signature": `v1,${sig}`,
  });
  assert.equal(await verifyDodoWebhook(body, validHeaders, secret), true);

  // Tampered body rejected
  assert.equal(await verifyDodoWebhook(body + " ", validHeaders, secret), false);

  // Expired timestamp (>5m old) rejected
  const oldTs = String(Math.floor(Date.now() / 1000) - 600);
  const oldSig = crypto
    .createHmac("sha256", Buffer.from(rawKey, "base64"))
    .update(`${id}.${oldTs}.${body}`)
    .digest("base64");
  const expiredHeaders = new Headers({
    "webhook-id": id,
    "webhook-timestamp": oldTs,
    "webhook-signature": `v1,${oldSig}`,
  });
  assert.equal(await verifyDodoWebhook(body, expiredHeaders, secret), false);
});

test("Signed R2 internal token validates properly and blocks path traversal", () => {
  const exp = Math.floor(Date.now() / 1000) + 300;
  const key = "sources/doc-1/source.pdf";
  const sig = signR2Token(key, "get", exp);

  assert.equal(verifyR2Token(key, "get", String(exp), sig), true);
  assert.equal(verifyR2Token(key, "put", String(exp), sig), false);
  assert.equal(verifyR2Token("../etc/passwd", "get", String(exp), signR2Token("../etc/passwd", "get", exp)), false);
});

test("DocumentAST Zod schema and screen-reader script builder", () => {
  const parsed = DocumentASTSchema.parse({
    title: "BIO 101 Syllabus",
    lang: "en",
    blocks: [
      { type: "heading", id: "h1", page: 1, level: 2, text: "Grading" },
      {
        type: "math",
        id: "m1",
        page: 1,
        latex: "E = mc^2",
        spoken_alt: "E equals m c squared",
      },
    ],
  });
  const lines = buildScreenReaderScript(parsed);
  assert.equal(lines.length, 3);
  assert.match(lines[2].spoken, /E equals m c squared/);
});
