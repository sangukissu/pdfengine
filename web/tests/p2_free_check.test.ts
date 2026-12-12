import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import {
  FREE_TRIAL_MAX_PAGES,
  claimFreeTrial,
  findFreeTrialByDocument,
  freeTrialAvailable,
  releaseFreeTrial,
  releaseFreeTrialIfUnverified,
} from "../src/lib/a11y/free-trial.ts";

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

test("Only a complete PDF fix can use the trial and the server verifies the five-page limit", () => {
  const init = fs.readFileSync(path.resolve("src/app/api/documents/init/route.ts"), "utf8");
  assert.ok(init.includes(`if (!session)`), "init requires a session");
  assert.match(init, /body\.purpose === "check"\) \{[^}]+\}, \{ status: 410 \}/, "retired audit requests must not start a paid fix");
  assert.ok(init.includes(`if (forFreeTrial)`), "init handles purpose 'trial'");
  assert.ok(init.includes(`pageCount > FREE_TRIAL_MAX_PAGES`), "init rejects >5p free trials upfront");
  assert.ok(init.includes(`!(await freeTrialAvailable(`), "init refuses a used free trial");
  assert.ok(init.includes(`!forFreeTrial && wallet.pageCredits < pages`), "only the free fix skips the wallet");

  const remediate = fs.readFileSync(path.resolve("src/app/api/documents/[id]/remediate/route.ts"), "utf8");
  assert.ok(remediate.includes(`claimFreeTrial(`), "remediate claims the free trial atomically");
  assert.ok(remediate.includes(`audited.pageCount > FREE_TRIAL_MAX_PAGES`), "remediate re-checks authoritative PyMuPDF page count against <=5p limit");
  assert.ok(remediate.includes(`FREE_TRIAL_PAGE_LIMIT`), "remediate rejects spoofed >5p files with FREE_TRIAL_PAGE_LIMIT");

  assert.equal(fs.existsSync(path.resolve("src/app/api/documents/[id]/check/route.ts")), false, "no standalone audit endpoint");
  assert.ok(remediate.includes("await runSourceAudit("), "fixing still runs the server audit");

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
