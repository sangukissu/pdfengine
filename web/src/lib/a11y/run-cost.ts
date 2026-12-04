/**
 * What each engine run really cost, priced from its meter.
 *
 * Two bills:
 *  - Gemini: tokens from the API's usage metadata (thinking is billed as output,
 *    cached prompt tokens at the cache rate), at the rate in force on the run's date.
 *  - The container (Cloudflare Containers, standard-2): memory and disk are billed
 *    for every second the instance is awake, CPU only while it works. An instance is
 *    awake while it boots, while it runs jobs, and for `sleepAfter` (6 min) after the
 *    last job. So a run pays for its own time, its share of time it overlapped with
 *    another job on the same instance, the boot it caused (cold start), and the idle
 *    tail until the next job or until the instance slept.
 *
 * Prices are gross: before the monthly allowance Workers Paid includes
 * (25 GiB-h memory, 375 vCPU-min, 200 GB-h disk). The web Worker, D1 and R2 costs
 * are not included; they are fractions of a cent per document.
 */

export const CONTAINER = {
  instanceType: "standard-2",
  memoryGiB: 6,
  diskGB: 12,
  sleepAfterSeconds: 360,
  /** Never charge more than this for a boot (guards against a bad uptime read). */
  maxBootSeconds: 300,
} as const;

/** Cloudflare Containers, per second. */
export const CF_RATES = {
  memoryPerGiBSecond: 0.0000025,
  diskPerGBSecond: 0.00000007,
  cpuPerVcpuSecond: 0.00002,
} as const;

/** Memory + disk for one awake second of one standard-2 instance. */
export const AWAKE_RATE_PER_SECOND =
  CONTAINER.memoryGiB * CF_RATES.memoryPerGiBSecond + CONTAINER.diskGB * CF_RATES.diskPerGBSecond;

export interface GeminiRate {
  /** USD per 1M tokens. */
  input: number;
  output: number;
  cached: number;
}

interface DatedRate extends GeminiRate {
  /** First day (UTC, inclusive) the rate applies. */
  from: string;
}

/**
 * Gemini 3.8 Flash list prices (paid tier, standard, not batch).
 * The 2027 cache rate is assumed to double with the others: Google's page lists
 * only the 2026 cache rate.
 */
const GEMINI_FLASH_RATES: DatedRate[] = [
  { from: "2000-01-01", input: 0.75, output: 3.75, cached: 0.075 },
  { from: "2027-01-01", input: 1.5, output: 7.5, cached: 0.15 },
];

/**
 * Gemini 3.5 Flash-Lite list prices (paid tier, standard), the primary reading model.
 * The cache rate is assumed at a tenth of input, as for Flash. Google has announced
 * no 2027 change for Flash-Lite; add a dated row here if it does.
 */
const GEMINI_FLASH_LITE_RATES: DatedRate[] = [
  { from: "2000-01-01", input: 0.3, output: 2.5, cached: 0.03 },
];

const GEMINI_RATE_TABLE: Array<{ match: RegExp; rates: DatedRate[] }> = [
  { match: /^gemini-3\.5-flash-lite/i, rates: GEMINI_FLASH_LITE_RATES },
  { match: /^gemini-3\.8-flash/i, rates: GEMINI_FLASH_RATES },
];

export function geminiRateAt(
  model: string,
  atEpochSeconds: number
): GeminiRate & { known: boolean } {
  const day = new Date(atEpochSeconds * 1000).toISOString().slice(0, 10);
  const entry = GEMINI_RATE_TABLE.find((e) => e.match.test(model));
  const table = entry?.rates ?? GEMINI_FLASH_RATES;
  let pick = table[0]!;
  for (const r of table) if (r.from <= day) pick = r;
  return { input: pick.input, output: pick.output, cached: pick.cached, known: Boolean(entry) };
}

export interface GeminiUsage {
  model: string;
  calls: number;
  errors: number;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  cached_tokens: number;
}

export function geminiCostUsd(usage: GeminiUsage[], atEpochSeconds: number): {
  usd: number;
  allRatesKnown: boolean;
} {
  let usd = 0;
  let allRatesKnown = true;
  for (const u of usage) {
    const rate = geminiRateAt(u.model, atEpochSeconds);
    if (!rate.known) allRatesKnown = false;
    const cached = Math.min(u.cached_tokens, u.input_tokens);
    const fresh = u.input_tokens - cached;
    usd +=
      (fresh * rate.input + cached * rate.cached + (u.output_tokens + u.thinking_tokens) * rate.output) /
      1_000_000;
  }
  return { usd, allRatesKnown };
}

/** The fields of an `engine_runs` row the pricing needs. */
export interface MeteredRun {
  id: string;
  documentId: string;
  jobType: string;
  instanceId: string | null;
  instanceStartedAt: number | null;
  startedAt: number;
  endedAt: number;
  wallSeconds: number;
  cpuSeconds: number;
  coldStart: boolean;
  gemini: GeminiUsage[];
}

export interface PricedRun {
  id: string;
  documentId: string;
  jobType: string;
  /** Seconds this run kept the instance busy, overlap shared with other jobs. */
  activeSeconds: number;
  bootSeconds: number;
  tailSeconds: number;
  /** True while the instance may still be awake, so the tail can still grow. */
  tailOpen: boolean;
  geminiUsd: number;
  awakeUsd: number;
  cpuUsd: number;
  totalUsd: number;
  allRatesKnown: boolean;
}

/**
 * Prices runs, sharing each instance's awake time between the runs that caused it.
 * Pass every run of the instances involved (not only one document's), so idle
 * gaps end at the next job, whoever's it was.
 */
export function priceRuns(runs: MeteredRun[], nowEpochSeconds: number): Map<string, PricedRun> {
  const out = new Map<string, PricedRun>();
  const active = new Map<string, number>();
  const tail = new Map<string, number>();
  const tailOpen = new Map<string, boolean>();
  const boot = new Map<string, number>();

  const byInstance = new Map<string, MeteredRun[]>();
  for (const r of runs) {
    const key = r.instanceId || `solo:${r.id}`;
    const list = byInstance.get(key) ?? [];
    list.push(r);
    byInstance.set(key, list);
  }

  for (const list of byInstance.values()) {
    list.sort((a, b) => a.startedAt - b.startedAt);

    // Boot: the first job an instance served paid for its start-up.
    for (const r of list) {
      if (r.coldStart && r.instanceStartedAt !== null && r.instanceStartedAt > 0) {
        const s = Math.min(CONTAINER.maxBootSeconds, Math.max(0, r.startedAt - r.instanceStartedAt));
        boot.set(r.id, s);
      }
    }

    // Sweep the instance's timeline. Busy segments are split evenly between the
    // runs in them; an idle gap belongs to the run that ended last before it.
    const points = Array.from(
      new Set(list.flatMap((r) => [r.startedAt, Math.max(r.startedAt, r.endedAt)]))
    ).sort((a, b) => a - b);

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const seg = b - a;
      if (seg <= 0) continue;
      const busy = list.filter((r) => r.startedAt <= a && Math.max(r.startedAt, r.endedAt) >= b);
      if (busy.length > 0) {
        for (const r of busy) active.set(r.id, (active.get(r.id) ?? 0) + seg / busy.length);
      } else {
        const last = lastEndedBefore(list, a);
        if (last) {
          tail.set(last.id, (tail.get(last.id) ?? 0) + Math.min(seg, CONTAINER.sleepAfterSeconds));
        }
      }
    }

    // After the instance's last job: awake until sleepAfter, or until now.
    const end = points[points.length - 1];
    if (end !== undefined) {
      const last = lastEndedBefore(list, end);
      if (last) {
        const since = Math.max(0, nowEpochSeconds - end);
        tail.set(last.id, (tail.get(last.id) ?? 0) + Math.min(since, CONTAINER.sleepAfterSeconds));
        tailOpen.set(last.id, since < CONTAINER.sleepAfterSeconds);
      }
    }
  }

  for (const r of runs) {
    const activeSeconds = active.get(r.id) ?? 0;
    const bootSeconds = boot.get(r.id) ?? 0;
    const tailSeconds = tail.get(r.id) ?? 0;
    const gem = geminiCostUsd(r.gemini, r.startedAt);
    // CPU is measured container-wide; when runs overlap, scale by this run's share.
    const share = r.wallSeconds > 0 ? Math.min(1, activeSeconds / r.wallSeconds) : 1;
    const cpuUsd = r.cpuSeconds * share * CF_RATES.cpuPerVcpuSecond;
    const awakeUsd = (activeSeconds + bootSeconds + tailSeconds) * AWAKE_RATE_PER_SECOND;
    out.set(r.id, {
      id: r.id,
      documentId: r.documentId,
      jobType: r.jobType,
      activeSeconds,
      bootSeconds,
      tailSeconds,
      tailOpen: tailOpen.get(r.id) ?? false,
      geminiUsd: gem.usd,
      awakeUsd,
      cpuUsd,
      totalUsd: gem.usd + awakeUsd + cpuUsd,
      allRatesKnown: gem.allRatesKnown,
    });
  }
  return out;
}

function lastEndedBefore(list: MeteredRun[], t: number): MeteredRun | null {
  let best: MeteredRun | null = null;
  for (const r of list) {
    const end = Math.max(r.startedAt, r.endedAt);
    if (end <= t && (!best || end > Math.max(best.startedAt, best.endedAt))) best = r;
  }
  return best;
}

export function formatUsd(usd: number): string {
  if (usd === 0) return "$0";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}
