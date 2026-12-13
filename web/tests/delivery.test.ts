import assert from "node:assert/strict";
import test from "node:test";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { ensureWallet, refundPageCredits } from "../src/lib/accounts/credits.ts";
import { processEngineCallback, type EngineCallbackPayload } from "../src/lib/a11y/engine-callback.ts";
import { claimFreeTrial, freeTrialAvailable } from "../src/lib/a11y/free-trial.ts";
import { deliveryNotes } from "../src/lib/a11y/delivery.ts";
import { reapStaleJobs } from "../src/lib/a11y/maintenance.ts";

async function setup(pages = 3) {
  const db = await openDevDatabase(process.cwd(), ":memory:");
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO "user" (id,email,emailVerified,name,createdAt,updatedAt)
    VALUES ('reader','reader@example.invalid',1,'Reader',?,?)`).bind(now, now).run();
  await db.prepare(`INSERT INTO documents
    (id,userId,filename,r2SourceKey,status,pageCount,creditsCharged,createdAt,updatedAt)
    VALUES ('demo','reader','memo.pdf','docs/demo/source.pdf','compiling',3,?,?,?)`)
    .bind(pages, now, now).run();
  await ensureWallet(db, "reader");
  return db;
}

const complete: EngineCallbackPayload = {
  event: "compile_complete", document_id: "demo", output_version: 1,
  verified_zero_errors: true, verapdf_after: { is_compliant: true, failed_checks: 0 },
  output_keys: { pdf: "v1/memo.pdf", html: "v1/memo.html", webform: "v1/form.html" },
  delivery_audit: {
    pages_compared: 2, pages_blank: 0, findings: [
      { code: "numbers", pages: [2], outputs: ["html", "pdf"] },
      { code: "unreadable", pages: [3], outputs: [] },
    ],
  },
};

test("saved-file notes survive a rebuild failure and belong to the version being downloaded", async () => {
  const db = await setup();
  await processEngineCallback(db, complete);
  const late = await processEngineCallback(db, { event: "compile_failed", document_id: "demo" });
  assert.equal(late.body.ignored, true);
  await db.exec("UPDATE documents SET status='compiling'");
  const failure = await processEngineCallback(db, { ...complete, event: "compile_failed", error_code: "EXPORT_INTEGRITY" });
  assert.equal(failure.body.refunded, false);
  const doc = await db.prepare("SELECT auditAfterJson,outputPdfR2Key FROM documents")
    .first<{ auditAfterJson: string; outputPdfR2Key: string }>();
  const notes = deliveryNotes(JSON.parse(doc!.auditAfterJson).delivery_audit);
  assert.equal(doc!.outputPdfR2Key, "docs/demo/v1/memo.pdf");
  assert.deepEqual(notes.map(n => n.page), [2, 3]);
  assert.match(notes[0]!.text, /web page, PDF/);
  assert.match(notes[1]!.text, /no reliable text/);
  await db.exec("UPDATE documents SET status='compiling'");
  await processEngineCallback(db, { ...complete, output_version: 2,
    output_keys: { pdf: "v2/memo.pdf", html: "v2/memo.html" } });
  assert.equal(await db.prepare("SELECT outputWebFormR2Key FROM documents").first("outputWebFormR2Key"), null);
});

test("contradictory or incomplete completion restores credits once and prevents publication", async () => {
  for (const bad of [
    { verified_zero_errors: false },
    { output_keys: { pdf: "memo.pdf" } },
    { verapdf_after: { failed_checks: 1 } },
    { verapdf_after: null },
    { verapdf_after: undefined, delivery_audit: undefined },
    { verapdf_after: '{"is_compliant":false,"failed_checks":1}' },
    { delivery_audit: { findings: "invalid" } },
  ]) {
    const db = await setup();
    const event = { ...complete, ...bad };
    const res = await processEngineCallback(db, event);
    assert.equal(res.body.status, "failed");
    assert.equal(res.body.pagesRestored, 3);
    await processEngineCallback(db, event);
    assert.equal((await processEngineCallback(db, complete)).body.ignored, true);
    assert.equal((await ensureWallet(db, "reader")).pageCredits, 3);
    assert.equal(await db.prepare("SELECT firstVerifiedAt FROM documents").first("firstVerifiedAt"), null);
  }
});

test("a blocked first export releases a free trial", async () => {
  const db = await setup(0);
  await claimFreeTrial(db, "reader", "demo", 3);
  assert.equal(await freeTrialAvailable(db, "reader"), false);
  await processEngineCallback(db, { event: "compile_failed", document_id: "demo", error_code: "EXPORT_INTEGRITY" });
  assert.equal(await freeTrialAvailable(db, "reader"), true);
});

test("maintenance only releases a stranded trial after the unverified job fails", async () => {
  const db = await setup(0);
  await claimFreeTrial(db, "reader", "demo", 3);
  await db.exec("UPDATE free_doc_trials SET createdAt='2025-01-01'; UPDATE documents SET status='failed'");
  await reapStaleJobs(db);
  assert.equal(await freeTrialAvailable(db, "reader"), false);
  await db.exec("UPDATE documents SET updatedAt='2025-01-01'");
  await reapStaleJobs(db);
  assert.equal(await freeTrialAvailable(db, "reader"), true);
});

test("a failed ledger write cannot leave the document marked refunded without credits", async () => {
  const db = await setup();
  await db.exec(`INSERT INTO credit_ledger (id, userId, delta, reason, documentId, createdAt)
    VALUES ('paid','reader',-3,'remediation_debit','demo','2025-01-01')`);
  await db.exec(`CREATE TRIGGER fail_ledger BEFORE INSERT ON credit_ledger
    BEGIN SELECT RAISE(ABORT, 'simulated ledger outage'); END;`);
  await assert.rejects(processEngineCallback(db, { document_id: "demo", event: "compile_failed" }),
    /simulated ledger outage/);
  assert.equal((await ensureWallet(db, "reader")).pageCredits, 0);
  assert.equal(await db.prepare("SELECT creditsRefunded FROM documents").first("creditsRefunded"), 0);
  await db.exec("DROP TRIGGER fail_ledger; UPDATE documents SET updatedAt='2025-01-01'");
  assert.equal((await reapStaleJobs(db)).refunded, 1);
  assert.equal((await reapStaleJobs(db)).refunded, 0);
  assert.equal((await refundPageCredits(db, "demo")).refunded, false);
  assert.equal((await ensureWallet(db, "reader")).pageCredits, 3);
});
