import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { claimFreeCheck, freeCheckAvailable, releaseFreeCheck } from "../src/lib/a11y/free-check.ts";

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

test("The free check needs a session, skips the wallet only for purpose 'check', and locks the document before claiming", () => {
  const init = fs.readFileSync(path.resolve("src/app/api/documents/init/route.ts"), "utf8");
  assert.ok(init.includes(`if (!session)`), "init requires a session");
  assert.ok(init.includes(`forFreeCheck && !(await freeCheckAvailable(`), "init refuses a used free check");
  assert.ok(init.includes(`!forFreeCheck && wallet.pageCredits < pages`), "only the free check skips the wallet");

  const check = fs.readFileSync(path.resolve("src/app/api/documents/[id]/check/route.ts"), "utf8");
  assert.ok(check.includes(`if (!session)`), "check requires a session");
  const lock = check.indexOf(`"status" = 'auditing'`);
  const claim = check.indexOf(`claimFreeCheck(`);
  const release = check.indexOf(`releaseFreeCheck(`);
  assert.ok(lock > 0 && claim > lock, "the document is locked before the free check is claimed");
  assert.ok(release > claim, "a failed read gives the free check back");

  // Public pages never reach it: only the signed-in /fix flow calls /check.
  const widget = fs.readFileSync(path.resolve("src/components/pdf-checker-widget.tsx"), "utf8");
  assert.ok(!widget.includes(`/api/documents`), "the public widget never calls the server");
});
