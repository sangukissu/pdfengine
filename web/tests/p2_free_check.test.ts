import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { claimFreeCheck, freeCheckAvailable, releaseFreeCheck } from "../src/lib/a11y/free-check.ts";
import {
  FREE_TRIAL_MAX_PAGES,
  claimFreeTrial,
  findFreeTrialByDocument,
  freeTrialAvailable,
  releaseFreeTrial,
  releaseFreeTrialIfUnverified,
} from "../src/lib/a11y/free-trial.ts";

test("Each account gets one free server check; a failed check gives it back, a stale release doesn't", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");

  assert.equal(await freeCheckAvailable(db, "user-1"), true);
  assert.equal(await claimFreeCheck(db, "user-1", "doc-a"), true);
  assert.equal(await freeCheckAvailable(db, "user-1"), false);

  // A second document, or the same one again, can't take it twice.
  assert.equal(await claimFreeCheck(db, "user-1", "doc-b"), false);
  assert.equal(await claimFreeCheck(db, "user-1", "doc-a"), false);

  // Another account is untouched.
  assert.equal(await freeCheckAvailable(db, "user-2"), true);

  // Releasing for a document that didn't hold the claim changes nothing.
  await releaseFreeCheck(db, "user-1", "doc-b");
  assert.equal(await freeCheckAvailable(db, "user-1"), false);

  // The server couldn't read doc-a: the check comes back.
  await releaseFreeCheck(db, "user-1", "doc-a");
  assert.equal(await freeCheckAvailable(db, "user-1"), true);
});

test("Each account gets one free complete document trial (<=5 pages); survives document deletion after verify, releases before verify", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  assert.equal(FREE_TRIAL_MAX_PAGES, 5);

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" ("id", "email", "emailVerified", "name", "createdAt", "updatedAt")
       VALUES ('u-trial', 'trial@town.gov', 1, 'Clerk', ?, ?),
              ('u-other', 'other@town.gov', 1, 'Other', ?, ?)`
    )
    .bind(now, now, now, now)
    .run();
  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "r2SourceKey", "status", "pageCount", "createdAt", "updatedAt")
       VALUES ('doc-t1', 'u-trial', 'syllabus.pdf', 'docs/doc-t1/source.pdf', 'auditing', 4, ?, ?),
              ('doc-t2', 'u-trial', 'second.pdf', 'docs/doc-t2/source.pdf', 'auditing', 3, ?, ?)`
    )
    .bind(now, now, now, now)
    .run();

  assert.equal(await freeTrialAvailable(db, "u-trial"), true);

  // Pages outside 1..5 are refused even if trial is available.
  assert.equal(await claimFreeTrial(db, "u-trial", "doc-t1", 6), false);
  assert.equal(await claimFreeTrial(db, "u-trial", "doc-t1", 0), false);
  assert.equal(await freeTrialAvailable(db, "u-trial"), true);

  // Claiming once locks the trial atomically; second claim fails.
  assert.equal(await claimFreeTrial(db, "u-trial", "doc-t1", 4), true);
  assert.equal(await freeTrialAvailable(db, "u-trial"), false);
  assert.equal(await claimFreeTrial(db, "u-trial", "doc-t2", 3), false);
  assert.equal(await freeTrialAvailable(db, "u-other"), true);

  // Releasing with wrong doc id changes nothing.
  await releaseFreeTrial(db, "u-trial", "doc-t2");
  assert.equal(await freeTrialAvailable(db, "u-trial"), false);

  // Pre-verification failure releases the trial cleanly.
  assert.equal(await releaseFreeTrialIfUnverified(db, "doc-t1"), true);
  assert.equal(await freeTrialAvailable(db, "u-trial"), true);

  // Re-claim, verify the document, then DELETE the document: trial MUST stay consumed (no delete-and-repeat exploit).
  assert.equal(await claimFreeTrial(db, "u-trial", "doc-t1", 4), true);
  await db
    .prepare(`UPDATE "documents" SET "status" = 'verified', "firstVerifiedAt" = ? WHERE "id" = 'doc-t1'`)
    .bind(now)
    .run();
  assert.equal(await releaseFreeTrialIfUnverified(db, "doc-t1"), false);
  assert.ok(await findFreeTrialByDocument(db, "doc-t1"));

  await db.prepare(`DELETE FROM "documents" WHERE "id" = 'doc-t1'`).run();
  assert.equal(await freeTrialAvailable(db, "u-trial"), false, "Deleting a verified document must not reset the free trial");
});

test("The free check and free trial need a session, enforce server recount <= 5p, and never leak uploads to public pages", () => {
  const init = fs.readFileSync(path.resolve("src/app/api/documents/init/route.ts"), "utf8");
  assert.ok(init.includes(`if (!session)`), "init requires a session");
  assert.ok(init.includes(`forFreeCheck && !(await freeCheckAvailable(`), "init refuses a used free check");
  assert.ok(init.includes(`if (forFreeTrial)`), "init handles purpose 'trial'");
  assert.ok(init.includes(`pageCount > FREE_TRIAL_MAX_PAGES`), "init rejects >5p free trials upfront");
  assert.ok(init.includes(`!(await freeTrialAvailable(`), "init refuses a used free trial");
  assert.ok(init.includes(`!forFreeCheck && !forFreeTrial && wallet.pageCredits < pages`), "only free check or free trial skips the wallet");

  const remediate = fs.readFileSync(path.resolve("src/app/api/documents/[id]/remediate/route.ts"), "utf8");
  assert.ok(remediate.includes(`claimFreeTrial(`), "remediate claims the free trial atomically");
  assert.ok(remediate.includes(`audited.pageCount > FREE_TRIAL_MAX_PAGES`), "remediate re-checks authoritative PyMuPDF page count against <=5p limit");
  assert.ok(remediate.includes(`FREE_TRIAL_PAGE_LIMIT`), "remediate rejects spoofed >5p files with FREE_TRIAL_PAGE_LIMIT");

  const check = fs.readFileSync(path.resolve("src/app/api/documents/[id]/check/route.ts"), "utf8");
  assert.ok(check.includes(`if (!session)`), "check requires a session");
  const lock = check.indexOf(`"status" = 'auditing'`);
  const claim = check.indexOf(`claimFreeCheck(`);
  const release = check.indexOf(`releaseFreeCheck(`);
  assert.ok(lock > 0 && claim > lock, "the document is locked before the free check is claimed");
  assert.ok(release > claim, "a failed read gives the free check back");

  // Public pages never reach it, and have no upload of their own: only the signed-in /fix flow checks files.
  assert.ok(!fs.existsSync(path.resolve("src/components/pdf-checker-widget.tsx")), "the public drop zone is gone");
  const publicFiles = [
    ...listTsx(path.resolve("src/app/(marketing)")),
    ...listTsx(path.resolve("src/components/marketing")),
    ...listTsx(path.resolve("src/components/seo")),
    path.resolve("src/components/pricing-grid.tsx"),
  ];
  for (const file of publicFiles) {
    const src = fs.readFileSync(file, "utf8");
    assert.ok(!/type=["']file["']|browser-check|\/api\/documents/.test(src), `${path.relative(process.cwd(), file)} has no upload`);
  }
});

function listTsx(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listTsx(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}
