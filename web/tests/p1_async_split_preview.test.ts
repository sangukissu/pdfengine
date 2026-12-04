import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { D1Like, R2BucketLike, R2ObjectLike } from "../src/lib/cf/bindings.ts";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import {
  DocumentASTSchema,
  MAX_SLIM_AST_BYTES,
  SlimAstError,
  assertSlimAst,
  buildScreenReaderScript,
  validateSlimAst,
  type DocumentAST,
} from "../src/lib/a11y/ast-schema.ts";
import {
  splitDocumentIntoParts,
  type SplittableDocument,
} from "../src/lib/a11y/split-document.ts";
import { validateRemediateRequest } from "../src/lib/a11y/remediate-guard.ts";
import {
  deleteDocumentWithRefcount,
  type DeletableDocumentRef,
} from "../src/lib/a11y/storage-cleanup.ts";
import {
  acquirePreviewLock,
  finalizePreviewInDb,
  findExistingPreviewForDocOrCaller,
  releasePreviewLockOnFailure,
} from "../src/lib/a11y/preview-lock.ts";
import { processEngineCallback } from "../src/lib/a11y/engine-callback.ts";
import {
  debitPageCredits,
  ensureWallet,
  grantCreditsIdempotent,
} from "../src/lib/accounts/credits.ts";
import { reapStaleJobs } from "../src/lib/a11y/maintenance.ts";

class InMemoryR2 implements R2BucketLike {
  readonly store = new Map<string, Uint8Array>();

  async put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob
  ): Promise<unknown> {
    let bytes: Uint8Array;
    if (typeof value === "string") {
      bytes = new TextEncoder().encode(value);
    } else if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value);
    } else if (ArrayBuffer.isView(value)) {
      bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    } else if (value instanceof Blob) {
      bytes = new Uint8Array(await value.arrayBuffer());
    } else {
      const reader = value.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { value: c, done } = await reader.read();
        if (done) break;
        if (c) {
          chunks.push(c);
          total += c.byteLength;
        }
      }
      bytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        bytes.set(c, off);
        off += c.byteLength;
      }
    }
    this.store.set(key, bytes);
    return { key, size: bytes.byteLength };
  }

  async get(key: string): Promise<R2ObjectLike | null> {
    const data = this.store.get(key);
    if (!data) return null;
    return {
      key,
      size: data.byteLength,
      body: new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(data);
          c.close();
        },
      }),
      async arrayBuffer() {
        return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
      },
      async text() {
        return new TextDecoder().decode(data);
      },
    };
  }

  async head(key: string): Promise<{ key: string; size: number } | null> {
    const data = this.store.get(key);
    return data ? { key, size: data.byteLength } : null;
  }

  async delete(keys: string | string[]): Promise<void> {
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      this.store.delete(k);
    }
  }

  async list(options?: {
    prefix?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{ objects: Array<{ key: string }>; truncated?: boolean; cursor?: string }> {
    const prefix = options?.prefix ?? "";
    const keys = Array.from(this.store.keys())
      .filter((k) => k.startsWith(prefix))
      .sort();
    return { objects: keys.map((key) => ({ key })), truncated: false };
  }
}

async function seedUser(db: D1Like, userId: string, email: string) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
       VALUES (?, 'Phase2 QA', ?, 1, ?, ?)`
    )
    .bind(userId, email, now, now)
    .run();
}

async function seedDocument(
  db: D1Like,
  input: {
    id: string;
    userId?: string | null;
    anonTokenHash?: string | null;
    filename?: string;
    pageCount?: number;
    r2SourceKey?: string;
    status?: string;
    sourceSha256?: string | null;
    triageTier?: string | null;
    triageMode?: string | null;
    triageJson?: string | null;
    previewHtml?: string | null;
  }
) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "documents"
       ("id", "userId", "anonTokenHash", "filename", "fileSizeBytes", "pageCount", "r2SourceKey",
        "status", "sourceSha256", "triageTier", "triageMode", "triageJson", "previewHtml",
        "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, 102400, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.id,
      input.userId ?? null,
      input.anonTokenHash ?? null,
      input.filename ?? "municipal-packet.pdf",
      input.pageCount ?? 10,
      input.r2SourceKey ?? `docs/${input.id}/source.pdf`,
      input.status ?? "audited",
      input.sourceSha256 ?? null,
      input.triageTier ?? "green",
      input.triageMode ?? "standard_rebuild",
      input.triageJson ?? null,
      input.previewHtml ?? null,
      now,
      now
    )
    .run();
}

// =============================================================================
// 1. DocumentAST v2 Zod Lockstep & Slim AST Enforcement
// =============================================================================

test("DocumentAST v2 Zod schema parses all v2 fields + legacy ListBlock items cleanly", () => {
  const parsed = DocumentASTSchema.parse({
    title: "FY2027 Municipal Permit & STEM Budget",
    lang: "en",
    author: "City Finance Office",
    source_filename: "budget-2027.pdf",
    orientation: "slides_16_9",
    document_mode: "web_form",
    has_toc: true,
    bookmarks: [
      { level: 1, title: "Overview", page: 1 },
      { level: 2, title: "Budget Schedule", page: 2 },
    ],
    page_image_paths: { "1": "pages/p001.webp", "2": "pages/p002.webp" },
    page_range_start: 1,
    page_range_end: 50,
    flagged_pages: [2, 4],
    pages_meta: [
      {
        page: 1,
        is_scanned: false,
        word_recall: 0.99,
        page_webp_r2_key: "pages/p001.webp",
        rotation_applied: 90,
        was_two_up_split: true,
      },
    ],
    blocks: [
      { type: "heading", id: "h1", page: 1, level: 2, text: "Section 1" },
      {
        type: "paragraph",
        id: "p1",
        page: 1,
        runs: [
          { text: "Energy relation " },
          { text: "E = mc^2", math_latex: "E = mc^2", math_spoken: "E equals m c squared" },
          { text: "2", sup: true, footnote_text: "Einstein (1905)" },
          { text: "O", sub: true, lang: "de" },
          { text: " call ", href: "tel:+15550199" },
        ],
      },
      {
        type: "list",
        id: "l-v2",
        page: 1,
        ordered: true,
        items: [
          { indent: 0, ordered: true, runs: [{ text: "Top item" }] },
          { indent: 2, ordered: false, runs: [{ text: "Nested item" }] },
          // Legacy TextRun[] format must remain backward-compatible
          [{ text: "Legacy flat item" }],
        ],
      },
      {
        type: "table",
        id: "t1",
        page: 2,
        caption: "Table 1: 14-Column Operating Budget",
        summary: "Annual department expenditures across FY23–FY26.",
        header_rows: 1,
        has_row_headers: true,
        force_landscape: true,
        rows: [
          [
            { text: "Department", is_header: true, header_scope: "col" },
            { text: "FY26 Total", is_header: true, header_scope: "col" },
          ],
          [
            { text: "Public Works", is_header: true, header_scope: "row" },
            { text: "$1,450,000", header_scope: "none" },
          ],
        ],
      },
      {
        type: "figure",
        id: "fig-1",
        page: 2,
        image_r2_key: "figures/fig-1.png",
        alt_text: "Bar chart of quarterly budgets",
        needs_human_alt_review: true,
        is_decorative: false,
      },
      {
        type: "form_field",
        id: "ff-1",
        page: 2,
        field_name: "applicant_name",
        label: "Applicant Full Legal Name",
        field_type: "text",
        required: true,
        options: [],
        section: "Applicant Info",
        help_text: "Enter name as shown on government ID.",
        value: null,
      },
    ],
  });

  assert.equal(parsed.orientation, "slides_16_9");
  assert.equal(parsed.document_mode, "web_form");
  assert.equal(parsed.has_toc, true);
  assert.deepEqual(parsed.flagged_pages, [2, 4]);
  assert.equal(parsed.bookmarks?.length, 2);

  // Screen-reader script handles inline math_spoken, ListItem, and FormFieldBlock
  const sr = buildScreenReaderScript(parsed);
  assert.ok(sr.some((line) => line.spoken.includes("E equals m c squared")));
  assert.ok(sr.some((line) => line.role === "Form text" && line.spoken.includes("Applicant Full Legal Name")));
  assert.ok(sr.some((line) => line.spoken.includes("Nested item") && line.spoken.includes("Legacy flat item")));
});

test("assertSlimAst & validateSlimAst reject >500 KB ASTs and base64 data:image/ URIs", () => {
  const validAst: DocumentAST = DocumentASTSchema.parse({
    title: "Slim AST",
    lang: "en",
    blocks: [
      {
        type: "figure",
        id: "fig-ok",
        page: 1,
        image_r2_key: "figures/fig-ok.png",
        image_data_uri: null,
        alt_text: "Chart stored in R2",
      },
    ],
  });
  const okRes = validateSlimAst(validAst);
  assert.equal(okRes.ok, true);

  // Base64 data:image/ URI in FigureBlock -> rejected with AST_BASE64_FORBIDDEN
  const b64Ast: DocumentAST = DocumentASTSchema.parse({
    title: "Bloated Base64 AST",
    lang: "en",
    blocks: [
      {
        type: "figure",
        id: "fig-bad",
        page: 1,
        image_data_uri: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        alt_text: "Inline base64 figure",
      },
    ],
  });
  assert.throws(
    () => assertSlimAst(b64Ast),
    (err: unknown) => err instanceof SlimAstError && err.code === "AST_BASE64_FORBIDDEN"
  );
  const b64Check = validateSlimAst(b64Ast);
  assert.equal(b64Check.ok, false);
  if (!b64Check.ok) assert.equal(b64Check.code, "AST_BASE64_FORBIDDEN");

  // > 500 KB serialized JSON -> rejected with AST_TOO_LARGE
  const hugeText = "A".repeat(MAX_SLIM_AST_BYTES + 2048);
  const hugeAst: DocumentAST = DocumentASTSchema.parse({
    title: "Oversize AST",
    lang: "en",
    blocks: [{ type: "paragraph", id: "p-huge", page: 1, runs: [{ text: hugeText }] }],
  });
  assert.throws(
    () => assertSlimAst(hugeAst),
    (err: unknown) => err instanceof SlimAstError && err.code === "AST_TOO_LARGE"
  );
  const hugeCheck = validateSlimAst(hugeAst);
  assert.equal(hugeCheck.ok, false);
  if (!hugeCheck.ok) assert.equal(hugeCheck.code, "AST_TOO_LARGE");
});

// =============================================================================
// 2. Split-into-Parts (115p -> 3 parts), Boundary Checks, Part 3 Remediate & Refcount Delete
// =============================================================================

test("splitDocumentIntoParts splits 115p doc into 3 parts (1-50, 51-100, 101-115), validates Part 3, and preserves shared source.pdf on delete", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const bucket = new InMemoryR2();
  await seedUser(db, "u-split", "clerk@city.gov");

  const sharedSourceKey = "docs/parent-115/source.pdf";
  const triageJson = JSON.stringify({
    tier: "yellow",
    mode: "large_packet_split",
    can_remediate: true,
    max_pages_per_job: 50,
    headline: "Large 115-Page Packet",
    explanation: "Split into 50-page parts.",
  });

  await seedDocument(db, {
    id: "parent-115",
    userId: "u-split",
    filename: "council-packet.pdf",
    pageCount: 115,
    r2SourceKey: sharedSourceKey,
    triageTier: "yellow",
    triageMode: "large_packet_split",
    triageJson,
  });
  await bucket.put(sharedSourceKey, "%PDF-1.7\n115-PAGE-PACKET\n%%EOF");

  const baseDoc: SplittableDocument = {
    id: "parent-115",
    userId: "u-split",
    anonTokenHash: null,
    filename: "council-packet.pdf",
    fileSizeBytes: 5_000_000,
    pageCount: 115,
    r2SourceKey: sharedSourceKey,
    isScanned: 0,
    isFormPdf: 0,
    detectedLang: "en",
    sourceSha256: "b".repeat(64),
    auditBeforeJson: null,
    triageTier: "yellow",
    triageMode: "large_packet_split",
    triageJson,
    beforeFailedChecks: 42,
    beforeScore: 22,
    parentDocumentId: null,
    ownerRestrictionAck: 0,
    expiresAt: null,
  };

  // Reject <= 50p (400) and > 150p (422) and already-a-child (400)
  const smallRes = await splitDocumentIntoParts(db, { ...baseDoc, pageCount: 50 });
  assert.equal(smallRes.ok, false);
  if (!smallRes.ok) assert.equal(smallRes.status, 400);

  const hugeRes = await splitDocumentIntoParts(db, { ...baseDoc, pageCount: 151 });
  assert.equal(hugeRes.ok, false);
  if (!hugeRes.ok) assert.equal(hugeRes.status, 422);

  const childRes = await splitDocumentIntoParts(db, { ...baseDoc, parentDocumentId: "some-parent" });
  assert.equal(childRes.ok, false);
  if (!childRes.ok) assert.equal(childRes.status, 400);

  // Split 115p -> 3 parts: 1-50 (50p), 51-100 (50p), 101-115 (15p)
  const splitRes = await splitDocumentIntoParts(db, baseDoc);
  assert.equal(splitRes.ok, true);
  if (!splitRes.ok) return;

  assert.equal(splitRes.parentId, "parent-115");
  assert.equal(splitRes.parts.length, 3);
  assert.deepEqual(
    splitRes.parts.map((p) => [p.pageRangeStart, p.pageRangeEnd, p.pageCount]),
    [
      [1, 50, 50],
      [51, 100, 50],
      [101, 115, 15],
    ]
  );
  for (const part of splitRes.parts) {
    assert.equal(part.r2SourceKey, sharedSourceKey);
    assert.equal(part.parentDocumentId, "parent-115");
    assert.equal(part.status, "audited");
  }

  // Validate remediation on Part 3 (pp. 101..115 with pageCount=15)
  const part3Row = await db
    .prepare(
      `SELECT "pageCount", "triageTier", "triageMode", "triageJson", "pageRangeStart", "pageRangeEnd", "ownerRestrictionAck"
       FROM "documents" WHERE "id" = ?`
    )
    .bind(splitRes.parts[2]!.id)
    .first<{
      pageCount: number;
      triageTier: string | null;
      triageMode: string | null;
      triageJson: string | null;
      pageRangeStart: number | null;
      pageRangeEnd: number | null;
      ownerRestrictionAck: number | null;
    }>();
  assert.ok(part3Row);
  const remCheck = validateRemediateRequest(part3Row);
  assert.equal(remCheck.ok, true);
  if (remCheck.ok) {
    assert.equal(remCheck.pageRangeStart, 101);
    assert.equal(remCheck.pageRangeEnd, 115);
    assert.equal(remCheck.selectedPages, 15);
  }

  // Deleting Part 1 MUST preserve shared source.pdf for Parts 2 & 3 (and parent)
  const part1Ref: DeletableDocumentRef = {
    id: splitRes.parts[0]!.id,
    r2SourceKey: sharedSourceKey,
    astR2Key: null,
    outputPdfR2Key: null,
    outputHtmlR2Key: null,
    outputCanvasHtmlR2Key: null,
    outputCertR2Key: null,
  };
  await bucket.put(`docs/${part1Ref.id}/pages/p001.webp`, "RIFF");
  const del1 = await deleteDocumentWithRefcount(db, bucket, part1Ref);
  assert.equal(del1.sourcePreserved, true);
  assert.equal(bucket.store.has(sharedSourceKey), true, "Shared source.pdf must remain for Parts 2 & 3");
  assert.equal(bucket.store.has(`docs/${part1Ref.id}/pages/p001.webp`), false);
});

// =============================================================================
// 3. Atomic 1-Page Preview Lock (Per Document & Per SHA+Caller Across Re-Uploads)
// =============================================================================

test("Atomic 1-page preview lock prevents concurrent/re-upload scraping and keeps D1 previewHtml NULL", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  await seedUser(db, "u-prev", "faculty@uni.edu");
  await seedUser(db, "u-other", "other@uni.edu");

  const sha = "c".repeat(64);
  await seedDocument(db, {
    id: "doc-prev-1",
    userId: "u-prev",
    sourceSha256: sha,
    pageCount: 40,
    previewHtml: "<h1>legacy-should-be-cleared</h1>",
  });

  // 1. Concurrent lock acquisition race: 2 callers request page 2 & page 3 -> only 1 wins
  const [lockA, lockB] = await Promise.all([
    acquirePreviewLock(db, "doc-prev-1", 2),
    acquirePreviewLock(db, "doc-prev-1", 3),
  ]);
  const winners = [lockA, lockB].filter(Boolean);
  assert.equal(winners.length, 1, "Only one concurrent preview lock must succeed");

  const wonPage = lockA ? 2 : 3;
  const r2Key = `docs/doc-prev-1/preview/p${wonPage}.html`;
  await finalizePreviewInDb(db, "doc-prev-1", r2Key, wonPage, JSON.stringify({ is_compliant: true, failed_checks: 0 }));

  // Verify D1 previewHtml is NULL and R2 key is persisted
  const row1 = await db
    .prepare(`SELECT "previewHtml", "previewR2Key", "previewPage", "status" FROM "documents" WHERE "id" = 'doc-prev-1'`)
    .first<{
      previewHtml: string | null;
      previewR2Key: string | null;
      previewPage: number | null;
      status: string;
    }>();
  assert.equal(row1?.previewHtml, null, "D1 previewHtml must stay NULL (stored in R2 instead)");
  assert.equal(row1?.previewR2Key, r2Key);
  assert.equal(row1?.previewPage, wonPage);
  assert.equal(row1?.status, "audited");

  // 2. Re-uploading the SAME PDF (same SHA256) by the SAME user -> locked to cached R2 preview!
  await seedDocument(db, {
    id: "doc-prev-reupload",
    userId: "u-prev",
    sourceSha256: sha,
    pageCount: 40,
  });
  const lookupSameUser = await findExistingPreviewForDocOrCaller(
    db,
    {
      id: "doc-prev-reupload",
      sourceSha256: sha,
      previewR2Key: null,
      previewHtml: null,
      previewPage: null,
      previewVerapdfJson: null,
    },
    { userId: "u-prev", anonTokenHash: null }
  );
  assert.equal(lookupSameUser.status, "cached");
  if (lookupSameUser.status === "cached") {
    assert.equal(lookupSameUser.matchedBySha, true);
    assert.equal(lookupSameUser.previewPage, wonPage);
    assert.equal(lookupSameUser.previewR2Key, r2Key);
  }
  const reuploadRow = await db
    .prepare(`SELECT "previewHtml", "previewR2Key", "previewPage" FROM "documents" WHERE "id" = 'doc-prev-reupload'`)
    .first<{ previewHtml: string | null; previewR2Key: string | null; previewPage: number | null }>();
  assert.equal(reuploadRow?.previewHtml, null);
  assert.equal(reuploadRow?.previewR2Key, r2Key);
  assert.equal(reuploadRow?.previewPage, wonPage);

  // 3. Anonymous caller re-upload with same (sourceSha256, anonTokenHash) is ALSO locked!
  const anonHash = "anon-hash-xyz";
  const anonSha = "d".repeat(64);
  await seedDocument(db, { id: "doc-anon-1", anonTokenHash: anonHash, sourceSha256: anonSha, pageCount: 20 });
  assert.equal(await acquirePreviewLock(db, "doc-anon-1", 4), true);
  await finalizePreviewInDb(db, "doc-anon-1", "docs/doc-anon-1/preview/p4.html", 4, null);

  await seedDocument(db, { id: "doc-anon-2", anonTokenHash: anonHash, sourceSha256: anonSha, pageCount: 20 });
  const lookupAnon = await findExistingPreviewForDocOrCaller(
    db,
    {
      id: "doc-anon-2",
      sourceSha256: anonSha,
      previewR2Key: null,
      previewHtml: null,
      previewPage: null,
      previewVerapdfJson: null,
    },
    { userId: null, anonTokenHash: anonHash }
  );
  assert.equal(lookupAnon.status, "cached");
  if (lookupAnon.status === "cached") {
    assert.equal(lookupAnon.matchedBySha, true);
    assert.equal(lookupAnon.previewPage, 4);
  }

  // 4. Different user with same SHA is NOT blocked, and failure releases lock cleanly
  await seedDocument(db, { id: "doc-other-user", userId: "u-other", sourceSha256: sha, pageCount: 40 });
  const lookupOther = await findExistingPreviewForDocOrCaller(
    db,
    {
      id: "doc-other-user",
      sourceSha256: sha,
      previewR2Key: null,
      previewHtml: null,
      previewPage: null,
      previewVerapdfJson: null,
    },
    { userId: "u-other", anonTokenHash: null }
  );
  assert.equal(lookupOther.status, "none");

  assert.equal(await acquirePreviewLock(db, "doc-other-user", 5), true);
  await releasePreviewLockOnFailure(db, "doc-other-user", 5);
  assert.equal(await acquirePreviewLock(db, "doc-other-user", 6), true);
});

// =============================================================================
// 4. Async /compile Lock, processEngineCallback & Stale Compiling Reaper
// =============================================================================

test("Async compile lock, processEngineCallback (extract/compile/fail refund vs post-verified 0-refund) & reapStaleJobs", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  await seedUser(db, "u-comp", "dean@uni.edu");
  await grantCreditsIdempotent(db, {
    userId: "u-comp",
    pages: 100,
    planCode: "department",
    dodoPaymentId: "pay_comp_1",
  });

  // Verify compile/route.ts returns 202 Accepted and dispatches to Heavy Lane /jobs/compile
  const compileRouteSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/documents/[id]/compile/route.ts"),
    "utf8"
  );
  assert.ok(compileRouteSrc.includes('"/jobs/compile"'), "compile route must dispatch to /jobs/compile");
  assert.ok(compileRouteSrc.includes("status: 202"), "compile route must return 202 Accepted");
  assert.ok(compileRouteSrc.includes('WHERE "id" = ? AND "status" != \'compiling\''), "compile route must enforce atomic compiling lock");

  // --- Scenario A: Initial extract -> compile_failed BEFORE first verification => auto-refund! ---
  await seedDocument(db, { id: "doc-fail-init", userId: "u-comp", pageCount: 10, status: "audited" });
  const dA = await debitPageCredits(db, "u-comp", "doc-fail-init", 10, { astKey: "docs/doc-fail-init/ast.json" });
  assert.equal(dA.success, true);
  assert.equal(dA.remainingCredits, 90);

  // extract_complete -> status='review'
  const cbExt = await processEngineCallback(db, {
    document_id: "doc-fail-init",
    event: "extract_complete",
    ast_r2_key: "ast.json",
    pages_processed: 10,
    word_recall_min: 0.985,
    detected_lang: "es",
    is_scanned: false,
    is_form_pdf: true,
  });
  assert.equal(cbExt.status, 200);
  const afterExt = await db
    .prepare(`SELECT "status", "astR2Key", "pagesProcessed", "detectedLang", "isFormPdf" FROM "documents" WHERE "id" = 'doc-fail-init'`)
    .first<{ status: string; astR2Key: string; pagesProcessed: number; detectedLang: string; isFormPdf: number }>();
  assert.equal(afterExt?.status, "review");
  assert.equal(afterExt?.astR2Key, "docs/doc-fail-init/ast.json");
  assert.equal(afterExt?.pagesProcessed, 10);
  assert.equal(afterExt?.detectedLang, "es");
  assert.equal(afterExt?.isFormPdf, 1);

  // Atomic compiling lock (simulate double-click): 1st wins, 2nd sees changes=0 -> 409
  const [cLock1, cLock2] = await Promise.all([
    db.prepare(`UPDATE "documents" SET "status" = 'compiling' WHERE "id" = 'doc-fail-init' AND "status" != 'compiling'`).run(),
    db.prepare(`UPDATE "documents" SET "status" = 'compiling' WHERE "id" = 'doc-fail-init' AND "status" != 'compiling'`).run(),
  ]);
  assert.equal((cLock1.meta.changes ?? 0) + (cLock2.meta.changes ?? 0), 1, "Only 1 concurrent compile lock may succeed");

  // compile_failed before firstVerifiedAt -> status='failed' + full 10-page refund!
  const cbFailInit = await processEngineCallback(db, {
    document_id: "doc-fail-init",
    event: "compile_failed",
    error: "veraPDF gate failed with 2 checks",
  });
  assert.equal(cbFailInit.status, 200);
  assert.equal(cbFailInit.body.status, "failed");
  assert.equal(cbFailInit.body.refunded, true);
  assert.equal((await ensureWallet(db, "u-comp")).pageCredits, 100);

  // --- Scenario B: compile_complete -> sets firstVerifiedAt -> later compile_failed => 0 refund & preserved keys! ---
  await seedDocument(db, { id: "doc-verified", userId: "u-comp", pageCount: 20, status: "audited" });
  const dB = await debitPageCredits(db, "u-comp", "doc-verified", 20, { astKey: "docs/doc-verified/ast.json" });
  assert.equal(dB.success, true);
  assert.equal(dB.remainingCredits, 80);

  const cbComp = await processEngineCallback(db, {
    document_id: "doc-verified",
    event: "compile_complete",
    output_version: 1,
    repair_pass_used: false,
    verapdf_after: { is_compliant: true, failed_checks: 0, passed_checks: 140 },
    output_keys: {
      pdf: "outputs/v1/accessible.pdf",
      html: "outputs/v1/accessible.html",
      canvas_html: "outputs/v1/canvas-snippet.html",
      web_form: "outputs/v1/web-form.html",
      certificate: "outputs/v1/compliance-certificate.pdf",
      zip: "outputs/v1/bundle.zip",
    },
  });
  assert.equal(cbComp.status, 200);
  assert.equal(cbComp.body.status, "verified");

  const verRow = await db
    .prepare(
      `SELECT "status", "outputVersion", "firstVerifiedAt",
              "outputPdfR2Key", "outputHtmlR2Key", "outputCanvasHtmlR2Key",
              "outputWebFormR2Key", "outputCertR2Key", "outputZipR2Key"
       FROM "documents" WHERE "id" = 'doc-verified'`
    )
    .first<{
      status: string;
      outputVersion: number;
      firstVerifiedAt: string | null;
      outputPdfR2Key: string | null;
      outputHtmlR2Key: string | null;
      outputCanvasHtmlR2Key: string | null;
      outputWebFormR2Key: string | null;
      outputCertR2Key: string | null;
      outputZipR2Key: string | null;
    }>();
  assert.equal(verRow?.status, "verified");
  assert.equal(verRow?.outputVersion, 1);
  assert.ok(verRow?.firstVerifiedAt);
  assert.equal(verRow?.outputPdfR2Key, "docs/doc-verified/outputs/v1/accessible.pdf");
  assert.equal(verRow?.outputWebFormR2Key, "docs/doc-verified/outputs/v1/web-form.html");
  assert.equal(verRow?.outputZipR2Key, "docs/doc-verified/outputs/v1/bundle.zip");

  // Now simulate user re-compiling after edits -> compile_failed -> MUST keep verified outputs & 0 refund!
  await db.prepare(`UPDATE "documents" SET "status" = 'compiling' WHERE "id" = 'doc-verified'`).run();
  const cbFailPost = await processEngineCallback(db, {
    document_id: "doc-verified",
    event: "compile_failed",
    error: "User edited invalid syntax",
  });
  assert.equal(cbFailPost.status, 200);
  assert.equal(cbFailPost.body.status, "verified");
  assert.equal(cbFailPost.body.refunded, false);
  assert.equal((await ensureWallet(db, "u-comp")).pageCredits, 80, "Zero refund after firstVerifiedAt");

  const afterPostFail = await db
    .prepare(`SELECT "status", "outputPdfR2Key", "outputZipR2Key", "errorMessage" FROM "documents" WHERE "id" = 'doc-verified'`)
    .first<{ status: string; outputPdfR2Key: string | null; outputZipR2Key: string | null; errorMessage: string | null }>();
  assert.equal(afterPostFail?.status, "verified");
  assert.equal(afterPostFail?.outputPdfR2Key, "docs/doc-verified/outputs/v1/accessible.pdf");
  assert.equal(afterPostFail?.outputZipR2Key, "docs/doc-verified/outputs/v1/bundle.zip");
  assert.match(afterPostFail?.errorMessage || "", /User edited invalid syntax/);

  // --- Scenario C: reapStaleJobs on stuck `compiling` (>10m): initial refunded vs post-verified 0-refund ---
  const staleTs = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  await seedDocument(db, { id: "doc-stale-init", userId: "u-comp", pageCount: 15, status: "audited" });
  const dC = await debitPageCredits(db, "u-comp", "doc-stale-init", 15);
  assert.equal(dC.success, true);
  assert.equal((await ensureWallet(db, "u-comp")).pageCredits, 65);
  await db
    .prepare(`UPDATE "documents" SET "status" = 'compiling', "updatedAt" = ? WHERE "id" = 'doc-stale-init'`)
    .bind(staleTs)
    .run();

  // Also make already-verified doc-verified stuck in compiling >10m
  await db
    .prepare(`UPDATE "documents" SET "status" = 'compiling', "updatedAt" = ? WHERE "id" = 'doc-verified'`)
    .bind(staleTs)
    .run();

  const reaped = await reapStaleJobs(db);
  assert.equal(reaped.reaped, 2);
  assert.equal(reaped.refunded, 1, "Only the unverified stale compiling job may be refunded");
  assert.equal((await ensureWallet(db, "u-comp")).pageCredits, 80);

  const staleInitRow = await db
    .prepare(`SELECT "status", "creditsRefunded" FROM "documents" WHERE "id" = 'doc-stale-init'`)
    .first<{ status: string; creditsRefunded: number }>();
  assert.equal(staleInitRow?.status, "failed");
  assert.equal(staleInitRow?.creditsRefunded, 1);

  const staleVerRow = await db
    .prepare(`SELECT "status", "creditsRefunded" FROM "documents" WHERE "id" = 'doc-verified'`)
    .first<{ status: string; creditsRefunded: number }>();
  assert.equal(staleVerRow?.status, "verified");
  assert.equal(staleVerRow?.creditsRefunded, 0);
});
