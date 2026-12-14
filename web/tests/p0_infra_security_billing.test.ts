import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { AppBindings, D1Like, R2BucketLike, R2ObjectLike } from "../src/lib/cf/bindings.ts";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import {
  buildSignedInternalR2Url,
  buildSignedPrefixR2Url,
  getR2SigningSecret,
  mintSignedR2Token,
  verifyR2Token,
  verifySignedR2Token,
} from "../src/lib/a11y/r2-signed.ts";
import { handleInternalR2 } from "../src/lib/a11y/r2-handler.ts";
import {
  debitPageCredits,
  ensureWallet,
  grantCreditsIdempotent,
  refundPageCredits,
} from "../src/lib/accounts/credits.ts";
import { processDodoWebhookEvent } from "../src/lib/accounts/dodo-webhook.ts";
import {
  AGENCY_SUBSCRIPTION,
  LEGACY_PACK_6000_CODE,
  PACKS,
  PAGE_PRODUCT_ENV,
  PER_PAGE_CODE,
  getPack,
} from "../src/data/plans.ts";
import { validateRemediateRequest } from "../src/lib/a11y/remediate-guard.ts";
import {
  INLINE_HTML_SANDBOX_CSP,
  buildDownloadHeaders,
  resolveDownloadFormat,
} from "../src/lib/a11y/download-headers.ts";
import {
  deleteDocumentWithRefcount,
  type DeletableDocumentRef,
} from "../src/lib/a11y/storage-cleanup.ts";
import {
  RETENTION_DAYS,
  purgeExpiredDocuments,
  reapStaleJobs,
} from "../src/lib/a11y/maintenance.ts";
import {
  auditPdf,
  callPdfEngine,
  shardForEngineCall,
} from "../src/lib/a11y/engine-client.ts";
import { authorizeDocumentAccess, listUserDocuments } from "../src/lib/a11y/documents.ts";
import { isLocalHostname, redirectHttpToHttps } from "../src/lib/cf/https-redirect.ts";

// -----------------------------------------------------------------------------
// In-Memory Spy R2 Bucket (tracks putCalls, supports paginated list with tiny page size)
// -----------------------------------------------------------------------------

interface StoredR2Item {
  bytes: Uint8Array;
  contentType?: string;
}

class SpyR2Bucket implements R2BucketLike {
  readonly store = new Map<string, StoredR2Item>();
  putCalls = 0;
  deleteCalls: string[][] = [];
  listPageLimitOverride: number | null = null;

  async put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown> {
    this.putCalls += 1;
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
        const { value: chunk, done } = await reader.read();
        if (done) break;
        if (chunk) {
          chunks.push(chunk);
          total += chunk.byteLength;
        }
      }
      bytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        bytes.set(c, off);
        off += c.byteLength;
      }
    }
    this.store.set(key, { bytes, contentType: options?.httpMetadata?.contentType });
    return { key, size: bytes.byteLength };
  }

  async get(key: string): Promise<R2ObjectLike | null> {
    const item = this.store.get(key);
    if (!item) return null;
    const copy = item.bytes;
    return {
      key,
      size: copy.byteLength,
      httpMetadata: item.contentType ? { contentType: item.contentType } : undefined,
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(copy);
          controller.close();
        },
      }),
      async arrayBuffer() {
        return copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength) as ArrayBuffer;
      },
      async text() {
        return new TextDecoder().decode(copy);
      },
    };
  }

  async head(key: string): Promise<{ key: string; size: number } | null> {
    const item = this.store.get(key);
    return item ? { key, size: item.bytes.byteLength } : null;
  }

  async delete(keys: string | string[]): Promise<void> {
    const arr = Array.isArray(keys) ? keys : [keys];
    this.deleteCalls.push(arr);
    for (const k of arr) {
      this.store.delete(k);
    }
  }

  async list(options?: {
    prefix?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{ objects: Array<{ key: string }>; truncated?: boolean; cursor?: string }> {
    const prefix = options?.prefix ?? "";
    const allKeys = Array.from(this.store.keys())
      .filter((k) => k.startsWith(prefix))
      .sort();
    const afterCursor = options?.cursor
      ? allKeys.filter((k) => k > options.cursor!)
      : allKeys;
    const effectiveLimit = this.listPageLimitOverride ?? options?.limit ?? 1000;
    const page = afterCursor.slice(0, effectiveLimit);
    const truncated = afterCursor.length > effectiveLimit;
    return {
      objects: page.map((key) => ({ key })),
      truncated,
      cursor: truncated ? page[page.length - 1] : undefined,
    };
  }
}

function makeChunkedStream(bytes: Uint8Array, chunkSize: number): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      const next = bytes.subarray(offset, Math.min(bytes.byteLength, offset + chunkSize));
      offset += next.byteLength;
      controller.enqueue(next);
    },
  });
}

function makePutRequest(url: string, body: Uint8Array | ReadableStream<Uint8Array>, headers: Record<string, string>) {
  return new Request(url, {
    method: "PUT",
    headers,
    body: body as BodyInit,
    // @ts-expect-error Node fetch requires duplex='half' when body is a ReadableStream
    duplex: "half",
  });
}

async function withEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    prev[key] = process.env[key];
    const val = overrides[key];
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
  try {
    await fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (prev[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev[key];
      }
    }
  }
}

async function seedUserAndDoc(
  db: D1Like,
  userId: string,
  email: string,
  docId: string,
  opts: {
    pageCount?: number;
    r2SourceKey?: string;
    status?: string;
    triageTier?: string | null;
    triageMode?: string | null;
    triageJson?: string | null;
  } = {}
) {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
       VALUES (?, 'QA User', ?, 1, ?, ?)`
    )
    .bind(userId, email, now, now)
    .run();

  await db
    .prepare(
      `INSERT INTO "documents"
       ("id", "userId", "filename", "pageCount", "r2SourceKey", "status",
        "triageTier", "triageMode", "triageJson", "createdAt", "updatedAt")
       VALUES (?, ?, 'test.pdf', ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      docId,
      userId,
      opts.pageCount ?? 10,
      opts.r2SourceKey ?? `docs/${docId}/source.pdf`,
      opts.status ?? "audited",
      opts.triageTier ?? "green",
      opts.triageMode ?? "standard_rebuild",
      opts.triageJson ?? null,
      now,
      now
    )
    .run();
}

// =============================================================================
// 1. handleInternalR2: Streaming PUT, 512B Offset %PDF-, 400/411/413/403, Prefix Isolation
// =============================================================================

test("handleInternalR2 accepts ISO 32000-1 512-byte offset %PDF- (single & multi-chunk) and streams GET", async () => {
  const bucket = new SpyR2Bucket();
  const origin = "https://a11ypdf.test";
  const key = "docs/doc-offset-1/source.pdf";
  const putUrl = buildSignedInternalR2Url(origin, key, "put", 300, 1024 * 1024);
  const getUrl = buildSignedInternalR2Url(origin, key, "get", 300);

  // Build exact 512-byte non-PDF leading header followed by %PDF-1.7 payload
  const leading = new Uint8Array(512).fill(0x58); // 'X' * 512
  const pdfTail = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
  const payload = new Uint8Array(leading.byteLength + pdfTail.byteLength);
  payload.set(leading, 0);
  payload.set(pdfTail, 512);

  // Multi-chunk stream (128-byte chunks so %PDF- arrives in chunk #5 within first 1,024B)
  const req = makePutRequest(putUrl, makeChunkedStream(payload, 128), {
    "content-length": String(payload.byteLength),
    "content-type": "application/pdf",
  });

  const res = await handleInternalR2(req, bucket);
  assert.equal(res.status, 200);
  assert.equal(bucket.putCalls, 1);

  // Verify GET streams exact bytes back
  const getRes = await handleInternalR2(new Request(getUrl, { method: "GET" }), bucket);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get("content-type"), "application/pdf");
  const got = new Uint8Array(await getRes.arrayBuffer());
  assert.deepEqual(got, payload);
});

test("handleInternalR2 rejects non-PDF BEFORE calling bucket.put() (putCalls === 0)", async () => {
  const bucket = new SpyR2Bucket();
  const origin = "https://a11ypdf.test";
  const putUrl = buildSignedInternalR2Url(origin, "docs/doc-nonpdf/source.pdf", "put", 300, 1024 * 1024);

  // Case A: HTML disguised as PDF
  const htmlBytes = new TextEncoder().encode("<html><body><script>alert(1)</script></body></html>");
  const resHtml = await handleInternalR2(
    makePutRequest(putUrl, makeChunkedStream(htmlBytes, 16), {
      "content-length": String(htmlBytes.byteLength),
      "content-type": "application/pdf",
    }),
    bucket
  );
  assert.equal(resHtml.status, 400);
  assert.equal(bucket.putCalls, 0, "bucket.put() MUST NOT be called when %PDF- header is absent");

  // Case B: %PDF- placed at offset 1025 (beyond ISO 32000-1 1,024-byte window)
  const beyond = new Uint8Array(1040).fill(0x41);
  beyond.set(new TextEncoder().encode("%PDF-1.7"), 1025);
  const resBeyond = await handleInternalR2(
    makePutRequest(putUrl, makeChunkedStream(beyond, 256), {
      "content-length": String(beyond.byteLength),
    }),
    bucket
  );
  assert.equal(resBeyond.status, 400);
  assert.equal(bucket.putCalls, 0, "bucket.put() MUST NOT be called when %PDF- is past byte 1024");
});

test("handleInternalR2 enforces 411 missing Content-Length, 413 oversize, 403 traversal & strict docId prefix scoping", async () => {
  const bucket = new SpyR2Bucket();
  const origin = "https://a11ypdf.test";
  const pdfBytes = new TextEncoder().encode("%PDF-1.7\n%%EOF\n");

  const putUrl = buildSignedInternalR2Url(origin, "docs/doc-sec-1/source.pdf", "put", 300, 100);

  // 1. Missing Content-Length -> 411
  const res411Missing = await handleInternalR2(
    makePutRequest(putUrl, makeChunkedStream(pdfBytes, 16), {
      "content-type": "application/pdf",
    }),
    bucket
  );
  assert.equal(res411Missing.status, 411);
  assert.equal(bucket.putCalls, 0);

  // Non-integer / zero Content-Length -> 411
  const res411Zero = await handleInternalR2(
    makePutRequest(putUrl, makeChunkedStream(pdfBytes, 16), {
      "content-length": "0",
    }),
    bucket
  );
  assert.equal(res411Zero.status, 411);

  // 2. Oversize Content-Length (> maxBytes=100) -> 413
  const big = new Uint8Array(150);
  big.set(pdfBytes, 0);
  const res413 = await handleInternalR2(
    makePutRequest(putUrl, makeChunkedStream(big, 64), {
      "content-length": String(big.byteLength),
    }),
    bucket
  );
  assert.equal(res413.status, 413);
  assert.equal(bucket.putCalls, 0);

  // 3. Prefix token strictly scoped to ONE docId + path traversal '..' blocked -> 403
  const putPrefixUrl = buildSignedPrefixR2Url(origin, "doc-alpha", "put_prefix", 300, 1024 * 1024);
  const getPrefixUrl = buildSignedPrefixR2Url(origin, "doc-alpha", "get_prefix", 300, 1024 * 1024);
  const webpBytes = new TextEncoder().encode("RIFF0000WEBPdata");

  // Traversal attempts & disallowed subkeys -> 403
  const forbiddenSubkeys = [
    "../doc-beta/source.pdf",
    "pages/../../doc-beta/ast.json",
    "..\\doc-beta\\source.pdf",
    "/etc/passwd",
    "docs/doc-beta/source.pdf",
    "figures/evil.svg",
    "scripts/shell.js",
  ];
  for (const bad of forbiddenSubkeys) {
    const badRes = await handleInternalR2(
      makePutRequest(`${putPrefixUrl}&subkey=${encodeURIComponent(bad)}`, makeChunkedStream(webpBytes, 16), {
        "content-length": String(webpBytes.byteLength),
      }),
      bucket
    );
    assert.equal(badRes.status, 403, `Expected 403 for forbidden subkey: ${bad}`);
  }
  assert.equal(bucket.putCalls, 0);

  // Exact-key token cannot be hijacked via &subkey=
  const exactHijack = await handleInternalR2(
    makePutRequest(`${putUrl}&subkey=pages/p001.webp`, makeChunkedStream(webpBytes, 16), {
      "content-length": String(webpBytes.byteLength),
    }),
    bucket
  );
  assert.equal(exactHijack.status, 403);

  // Allowed subkey under doc-alpha succeeds cleanly
  const okPut = await handleInternalR2(
    makePutRequest(`${putPrefixUrl}&subkey=${encodeURIComponent("pages/p001.webp")}`, makeChunkedStream(webpBytes, 16), {
      "content-length": String(webpBytes.byteLength),
      "content-type": "image/webp",
    }),
    bucket
  );
  assert.equal(okPut.status, 200);
  assert.equal(bucket.store.has("docs/doc-alpha/pages/p001.webp"), true);

  // put_prefix token cannot be used for GET -> 403
  const wrongMethod = await handleInternalR2(
    new Request(`${putPrefixUrl}&subkey=${encodeURIComponent("pages/p001.webp")}`, { method: "GET" }),
    bucket
  );
  assert.equal(wrongMethod.status, 403);

  // get_prefix token reads doc-alpha/pages/p001.webp -> 200, cannot escape to doc-beta -> 403
  const okGet = await handleInternalR2(
    new Request(`${getPrefixUrl}&subkey=${encodeURIComponent("pages/p001.webp")}`, { method: "GET" }),
    bucket
  );
  assert.equal(okGet.status, 200);
  const escapeGet = await handleInternalR2(
    new Request(`${getPrefixUrl}&subkey=${encodeURIComponent("../doc-beta/pages/p001.webp")}`, { method: "GET" }),
    bucket
  );
  assert.equal(escapeGet.status, 403);

  // Token minting itself rejects traversal prefixes
  assert.throws(() =>
    mintSignedR2Token({ op: "put_prefix", prefix: "docs/../evil/", exp: Math.floor(Date.now() / 1000) + 60 })
  );
  assert.throws(() => buildSignedPrefixR2Url(origin, "../doc-beta", "put_prefix"));
});

// =============================================================================
// 2. Fail-Closed Production Secrets & Fast/Heavy Engine Lane Routing
// =============================================================================

test("Production runtime fails closed when signing / auth / engine secrets are missing", async () => {
  await withEnv(
    {
      NODE_ENV: "production",
      ENVIRONMENT: "production",
      ENGINE_SHARED_SECRET: undefined,
      BETTER_AUTH_SECRET: undefined,
    },
    async () => {
      assert.throws(() => getR2SigningSecret(), /Fail-closed security error/);
      assert.throws(() => verifySignedR2Token("abc.def", "get"), /Fail-closed security error/);
      assert.throws(() => verifyR2Token("docs/d1/source.pdf", "get", "9999999999", "sig"), /Fail-closed security error/);

      // handleInternalR2 returns HTTP 500 rather than falling back to hardcoded dev secret
      const bucket = new SpyR2Bucket();
      const res = await handleInternalR2(
        new Request("https://a11ypdf.test/api/internal/r2?token=forged.sig", { method: "GET" }),
        bucket,
        { NODE_ENV: "production", ENVIRONMENT: "production" }
      );
      assert.equal(res.status, 500);

      // engine-client callPdfEngine throws in production when ENGINE_SHARED_SECRET is missing
      const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
      const bindings: AppBindings = { db, bucket };
      await assert.rejects(
        () => callPdfEngine(bindings, "/audit", { document_id: "d1" }),
        /Fail-closed security error/
      );
    }
  );
});

test("engine-client routes Fast Lane (/audit) vs Heavy Lane (/jobs/*) and retries 503 cold starts", async () => {
  const fastShards = new Set<string>();
  const heavyShards = new Set<string>();
  for (let i = 0; i < 20; i++) {
    fastShards.add(shardForEngineCall("/audit", `doc-${i}`));
    heavyShards.add(shardForEngineCall("/jobs/extract", `doc-${i}`));
    heavyShards.add(shardForEngineCall("/jobs/compile", `doc-${i}`));
  }
  for (const s of fastShards) assert.match(s, /^audit-[01]$/);
  for (const s of heavyShards) assert.match(s, /^worker-[012]$/);

  let attempts = 0;
  let seenShard = "";
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const bindings: AppBindings = {
    db,
    bucket: new SpyR2Bucket(),
    pdfEngine: {
      async fetch(input: RequestInfo | URL) {
        attempts += 1;
        if (input instanceof Request) {
          seenShard = input.headers.get("x-engine-shard") || "";
        }
        if (attempts <= 2) {
          return new Response("Container warming up", { status: 503 });
        }
        return Response.json({
          page_count: 1,
          file_size_bytes: 123,
          sha256: "a".repeat(64),
          is_encrypted: false,
          is_scanned: false,
          scanned_pages: 0,
          is_form_pdf: false,
          is_tagged: false,
          has_title: false,
          has_lang: false,
          image_count: 0,
          score_0_100: 25,
          verapdf: {
            engine: "veraPDF",
            profile: "PDF/UA-1 (ISO 14289-1)",
            is_compliant: false,
            passed_rules: 0,
            failed_rules_count: 1,
            passed_checks: 0,
            failed_checks: 1,
            failed_rules: [],
          },
          canvas_ally_checks: [],
          warnings: [],
        });
      },
    },
  };

  const rep = await auditPdf(
    bindings,
    { document_id: "doc-retry-1", source_url: "https://a11ypdf.test/x", filename: "x.pdf" },
    { retryDelaysMs: [5, 5], timeoutMs: 5_000 }
  );
  assert.equal(attempts, 3, "Expected 2 retries on 503 before succeeding on attempt 3");
  assert.match(seenShard, /^audit-[01]$/);
  assert.equal(rep.page_count, 1);
});

// =============================================================================
// 3. Atomic Lock-First Double-Debit Race & Post-Verified Refund Guard
// =============================================================================

test("Atomic lock-first double-debit race: 2 concurrent calls yield exactly 1 debit & overdraft reverts cleanly", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  await seedUserAndDoc(db, "u-race", "race@uni.edu", "doc-race", { pageCount: 15 });
  await grantCreditsIdempotent(db, {
    userId: "u-race",
    pages: 100,
    planCode: "starter",
    dodoPaymentId: "pay_race_1",
  });

  // Wrap DB with a barrier after the first SELECT on "documents" to guarantee BOTH
  // concurrent callers read status='audited', creditsCharged=0 BEFORE either runs UPDATE!
  let selectBarrierCount = 0;
  let releaseBarrier!: () => void;
  const barrierPromise = new Promise<void>((resolve) => {
    releaseBarrier = resolve;
  });

  const racingDb: D1Like = {
    prepare(query: string) {
      const stmt = db.prepare(query);
      if (query.includes('FROM "documents" WHERE "id" = ?')) {
        return {
          bind(...values: unknown[]) {
            const bound = stmt.bind(...values);
            return {
              ...bound,
              async first<T = Record<string, unknown>>() {
                const row = await bound.first<T>();
                selectBarrierCount += 1;
                if (selectBarrierCount === 2) {
                  releaseBarrier();
                } else {
                  await barrierPromise;
                }
                return row;
              },
            };
          },
          first: stmt.first.bind(stmt),
          all: stmt.all.bind(stmt),
          run: stmt.run.bind(stmt),
        };
      }
      return stmt;
    },
    batch: db.batch.bind(db),
  };

  const [r1, r2] = await Promise.all([
    debitPageCredits(racingDb, "u-race", "doc-race", 15, { astKey: "docs/doc-race/ast.json" }),
    debitPageCredits(racingDb, "u-race", "doc-race", 15, { astKey: "docs/doc-race/ast.json" }),
  ]);

  const winners = [r1, r2].filter((r) => r.success && r.debited);
  const conflicts = [r1, r2].filter((r) => !r.success && r.conflict);
  assert.equal(winners.length, 1, "Exactly one concurrent caller must win the atomic lock");
  assert.equal(conflicts.length, 1, "Second concurrent caller must receive conflict=true");

  // Wallet must be debited ONCE (100 - 15 = 85, NOT 70!)
  const wallet = await ensureWallet(db, "u-race");
  assert.equal(wallet.pageCredits, 85);

  const ledgerCount = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM "credit_ledger" WHERE "documentId" = 'doc-race' AND "reason" = 'remediation_debit'`)
    .first<{ cnt: number }>();
  assert.equal(Number(ledgerCount?.cnt ?? 0), 1);

  // Overdraft on a second doc must revert document row back to 'audited' & creditsCharged=0
  await seedUserAndDoc(db, "u-race", "race@uni.edu", "doc-overdraft", { pageCount: 200 });
  const overRes = await debitPageCredits(db, "u-race", "doc-overdraft", 90);
  assert.equal(overRes.success, false);
  assert.equal(overRes.remainingCredits, 85);
  const revertedDoc = await db
    .prepare(`SELECT "status", "creditsCharged" FROM "documents" WHERE "id" = 'doc-overdraft'`)
    .first<{ status: string; creditsCharged: number }>();
  assert.equal(revertedDoc?.status, "audited");
  assert.equal(revertedDoc?.creditsCharged, 0);

  // Post-verified refund exploit guard: once firstVerifiedAt is set, refund & stale reaper grant 0 refund
  const now = new Date().toISOString();
  const oldTs = new Date(Date.now() - 25 * 60 * 1000).toISOString();
  await db
    .prepare(
      `UPDATE "documents"
       SET "status" = 'compiling', "firstVerifiedAt" = ?, "updatedAt" = ?
       WHERE "id" = 'doc-race'`
    )
    .bind(now, oldTs)
    .run();

  const refundAttempt = await refundPageCredits(db, "doc-race", "post-verify exploit attempt");
  assert.equal(refundAttempt.refunded, false);

  const reaped = await reapStaleJobs(db);
  assert.equal(reaped.reaped, 1);
  assert.equal(reaped.refunded, 0);
  assert.equal((await ensureWallet(db, "u-race")).pageCredits, 85);
  const docAfterReap = await db
    .prepare(`SELECT "status" FROM "documents" WHERE "id" = 'doc-race'`)
    .first<{ status: string }>();
  assert.equal(docAfterReap?.status, "verified");
});

// =============================================================================
// 4. Dodo Webhook: packs, Agency monthly subscription (zero double-grant) & legacy compat
// =============================================================================

test("Dodo payment.succeeded grants packs & Agency monthly exactly ONCE; subscription events sync tier without double-granting", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  await seedUserAndDoc(db, "u-pack", "pack@city.gov", "doc-pack");

  // 1. All 4 packs fit cleanly under standard $1,000 P-card caps; Agency is $49/mo for 200p ($0.245/p).
  assert.equal(getPack("pages_30000"), null);
  assert.equal(getPack("pages_6000"), null);
  assert.equal(getPack("pages_5000")?.priceUsd, 899);
  assert.ok(PACKS.length === 4 && PACKS.every((p) => p.priceUsd < 1000));
  assert.equal(AGENCY_SUBSCRIPTION.priceUsd, 49);
  assert.equal(AGENCY_SUBSCRIPTION.pagesPerMonth, 200);
  // Monotonic per-page pricing: Starter ($0.40) > Pro ($0.30) > Agency ($0.245) > Office ($0.233) > Dept ($0.18)
  const rates = [
    getPack("pages_60")!.perPageUsd,
    getPack("pages_300")!.perPageUsd,
    AGENCY_SUBSCRIPTION.perPageUsd,
    getPack("pages_1500")!.perPageUsd,
    getPack("pages_5000")!.perPageUsd,
  ];
  for (let i = 1; i < rates.length; i++) {
    assert.ok(rates[i]! < rates[i - 1]!, `Expected monotonic per-page pricing: ${rates.join(" > ")}`);
  }

  // 2. A pack, named in the checkout metadata, grants its pages once; a replay grants nothing.
  const packData = {
    payment_id: "pay_dodo_pack_001",
    metadata: { user_id: "u-pack", plan_code: "pages_300" },
    customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
  };
  const packPages = getPack("pages_300")!.pages;
  const rPay1 = await processDodoWebhookEvent(db, { type: "payment.succeeded", data: packData });
  assert.equal(rPay1.status, 200);
  assert.equal(rPay1.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, packPages);
  const rReplay = await processDodoWebhookEvent(db, { type: "payment.succeeded", data: packData });
  assert.equal(rReplay.body.granted, false);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, packPages);

  // 3. New Department pack (pages_5000) grants 5,000 pages once.
  const rDept = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: {
      payment_id: "pay_dodo_dept_5000",
      metadata: { user_id: "u-pack", plan_code: "pages_5000" },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rDept.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, packPages + 5000);

  // 4. Legacy in-flight webhooks (retired 6,000-page pack and per-page checkout) still settle cleanly.
  const legacyPack = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: {
      payment_id: "pay_dodo_legacy_6000",
      metadata: { user_id: "u-pack", plan_code: LEGACY_PACK_6000_CODE },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(legacyPack.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, packPages + 5000 + 6000);

  const perPage = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: {
      payment_id: "pay_dodo_pages_002",
      metadata: { user_id: "u-pack", plan_code: PER_PAGE_CODE, pages: "12" },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(perPage.body.granted, true);
  const prevPageProduct = process.env[PAGE_PRODUCT_ENV];
  process.env[PAGE_PRODUCT_ENV] = "pdt_test_single_page";
  try {
    const perPageCart = await processDodoWebhookEvent(db, {
      type: "payment.succeeded",
      data: {
        payment_id: "pay_dodo_pages_cart_002b",
        product_cart: [{ product_id: "pdt_test_single_page", quantity: 14 }],
        metadata: { user_id: "u-pack", plan_code: PER_PAGE_CODE, pages: "99" },
        customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
      },
    });
    assert.equal(perPageCart.body.granted, true);
  } finally {
    if (prevPageProduct === undefined) delete process.env[PAGE_PRODUCT_ENV];
    else process.env[PAGE_PRODUCT_ENV] = prevPageProduct;
  }
  const balanceBeforeAgency = (await ensureWallet(db, "u-pack")).pageCredits;
  assert.equal(balanceBeforeAgency, packPages + 5000 + 6000 + 26);

  // 5. Agency monthly subscription: payment.succeeded grants 200 pages once; subscription.active /
  //    subscription.renewed sync planTier & dodoSubscriptionId WITHOUT double-granting credits.
  const rAgencyPay1 = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: {
      payment_id: "pay_dodo_agency_m1",
      subscription_id: "sub_dodo_agency_001",
      metadata: { user_id: "u-pack", plan_code: AGENCY_SUBSCRIPTION.code },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rAgencyPay1.status, 200);
  assert.equal(rAgencyPay1.body.granted, true);
  let wallet = await ensureWallet(db, "u-pack");
  assert.equal(wallet.pageCredits, balanceBeforeAgency + 200);
  assert.equal(wallet.planTier, AGENCY_SUBSCRIPTION.code);
  assert.equal(wallet.dodoSubscriptionId, "sub_dodo_agency_001");

  // subscription.active & subscription.renewed arrive for the same cycle -> ZERO extra credits!
  const rSubActive = await processDodoWebhookEvent(db, {
    type: "subscription.active",
    data: {
      subscription_id: "sub_dodo_agency_001",
      metadata: { user_id: "u-pack", plan_code: AGENCY_SUBSCRIPTION.code },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rSubActive.status, 200);
  assert.notEqual(rSubActive.body.granted, true);
  assert.equal(rSubActive.body.subscriptionSynced, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, balanceBeforeAgency + 200);

  const rSubRenewed = await processDodoWebhookEvent(db, {
    type: "subscription.renewed",
    data: {
      payment_id: "pay_dodo_agency_m1",
      subscription_id: "sub_dodo_agency_001",
      metadata: { user_id: "u-pack", plan_code: AGENCY_SUBSCRIPTION.code },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rSubRenewed.status, 200);
  assert.notEqual(rSubRenewed.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, balanceBeforeAgency + 200);

  // Month 2 renewal payment.succeeded adds 200 rolling credits on top of unused balance.
  const rAgencyPay2 = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: {
      payment_id: "pay_dodo_agency_m2",
      subscription_id: "sub_dodo_agency_001",
      metadata: { user_id: "u-pack", plan_code: AGENCY_SUBSCRIPTION.code },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rAgencyPay2.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, balanceBeforeAgency + 400);

  // Cancellation reverts planTier to "free" while preserving 100% of unused rolled-over credits!
  const rSubCancel = await processDodoWebhookEvent(db, {
    type: "subscription.cancelled",
    data: {
      subscription_id: "sub_dodo_agency_001",
      metadata: { user_id: "u-pack", plan_code: AGENCY_SUBSCRIPTION.code },
      customer: { customer_id: "cus_dodo_001", email: "pack@city.gov" },
    },
  });
  assert.equal(rSubCancel.status, 200);
  assert.equal(rSubCancel.body.subscriptionSynced, true);
  wallet = await ensureWallet(db, "u-pack");
  assert.equal(wallet.planTier, "free");
  assert.equal(wallet.pageCredits, balanceBeforeAgency + 400, "Rolled-over credits must never expire on cancel");

  // 6. An unknown product (including the removed pages_30000 pack) grants nothing.
  const unknown = await processDodoWebhookEvent(db, {
    type: "payment.succeeded",
    data: { payment_id: "pay_dodo_unknown_004", metadata: { user_id: "u-pack", plan_code: "pro" } },
  });
  assert.notEqual(unknown.body.granted, true);
  assert.equal((await ensureWallet(db, "u-pack")).pageCredits, balanceBeforeAgency + 400);

  // 7. payment.refunded writes an audit record in the ledger.
  const rRefund = await processDodoWebhookEvent(db, {
    type: "payment.refunded",
    data: { payment_id: "pay_dodo_pack_001", customer: { email: "pack@city.gov" } },
  });
  assert.equal(rRefund.status, 200);
  assert.equal(rRefund.body.auditRecorded, true);
});

// =============================================================================
// 5. Red-Tier /remediate -> 422 & Yellow / Already-Compliant / Page-Range Guards
// =============================================================================

test("validateRemediateRequest enforces Red -> 422, already_compliant, owner ack, and 1..50 page range", () => {
  // Red-tier (e.g. XFA or Blueprint Map) -> 422 TRIAGE_RED_BLOCKED
  const redRes = validateRemediateRequest({
    pageCount: 1,
    triageTier: "red",
    triageMode: "xfa_unsupported",
    triageJson: JSON.stringify({
      tier: "red",
      mode: "xfa_unsupported",
      can_remediate: false,
      headline: "Dynamic XFA Form Not Supported",
      explanation: "Blocked before credit spend.",
    }),
  });
  assert.equal(redRes.ok, false);
  assert.equal(redRes.status, 422);
  assert.equal(redRes.code, "TRIAGE_RED_BLOCKED");

  // Already compliant -> 422 unless allowHtmlConversion: true
  const acBlocked = validateRemediateRequest({
    pageCount: 5,
    triageTier: "green",
    triageMode: "already_compliant",
  });
  assert.equal(acBlocked.ok, false);
  assert.equal(acBlocked.status, 422);
  assert.equal(acBlocked.code, "ALREADY_COMPLIANT");

  const acAllowed = validateRemediateRequest(
    { pageCount: 5, triageTier: "green", triageMode: "already_compliant" },
    { allowHtmlConversion: true }
  );
  assert.equal(acAllowed.ok, true);

  // Owner-restricted -> 422 unless acknowledgeOwnerRestricted: true
  const ownerTriageJson = JSON.stringify({
    tier: "yellow",
    mode: "owner_restricted_ack",
    can_remediate: true,
    requires_owner_ack: true,
    headline: "Owner Copy/Accessibility Restriction",
    explanation: "Requires acknowledgment.",
  });
  const ownerBlocked = validateRemediateRequest({
    pageCount: 10,
    triageTier: "yellow",
    triageMode: "owner_restricted_ack",
    triageJson: ownerTriageJson,
  });
  assert.equal(ownerBlocked.ok, false);
  assert.equal(ownerBlocked.status, 422);
  assert.equal(ownerBlocked.code, "OWNER_RESTRICTION_ACK_REQUIRED");

  const ownerOk = validateRemediateRequest(
    { pageCount: 10, triageTier: "yellow", triageMode: "owner_restricted_ack", triageJson: ownerTriageJson },
    { acknowledgeOwnerRestricted: true }
  );
  assert.equal(ownerOk.ok, true);

  // 85-page packet: whole doc rejected (400), explicit 1..40 range allowed with selectedPages=40
  const over50 = validateRemediateRequest({
    pageCount: 85,
    triageTier: "yellow",
    triageMode: "large_packet_split",
  });
  assert.equal(over50.ok, false);
  assert.equal(over50.status, 400);
  assert.equal(over50.code, "PAGE_RANGE_LIMIT_EXCEEDED");

  const rangeOk = validateRemediateRequest(
    { pageCount: 85, triageTier: "yellow", triageMode: "large_packet_split" },
    { pageRangeStart: 1, pageRangeEnd: 40 }
  );
  assert.equal(rangeOk.ok, true);
  if (rangeOk.ok) {
    assert.equal(rangeOk.selectedPages, 40);
    assert.equal(rangeOk.pageRangeStart, 1);
    assert.equal(rangeOk.pageRangeEnd, 40);
  }
});

// =============================================================================
// 6. Download Security Headers (CSP: sandbox on inline HTML/WebForm, text/plain Canvas, No JSZip)
// =============================================================================

test("Download headers enforce CSP: sandbox on inline HTML/WebForm, text/plain on inline Canvas, and build integrity", () => {
  const keys = {
    filename: "City Budget 2027.pdf",
    outputPdfR2Key: "docs/d1/outputs/v1/accessible.pdf",
    outputHtmlR2Key: "docs/d1/outputs/v1/accessible.html",
    outputCanvasHtmlR2Key: "docs/d1/outputs/v1/canvas-snippet.html",
    outputCertR2Key: "docs/d1/outputs/v1/certificate.pdf",
    outputWebFormR2Key: "docs/d1/outputs/v1/web-form.html",
    outputZipR2Key: "docs/d1/outputs/v1/bundle.zip",
  };

  // Inline HTML -> CSP: sandbox + nosniff
  const htmlSpec = resolveDownloadFormat(keys, "html")!;
  const htmlInline = buildDownloadHeaders(htmlSpec, true, 4096);
  assert.equal(htmlInline["content-security-policy"], INLINE_HTML_SANDBOX_CSP);
  assert.match(htmlInline["content-security-policy"], /sandbox/);
  assert.equal(htmlInline["x-content-type-options"], "nosniff");
  assert.match(htmlInline["content-disposition"], /^inline;/);

  // Inline Web Form -> CSP: sandbox + nosniff
  const wfSpec = resolveDownloadFormat(keys, "webform")!;
  const wfInline = buildDownloadHeaders(wfSpec, true, 2048);
  assert.equal(wfInline["content-security-policy"], INLINE_HTML_SANDBOX_CSP);
  assert.equal(wfInline["x-content-type-options"], "nosniff");

  // Inline Canvas -> text/plain + nosniff (never executes HTML/scripts on app origin)
  const canvasSpec = resolveDownloadFormat(keys, "canvas")!;
  const canvasInline = buildDownloadHeaders(canvasSpec, true, 1024);
  assert.equal(canvasInline["content-type"], "text/plain; charset=utf-8");
  assert.equal(canvasInline["x-content-type-options"], "nosniff");

  // Attachment downloads of HTML / WebForm / Canvas MUST use application/octet-stream + no-transform
  // so CDN edge HTML rewriters (e.g. Cloudflare Web Analytics beacon.min.js) never inject scripts.
  for (const spec of [htmlSpec, wfSpec, canvasSpec]) {
    const dlHeaders = buildDownloadHeaders(spec, false, 2048);
    assert.match(dlHeaders["content-disposition"], /^attachment; filename=".*\.html"$/);
    assert.equal(dlHeaders["content-type"], "application/octet-stream");
    assert.equal(dlHeaders["x-content-type-options"], "nosniff");
    assert.match(dlHeaders["cache-control"], /\bno-transform\b/);
  }

  // ZIP never served inline even if inline=1
  const zipSpec = resolveDownloadFormat(keys, "zip")!;
  const zipHeaders = buildDownloadHeaders(zipSpec, true, 99999);
  assert.match(zipHeaders["content-disposition"], /^attachment;/);
  assert.equal(zipHeaders["content-type"], "application/zip");

  // Retired certificate format returns null
  assert.equal(resolveDownloadFormat(keys, "certificate"), null);

  // Package & config integrity: jszip removed, ignoreBuildErrors removed
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf8"));
  assert.equal(pkg.dependencies?.jszip, undefined, "jszip must be removed from web/package.json");
  assert.equal(pkg.devDependencies?.jszip, undefined);

  const nextCfg = fs.readFileSync(path.resolve(process.cwd(), "next.config.ts"), "utf8");
  assert.equal(nextCfg.includes("ignoreBuildErrors"), false, "ignoreBuildErrors must be removed from next.config.ts");
});

// =============================================================================
// 7. r2SourceKey Refcount Delete Protection, Paginated R2 Delete & Slim Dashboard Query
// =============================================================================

test("Concurrent split deletions keep the last source reference retryable during a storage outage", async () => {
  const db = await openDevDatabase(process.cwd(), ":memory:");
  const bucket = new SpyR2Bucket();
  const shared = "docs/left/source.pdf";
  await bucket.put(shared, "%PDF-original");
  const refs = [];
  for (const id of ["left", "right"]) {
    await seedUserAndDoc(db, "owner", "owner@example.invalid", id, { pageCount: 70, r2SourceKey: shared });
    refs.push({ id, r2SourceKey: shared, astR2Key: null, outputPdfR2Key: null, outputHtmlR2Key: null,
      outputCanvasHtmlR2Key: null, outputCertR2Key: null });
  }
  const remove = bucket.delete.bind(bucket);
  bucket.delete = async () => { throw new Error("Storage unavailable"); };
  const results = await Promise.allSettled(refs.map(ref => deleteDocumentWithRefcount(db, bucket, ref)));
  assert.equal(results.filter(r => r.status === "rejected").length, 1);
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM documents").first("n"), 1);
  assert.ok(bucket.store.has(shared));
  bucket.delete = remove;
  const last = refs[results.findIndex(r => r.status === "rejected")]!;
  assert.equal((await deleteDocumentWithRefcount(db, bucket, last)).sourcePreserved, false);
  assert.equal(bucket.store.size, 0);
  assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM documents").first("n"), 0);
});

test("r2SourceKey refcount protects shared source.pdf across Split-Part siblings and deletes cleanly on last doc", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const bucket = new SpyR2Bucket();
  bucket.listPageLimitOverride = 2; // Force multi-page truncated R2 listing cursor loop!

  const sharedSourceKey = "docs/doc-part-1/source.pdf";
  await seedUserAndDoc(db, "u-split", "split@city.gov", "doc-part-1", {
    pageCount: 85,
    r2SourceKey: sharedSourceKey,
  });
  await seedUserAndDoc(db, "u-split", "split@city.gov", "doc-part-2", {
    pageCount: 85,
    r2SourceKey: sharedSourceKey,
  });

  // Populate shared source.pdf + 5 objects under docs/doc-part-1/ (forces 3 paginated list() pages)
  await bucket.put(sharedSourceKey, "%PDF-1.7\nSHARED\n%%EOF");
  await bucket.put("docs/doc-part-1/pages/p001.webp", "RIFF1");
  await bucket.put("docs/doc-part-1/pages/p002.webp", "RIFF2");
  await bucket.put("docs/doc-part-1/figures/fig1.png", "PNG1");
  await bucket.put("docs/doc-part-1/ast.json", "{}");
  await bucket.put("docs/doc-part-1/outputs/v1/bundle.zip", "PK...");
  await bucket.put("docs/doc-part-2/pages/p051.webp", "RIFF51");
  await bucket.put("docs/doc-part-2/ast.json", "{}");

  const ref1: DeletableDocumentRef = {
    id: "doc-part-1",
    r2SourceKey: sharedSourceKey,
    astR2Key: "docs/doc-part-1/ast.json",
    outputPdfR2Key: null,
    outputHtmlR2Key: null,
    outputCanvasHtmlR2Key: null,
    outputCertR2Key: null,
    outputZipR2Key: "docs/doc-part-1/outputs/v1/bundle.zip",
  };

  // Delete Part 1: shared source.pdf MUST survive because Part 2 still references it,
  // while ALL paginated objects of Part 1 are removed!
  const del1 = await deleteDocumentWithRefcount(db, bucket, ref1);
  assert.equal(del1.sourcePreserved, true);
  assert.equal(bucket.store.has(sharedSourceKey), true, "Shared source.pdf must remain for sibling Part 2");
  assert.equal(bucket.store.has("docs/doc-part-1/pages/p001.webp"), false);
  assert.equal(bucket.store.has("docs/doc-part-1/pages/p002.webp"), false);
  assert.equal(bucket.store.has("docs/doc-part-1/figures/fig1.png"), false);
  assert.equal(bucket.store.has("docs/doc-part-1/ast.json"), false);
  assert.equal(bucket.store.has("docs/doc-part-1/outputs/v1/bundle.zip"), false);
  assert.equal(bucket.store.has("docs/doc-part-2/pages/p051.webp"), true);

  // Delete Part 2 (last remaining reference): shared source.pdf MUST now be deleted too!
  const ref2: DeletableDocumentRef = {
    id: "doc-part-2",
    r2SourceKey: sharedSourceKey,
    astR2Key: "docs/doc-part-2/ast.json",
    outputPdfR2Key: null,
    outputHtmlR2Key: null,
    outputCanvasHtmlR2Key: null,
    outputCertR2Key: null,
  };
  const del2 = await deleteDocumentWithRefcount(db, bucket, ref2);
  assert.equal(del2.sourcePreserved, false);
  assert.equal(bucket.store.has(sharedSourceKey), false, "Final sibling delete must clean up shared source.pdf");
  assert.equal(bucket.store.size, 0, "All R2 objects should be cleanly deleted");

  // The hourly purge: abandoned uploads (>1h), documents past 14 days, and any document with no owner.
  // A 10-day-old document (within 14-day retention) and one still running are kept.
  assert.equal(RETENTION_DAYS, 14);
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString();
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "r2SourceKey", "status", "createdAt", "updatedAt")
       VALUES ('doc-abandoned', 'u-split', 'abandoned.pdf', 'docs/doc-abandoned/source.pdf', 'uploading', ?, ?)`
    )
    .bind(twoHoursAgo, twoHoursAgo)
    .run();
  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "r2SourceKey", "status", "createdAt", "updatedAt")
       VALUES ('doc-anon-old', NULL, 'anon.pdf', 'docs/doc-anon-old/source.pdf', 'audited', ?, ?)`
    )
    .bind(eightHoursAgo, eightHoursAgo)
    .run();
  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "r2SourceKey", "status", "createdAt", "updatedAt")
       VALUES ('doc-expired', 'u-split', 'old.pdf', 'docs/doc-expired/source.pdf', 'completed', ?, ?),
              ('doc-running-old', 'u-split', 'busy.pdf', 'docs/doc-running-old/source.pdf', 'processing', ?, ?),
              ('doc-recent', 'u-split', 'new.pdf', 'docs/doc-recent/source.pdf', 'completed', ?, ?)`
    )
    .bind(fifteenDaysAgo, fifteenDaysAgo, fifteenDaysAgo, fifteenDaysAgo, tenDaysAgo, tenDaysAgo)
    .run();
  for (const id of ["doc-abandoned", "doc-anon-old", "doc-expired", "doc-running-old", "doc-recent"]) {
    await bucket.put(`docs/${id}/source.pdf`, "%PDF-1.7");
  }

  const cleaned = await purgeExpiredDocuments(db, bucket);
  assert.equal(cleaned.deleted, 3);
  assert.deepEqual(
    [...bucket.store.keys()].sort(),
    ["docs/doc-recent/source.pdf", "docs/doc-running-old/source.pdf"],
    "A 10-day document (within 14-day window) and one still running are kept"
  );
  await db.prepare(`DELETE FROM "documents" WHERE "id" IN ('doc-running-old', 'doc-recent')`).run();
  bucket.store.clear();

  // A document is only ever served to the account that owns it.
  await seedUserAndDoc(db, "u-owner", "owner@city.gov", "doc-owned");
  assert.ok(await authorizeDocumentAccess(db, "doc-owned", "u-owner"));
  assert.equal(await authorizeDocumentAccess(db, "doc-owned", "u-split"), null);
  assert.equal(await authorizeDocumentAccess(db, "doc-owned", null), null);

  // Slim listUserDocuments omits heavy auditBeforeJson / previewHtml blobs
  await seedUserAndDoc(db, "u-split", "split@city.gov", "doc-slim");
  await db
    .prepare(`UPDATE "documents" SET "auditBeforeJson" = '{"huge":true}', "previewHtml" = '<h1>big</h1>' WHERE "id" = 'doc-slim'`)
    .run();
  const listed = await listUserDocuments(db, "u-split");
  assert.equal(listed.length, 1);
  assert.equal("auditBeforeJson" in listed[0]!, false);
  assert.equal("previewHtml" in listed[0]!, false);
});

test("Worker edge HTTPS redirect upgrades public HTTP requests and leaves HTTPS/local hosts untouched", () => {
  // Public GET redirects 301 to HTTPS, preserving path and query string
  const getRes = redirectHttpToHttps(new Request("http://pdftoua.com/sign-in?next=%2Fdashboard", { method: "GET" }));
  assert.ok(getRes);
  assert.equal(getRes.status, 301);
  assert.equal(getRes.headers.get("location"), "https://pdftoua.com/sign-in?next=%2Fdashboard");

  // Public HEAD also uses 301
  const headRes = redirectHttpToHttps(new Request("http://pdftoua.com/", { method: "HEAD" }));
  assert.ok(headRes);
  assert.equal(headRes.status, 301);
  assert.equal(headRes.headers.get("location"), "https://pdftoua.com/");

  // Public POST uses 308 to preserve HTTP method
  const postRes = redirectHttpToHttps(
    new Request("http://pdftoua.com/api/auth/email-otp/send-verification-otp", { method: "POST" })
  );
  assert.ok(postRes);
  assert.equal(postRes.status, 308);
  assert.equal(postRes.headers.get("location"), "https://pdftoua.com/api/auth/email-otp/send-verification-otp");

  // Already HTTPS: no redirect
  assert.equal(redirectHttpToHttps(new Request("https://pdftoua.com/sign-in")), null);

  // Local dev / preview hosts: no redirect
  for (const url of [
    "http://localhost:3000/sign-in",
    "http://app.localhost:8787/",
    "http://127.0.0.1:8787/sign-in",
    "http://[::1]:8787/sign-in",
    "http://0.0.0.0:3000/",
    "http://192.168.1.42:3000/sign-in",
    "http://10.0.0.5:3000/",
    "http://172.16.0.10:3000/",
  ]) {
    assert.equal(redirectHttpToHttps(new Request(url)), null, `Expected no redirect for ${url}`);
  }

  // Non-RFC1918 172.x (e.g. Cloudflare edge IP 172.67.221.195) is NOT treated as local
  assert.equal(isLocalHostname("172.67.221.195"), false);
  assert.equal(isLocalHostname("pdftoua.com"), false);
});
