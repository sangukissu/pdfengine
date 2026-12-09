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

test("DocumentAST Zod schema accepts Pydantic null optionals (table cell runs: null, page meta, style)", () => {
  // Mirrors pdf-engine DocumentAST.model_dump_json() where Optional[...] fields serialize as null.
  const pydanticAst = {
    title: "DOCUMENT RESUME",
    lang: "en",
    author: null,
    source_filename: "04_scanned_eric_ed359965.pdf",
    orientation: "portrait",
    document_mode: "standard",
    has_toc: false,
    bookmarks: [{ title: "Intro", level: 1, page: 1 }],
    page_image_paths: [],
    page_range_start: null,
    page_range_end: null,
    flagged_pages: [1],
    pages_meta: [
      {
        page: 1,
        is_scanned: true,
        text_layer_trust: "untrusted",
        word_recall: null,
        numeric_recall: null,
        low_recall_warning: true,
        native_word_count: 0,
        extracted_word_count: 142,
        rotation_applied: 0,
        was_two_up_split: false,
        is_blank: false,
        ocr_warnings: ['Check scanned E-mail address ("E-mail: malakarmannsins adu") — missing \'@\' or valid domain from faded scan.'],
      },
    ],
    style: {
      font_family: "serif",
      body_size_pt: null,
      justify: false,
      paper: null,
    },
    blocks: [
      {
        type: "table",
        id: "p1-b3",
        page: 1,
        caption: null,
        summary: null,
        header_rows: 1,
        has_row_headers: true,
        force_landscape: null,
        rows: [
          [
            {
              text: "TITLE",
              runs: null,
              colspan: 1,
              rowspan: 1,
              is_header: true,
              header_scope: "row",
            },
            {
              text: "Documenting Community Organizations",
              runs: [
                {
                  text: "Documenting Community Organizations",
                  bold: true,
                  italic: false,
                  code: false,
                  href: null,
                  sup: false,
                  sub: false,
                  math_latex: null,
                  math_spoken: null,
                  footnote_text: null,
                  lang: null,
                  color: null,
                },
              ],
              colspan: 1,
              rowspan: 1,
              is_header: false,
              header_scope: "none",
            },
          ],
        ],
      },
      {
        type: "list",
        id: "p1-b4",
        page: 1,
        ordered: true,
        numbering: "[1]",
        items: [
          {
            indent: 0,
            ordered: null,
            number: 1,
            runs: [{ text: "Item one", bold: false, italic: false, code: false, color: null }],
          },
        ],
      },
      {
        type: "figure",
        id: "p1-b5",
        page: 1,
        r2_key: null,
        image_r2_key: "figures/p1-b5.png",
        local_path: null,
        image_data_uri: null,
        bbox: [10, 20, 300, 400],
        alt_text: "Organization chart",
        caption: null,
        figure_kind: "diagram",
        is_decorative: false,
        needs_human_alt_review: false,
      },
    ],
  };

  const res = DocumentASTSchema.safeParse(pydanticAst);
  assert.equal(res.success, true, res.success ? "" : JSON.stringify(res.error.issues));
  assert.equal(res.data.pages_meta[0]?.text_layer_trust, "untrusted");
  assert.equal(res.data.pages_meta[0]?.is_blank, false);
  assert.equal(res.data.pages_meta[0]?.ocr_warnings?.length, 1);
  const fig = res.data.blocks[2];
  assert.equal(fig?.type, "figure");
  if (fig?.type === "figure") {
    assert.equal(fig.figure_kind, "diagram");
  }
  const tbl = res.data.blocks[0];
  assert.equal(tbl?.type, "table");
  if (tbl?.type === "table") {
    assert.equal(tbl.rows[0]?.[0]?.runs, null);
  }
});
