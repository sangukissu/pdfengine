import crypto from "crypto";
import { z } from "zod";
import type { D1Like } from "../cf/bindings";
import type { GeminiUsage, MeteredRun } from "./run-cost";

/** The meter every engine job returns (pdf-engine/app/metering.py). */
const nonNeg = z.coerce.number().finite().min(0).catch(0);
const nonNegInt = z.coerce.number().int().min(0).catch(0);

const GeminiUsageSchema = z.object({
  model: z.string().max(80).catch("unknown"),
  calls: nonNegInt,
  errors: nonNegInt,
  input_tokens: nonNegInt,
  output_tokens: nonNegInt,
  thinking_tokens: nonNegInt,
  cached_tokens: nonNegInt,
});

export const EngineMeterSchema = z.object({
  job: z.string().max(20).optional(),
  instance_id: z.string().max(80).nullable().optional(),
  instance_started_at: z.coerce.number().finite().nullable().optional(),
  started_at: z.coerce.number().finite(),
  ended_at: z.coerce.number().finite(),
  wall_s: nonNeg,
  cpu_s: nonNeg,
  cpu_source: z.string().max(20).optional(),
  cold_start: z.boolean().catch(false),
  peak_concurrency: z.coerce.number().int().min(1).catch(1),
  gemini: z.array(GeminiUsageSchema).max(8).catch([]),
});

export type EngineMeter = z.infer<typeof EngineMeterSchema>;
export type EngineJobType = "audit" | "preview" | "extract" | "compile";

export function parseEngineMeter(raw: unknown): EngineMeter | null {
  if (!raw || typeof raw !== "object") return null;
  const parsed = EngineMeterSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Reads the meter off any engine response or callback body. */
export function meterOf(body: unknown): EngineMeter | null {
  if (!body || typeof body !== "object") return null;
  return parseEngineMeter((body as { meter?: unknown }).meter);
}

/**
 * Stores one run. Never throws: losing a cost row must not fail the user's job.
 */
export async function recordEngineRun(
  db: D1Like,
  input: {
    documentId: string;
    jobType: EngineJobType;
    outcome: "ok" | "failed";
    meter: EngineMeter | null;
    pages?: number | null;
  }
): Promise<void> {
  const m = input.meter;
  if (!m) return;
  try {
    const totals = m.gemini.reduce(
      (acc, g) => ({
        calls: acc.calls + g.calls,
        errors: acc.errors + g.errors,
        input: acc.input + g.input_tokens,
        output: acc.output + g.output_tokens,
        thinking: acc.thinking + g.thinking_tokens,
        cached: acc.cached + g.cached_tokens,
      }),
      { calls: 0, errors: 0, input: 0, output: 0, thinking: 0, cached: 0 }
    );
    await db
      .prepare(
        `INSERT INTO "engine_runs"
         ("id", "documentId", "userId", "jobType", "outcome", "instanceId", "instanceStartedAt",
          "startedAt", "endedAt", "wallSeconds", "cpuSeconds", "cpuSource", "coldStart",
          "peakConcurrency", "geminiCalls", "geminiErrors", "geminiInputTokens",
          "geminiOutputTokens", "geminiThinkingTokens", "geminiCachedTokens", "geminiJson",
          "pages", "createdAt")
         VALUES (?, ?, (SELECT "userId" FROM "documents" WHERE "id" = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        crypto.randomUUID(),
        input.documentId,
        input.documentId,
        input.jobType,
        input.outcome,
        m.instance_id ?? null,
        m.instance_started_at ?? null,
        m.started_at,
        Math.max(m.started_at, m.ended_at),
        m.wall_s,
        m.cpu_s,
        m.cpu_source ?? null,
        m.cold_start ? 1 : 0,
        m.peak_concurrency,
        totals.calls,
        totals.errors,
        totals.input,
        totals.output,
        totals.thinking,
        totals.cached,
        m.gemini.length ? JSON.stringify(m.gemini) : null,
        input.pages ?? null,
        new Date().toISOString()
      )
      .run();
  } catch (err) {
    console.error("[engine-runs] could not record run:", err);
  }
}

export interface EngineRunRow {
  id: string;
  documentId: string;
  userId: string | null;
  jobType: string;
  outcome: string;
  instanceId: string | null;
  instanceStartedAt: number | null;
  startedAt: number;
  endedAt: number;
  wallSeconds: number;
  cpuSeconds: number;
  cpuSource: string | null;
  coldStart: number;
  peakConcurrency: number;
  geminiCalls: number;
  geminiErrors: number;
  geminiInputTokens: number;
  geminiOutputTokens: number;
  geminiThinkingTokens: number;
  geminiCachedTokens: number;
  geminiJson: string | null;
  pages: number | null;
  createdAt: string;
  filename: string | null;
  pageCount: number | null;
}

/**
 * The newest runs, plus every run on the same instances back to the oldest one
 * shown (and the next run after each), so idle tails are priced against the
 * real next job.
 */
export async function listRecentEngineRuns(db: D1Like, limit = 300): Promise<EngineRunRow[]> {
  const { results } = await db
    .prepare(
      `SELECT r.*, d."filename" AS "filename", d."pageCount" AS "pageCount"
       FROM "engine_runs" r
       LEFT JOIN "documents" d ON d."id" = r."documentId"
       ORDER BY r."startedAt" DESC
       LIMIT ?`
    )
    .bind(Math.max(1, Math.min(2000, limit)))
    .all<EngineRunRow>();
  return results;
}

export function toMeteredRun(row: EngineRunRow): MeteredRun {
  let gemini: GeminiUsage[] = [];
  if (row.geminiJson) {
    try {
      const parsed = z.array(GeminiUsageSchema).safeParse(JSON.parse(row.geminiJson));
      if (parsed.success) gemini = parsed.data;
    } catch {}
  }
  if (gemini.length === 0 && row.geminiCalls > 0) {
    gemini = [
      {
        model: "gemini-3.8-flash",
        calls: row.geminiCalls,
        errors: row.geminiErrors,
        input_tokens: row.geminiInputTokens,
        output_tokens: row.geminiOutputTokens,
        thinking_tokens: row.geminiThinkingTokens,
        cached_tokens: row.geminiCachedTokens,
      },
    ];
  }
  return {
    id: row.id,
    documentId: row.documentId,
    jobType: row.jobType,
    instanceId: row.instanceId,
    instanceStartedAt: row.instanceStartedAt,
    startedAt: Number(row.startedAt),
    endedAt: Number(row.endedAt),
    wallSeconds: Number(row.wallSeconds),
    cpuSeconds: Number(row.cpuSeconds),
    coldStart: row.coldStart === 1,
    gemini,
  };
}
