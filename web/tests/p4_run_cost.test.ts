import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { processEngineCallback } from "../src/lib/a11y/engine-callback.ts";
import {
  listRecentEngineRuns,
  meterOf,
  recordEngineRun,
  toMeteredRun,
} from "../src/lib/a11y/engine-runs.ts";
import {
  AWAKE_RATE_PER_SECOND,
  CONTAINER,
  geminiCostUsd,
  geminiRateAt,
  priceRuns,
  type MeteredRun,
} from "../src/lib/a11y/run-cost.ts";
import { stripAuditBase64 } from "../src/lib/a11y/documents.ts";

const DEC_2026 = Date.UTC(2026, 11, 4) / 1000;
const JAN_2027 = Date.UTC(2027, 0, 2) / 1000;

function run(partial: Partial<MeteredRun> & Pick<MeteredRun, "id" | "startedAt" | "endedAt">): MeteredRun {
  return {
    documentId: "doc",
    jobType: "extract",
    instanceId: "vm-1",
    instanceStartedAt: null,
    wallSeconds: partial.endedAt - partial.startedAt,
    cpuSeconds: 0,
    coldStart: false,
    gemini: [],
    ...partial,
  };
}

test("Gemini is priced per token at the rate in force on the run's date", () => {
  assert.deepEqual(
    { ...geminiRateAt("gemini-3.8-flash", DEC_2026) },
    { input: 0.75, output: 3.75, cached: 0.075, known: true }
  );
  assert.equal(geminiRateAt("gemini-3.8-flash", JAN_2027).input, 1.5);
  assert.equal(geminiRateAt("gemini-9-ultra", DEC_2026).known, false);

  const usage = [
    {
      model: "gemini-3.8-flash",
      calls: 6,
      errors: 0,
      input_tokens: 1_000_000,
      output_tokens: 200_000,
      thinking_tokens: 100_000,
      cached_tokens: 400_000,
    },
  ];
  // 600k fresh × 0.75 + 400k cached × 0.075 + 300k out (thinking included) × 3.75
  const dec = geminiCostUsd(usage, DEC_2026);
  assert.ok(Math.abs(dec.usd - (0.45 + 0.03 + 1.125)) < 1e-9);
  const jan = geminiCostUsd(usage, JAN_2027);
  assert.ok(Math.abs(jan.usd - 2 * (0.45 + 0.03 + 1.125)) < 1e-9);
});

test("The container is billed for boot, work, overlap shares and the idle tail", () => {
  const t0 = DEC_2026;
  const runs = [
    // Cold start: the instance booted 20 s before the audit arrived.
    run({ id: "audit", jobType: "audit", startedAt: t0, endedAt: t0 + 3, coldStart: true, instanceStartedAt: t0 - 20 }),
    // 60 s idle, then two jobs overlap for 10 s.
    run({ id: "a", startedAt: t0 + 63, endedAt: t0 + 83, cpuSeconds: 10 }),
    run({ id: "b", startedAt: t0 + 73, endedAt: t0 + 93 }),
    // A gap longer than sleepAfter: only 6 minutes of it are billed.
    run({ id: "c", startedAt: t0 + 93 + 1000, endedAt: t0 + 93 + 1010 }),
  ];
  const priced = priceRuns(runs, t0 + 5000);

  const audit = priced.get("audit")!;
  assert.equal(audit.bootSeconds, 20);
  assert.equal(audit.activeSeconds, 3);
  assert.equal(audit.tailSeconds, 60);

  const a = priced.get("a")!;
  const b = priced.get("b")!;
  assert.equal(a.activeSeconds, 10 + 5);
  assert.equal(b.activeSeconds, 5 + 10);
  assert.equal(a.tailSeconds, 0);
  assert.equal(b.tailSeconds, CONTAINER.sleepAfterSeconds);
  // CPU is container-wide, so an overlapped run pays only its share.
  assert.ok(Math.abs(a.cpuUsd - 10 * (15 / 20) * 0.00002) < 1e-12);

  const c = priced.get("c")!;
  assert.equal(c.tailSeconds, CONTAINER.sleepAfterSeconds);
  assert.equal(c.tailOpen, false);
  assert.ok(Math.abs(c.awakeUsd - (10 + 360) * AWAKE_RATE_PER_SECOND) < 1e-12);

  // While the instance may still be awake the tail is provisional.
  const live = priceRuns([run({ id: "x", startedAt: t0, endedAt: t0 + 5 })], t0 + 65);
  assert.equal(live.get("x")!.tailSeconds, 60);
  assert.equal(live.get("x")!.tailOpen, true);
});

test("Runs are stored from engine responses and callbacks, never shown to customers", async () => {
  const db = await openDevDatabase(path.resolve(process.cwd()), ":memory:");
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "documents" ("id", "filename", "r2SourceKey", "status", "pageCount", "createdAt", "updatedAt")
       VALUES ('doc-cost', 'syllabus.pdf', 'docs/doc-cost/source.pdf', 'processing', 6, ?, ?)`
    )
    .bind(now, now)
    .run();

  const meter = {
    job: "extract",
    instance_id: "vm-9",
    instance_started_at: DEC_2026 - 30,
    started_at: DEC_2026,
    ended_at: DEC_2026 + 41.5,
    wall_s: 41.5,
    cpu_s: 12.25,
    cpu_source: "cgroup",
    cold_start: true,
    peak_concurrency: 1,
    gemini: [
      {
        model: "gemini-3.8-flash",
        calls: 7,
        errors: 1,
        input_tokens: 21000,
        output_tokens: 18000,
        thinking_tokens: 9000,
        cached_tokens: 0,
      },
    ],
  };

  const res = await processEngineCallback(db, {
    document_id: "doc-cost",
    job_type: "extract",
    event: "extract_complete",
    pages_processed: 6,
    page_count: 6,
    meter,
  });
  assert.equal(res.status, 200);

  // A bad meter is dropped, not stored and not fatal.
  await recordEngineRun(db, {
    documentId: "doc-cost",
    jobType: "audit",
    outcome: "ok",
    meter: meterOf({ meter: { started_at: "nope" } }),
  });

  const rows = await listRecentEngineRuns(db);
  assert.equal(rows.length, 1);
  const row = rows[0]!;
  assert.equal(row.jobType, "extract");
  assert.equal(row.outcome, "ok");
  assert.equal(row.filename, "syllabus.pdf");
  assert.equal(row.geminiCalls, 7);
  assert.equal(row.geminiThinkingTokens, 9000);
  assert.equal(row.coldStart, 1);
  assert.equal(row.pages, 6);

  const priced = priceRuns([toMeteredRun(row)], DEC_2026 + 10_000).get(row.id)!;
  assert.equal(priced.bootSeconds, 30);
  assert.ok(priced.geminiUsd > 0 && priced.totalUsd > priced.geminiUsd);

  // The audit report sent to the browser never carries the meter.
  const stripped = stripAuditBase64({ page_count: 1, meter } as never) as Record<string, unknown>;
  assert.equal("meter" in stripped, false);
});
