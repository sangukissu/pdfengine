import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import type { AppBindings, R2BucketLike, R2ObjectLike } from "../src/lib/cf/bindings.ts";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { buildSignedInternalR2Url } from "../src/lib/a11y/r2-signed.ts";
import { handleInternalR2 } from "../src/lib/a11y/r2-handler.ts";
import { auditPdf, callPdfEngine, shardForEngineCall } from "../src/lib/a11y/engine-client.ts";
import { debitPageCredits, ensureWallet, grantCreditsIdempotent } from "../src/lib/accounts/credits.ts";

/**
 * Sink R2 bucket that consumes the incoming ReadableStream chunk-by-chunk without
 * retaining the 48 MB payload in memory (mirrors Cloudflare R2 streaming PUT),
 * counting exact bytes received and tracking peak chunk size.
 */
class StreamingSinkR2Bucket implements R2BucketLike {
  putCalls = 0;
  lastKey = "";
  lastBytesReceived = 0;
  maxChunkBytes = 0;

  async put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob
  ): Promise<unknown> {
    this.putCalls += 1;
    this.lastKey = key;
    let total = 0;
    if (value instanceof ReadableStream) {
      const reader = value.getReader();
      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        if (chunk) {
          total += chunk.byteLength;
          if (chunk.byteLength > this.maxChunkBytes) {
            this.maxChunkBytes = chunk.byteLength;
          }
        }
      }
    } else if (typeof value === "string") {
      total = Buffer.byteLength(value, "utf8");
    } else if (value instanceof ArrayBuffer) {
      total = value.byteLength;
    } else if (ArrayBuffer.isView(value)) {
      total = value.byteLength;
    } else {
      total = value.size;
    }
    this.lastBytesReceived = total;
    return { key, size: total };
  }

  async get(): Promise<R2ObjectLike | null> {
    return null;
  }
  async head(): Promise<{ key: string; size: number } | null> {
    return null;
  }
  async delete(): Promise<void> {}
  async list(): Promise<{ objects: Array<{ key: string }>; truncated?: boolean }> {
    return { objects: [], truncated: false };
  }
}

test("Layer 3 RAM Gate: streaming 48 MB valid PDF in 64 KB chunks through handleInternalR2 stays <40 MB heap delta", async () => {
  const TOTAL_BYTES = 48 * 1024 * 1024; // 48 MiB
  const CHUNK_SIZE = 64 * 1024; // 64 KiB
  const bucket = new StreamingSinkR2Bucket();
  const origin = "https://a11ypdf.test";
  const key = "docs/doc-48mb-stress/source.pdf";
  const putUrl = buildSignedInternalR2Url(origin, key, "put", 600, 52_428_800);

  // Reusable 64 KB chunks (zero 48 MB full-buffer allocation!)
  const firstChunk = new Uint8Array(CHUNK_SIZE).fill(0x20);
  firstChunk.set(new TextEncoder().encode("%PDF-1.7\n%48MB-STREAM-STRESS\n"), 0);
  const bodyChunk = new Uint8Array(CHUNK_SIZE).fill(0x41);
  const lastChunk = new Uint8Array(CHUNK_SIZE).fill(0x20);
  lastChunk.set(new TextEncoder().encode("\n%%EOF\n"), CHUNK_SIZE - 7);

  let sent = 0;
  const stream48Mb = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= TOTAL_BYTES) {
        controller.close();
        return;
      }
      const remaining = TOTAL_BYTES - sent;
      if (sent === 0) {
        controller.enqueue(firstChunk);
        sent += firstChunk.byteLength;
      } else if (remaining <= CHUNK_SIZE) {
        controller.enqueue(remaining === CHUNK_SIZE ? lastChunk : lastChunk.subarray(0, remaining));
        sent += remaining;
      } else {
        controller.enqueue(bodyChunk);
        sent += bodyChunk.byteLength;
      }
    },
  });

  const heapBefore = process.memoryUsage().heapUsed;
  const req = new Request(putUrl, {
    method: "PUT",
    headers: {
      "content-length": String(TOTAL_BYTES),
      "content-type": "application/pdf",
    },
    body: stream48Mb as BodyInit,
    // @ts-expect-error Node fetch requires duplex='half' for ReadableStream bodies
    duplex: "half",
  });

  const res = await handleInternalR2(req, bucket);
  const heapAfter = process.memoryUsage().heapUsed;
  const heapDeltaMb = (heapAfter - heapBefore) / (1024 * 1024);

  assert.equal(res.status, 200);
  assert.equal(bucket.putCalls, 1);
  assert.equal(bucket.lastKey, key);
  assert.equal(bucket.lastBytesReceived, TOTAL_BYTES);
  assert.ok(
    heapDeltaMb < 40,
    `48 MB streaming PUT heap delta too high: ${heapDeltaMb.toFixed(2)} MB (must be < 40 MB)`
  );
});

test("Layer 3 Concurrency & Lane Isolation: 5 heavy /jobs/extract + 5 fast /audit + burst double-debit guard", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
       VALUES ('u-burst', 'Burst User', 'burst@city.gov', 1, ?, ?)`
    )
    .bind(now, now)
    .run();

  await grantCreditsIdempotent(db, {
    userId: "u-burst",
    pages: 200,
    planCode: "department",
    dodoPaymentId: "pay_burst_1",
  });

  await db
    .prepare(
      `INSERT INTO "documents" ("id", "userId", "filename", "pageCount", "r2SourceKey", "status", "createdAt", "updatedAt")
       VALUES ('doc-burst', 'u-burst', 'packet.pdf', 25, 'docs/doc-burst/source.pdf', 'audited', ?, ?)`
    )
    .bind(now, now)
    .run();

  // 1. 6-way concurrent double-debit burst -> strictly 1 winner, wallet debited once (200 - 25 = 175)
  const burstResults = await Promise.all(
    Array.from({ length: 6 }, () =>
      debitPageCredits(db, "u-burst", "doc-burst", 25, { astKey: "docs/doc-burst/ast.json" })
    )
  );
  const debitedWinners = burstResults.filter((r) => r.success && r.debited);
  assert.equal(debitedWinners.length, 1, "Strictly 1 of 6 concurrent debits must win");
  assert.equal((await ensureWallet(db, "u-burst")).pageCredits, 175);

  // 2. Lane isolation: 5 heavy /jobs/extract (slow) + 5 fast /audit (fast) never share shards
  const heavyShardsSeen = new Set<string>();
  const fastShardsSeen = new Set<string>();
  const fastLatenciesMs: number[] = [];

  const bindings: AppBindings = {
    db,
    bucket: new StreamingSinkR2Bucket(),
    pdfEngine: {
      async fetch(input: RequestInfo | URL) {
        const req = input as Request;
        const url = new URL(req.url);
        const shard = req.headers.get("x-engine-shard") || "";
        if (url.pathname === "/jobs/extract") {
          heavyShardsSeen.add(shard);
          await new Promise((r) => setTimeout(r, 80));
          return Response.json({ accepted: true, document_id: "x", job_type: "extract" }, { status: 202 });
        }
        fastShardsSeen.add(shard);
        await new Promise((r) => setTimeout(r, 5));
        return Response.json({
          page_count: 2,
          file_size_bytes: 1024,
          sha256: "f".repeat(64),
          is_encrypted: false,
          is_scanned: false,
          scanned_pages: 0,
          is_form_pdf: false,
          is_tagged: false,
          has_title: false,
          has_lang: false,
          image_count: 0,
          score_0_100: 30,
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

  const heavyPromises = Array.from({ length: 5 }, (_, i) =>
    callPdfEngine<{ accepted: boolean }>(
      bindings,
      "/jobs/extract",
      { document_id: `heavy-${i}` },
      { documentId: `heavy-${i}`, timeoutMs: 5_000 }
    )
  );
  const fastPromises = Array.from({ length: 5 }, async (_, i) => {
    const t0 = performance.now();
    const res = await auditPdf(
      bindings,
      { document_id: `fast-${i}`, source_url: "https://a11ypdf.test/x", filename: "x.pdf" },
      { timeoutMs: 5_000 }
    );
    fastLatenciesMs.push(performance.now() - t0);
    return res;
  });

  const [heavyOut, fastOut] = await Promise.all([Promise.all(heavyPromises), Promise.all(fastPromises)]);
  assert.equal(heavyOut.length, 5);
  assert.equal(fastOut.length, 5);

  for (const s of heavyShardsSeen) assert.match(s, /^worker-[012]$/);
  for (const s of fastShardsSeen) assert.match(s, /^audit-[01]$/);
  // Zero overlap between fast and heavy shard pools
  for (const s of fastShardsSeen) assert.equal(heavyShardsSeen.has(s), false);
  // Fast lane calls stayed fast and unblocked by heavy jobs
  assert.ok(Math.max(...fastLatenciesMs) < 500, `Fast lane latency too high: ${fastLatenciesMs}`);
  assert.match(shardForEngineCall("/jobs/compile", "doc-z"), /^worker-[012]$/);
});
