import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { isOwner } from "@/lib/accounts/owner";
import { listRecentEngineRuns, toMeteredRun, type EngineRunRow } from "@/lib/a11y/engine-runs";
import { AWAKE_RATE_PER_SECOND, formatUsd, priceRuns, type PricedRun } from "@/lib/a11y/run-cost";
import { PLAN_LIST } from "@/data/plans";
import { COLUMN, FOCUS, PageHeader, PLATE, RAISED } from "@/components/app/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Costs", robots: { index: false, follow: false } };

const TH = "whitespace-nowrap px-3 py-2.5 text-left text-[12px] font-medium text-ink-6 first:pl-4 last:pr-4";
const TD = "whitespace-nowrap px-3 py-2.5 text-[13.5px] tabular-nums text-ink-3 first:pl-4 last:pr-4";

function tokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function seconds(s: number): string {
  if (s >= 3600) return `${(s / 3600).toFixed(1)} h`;
  if (s >= 60) return `${(s / 60).toFixed(1)} min`;
  return `${s.toFixed(1)} s`;
}

function when(epoch: number): string {
  return new Date(epoch * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

interface DocTotals {
  documentId: string;
  filename: string;
  pages: number;
  runs: number;
  inTok: number;
  outTok: number;
  thinkTok: number;
  active: number;
  boot: number;
  idle: number;
  gemini: number;
  container: number;
  total: number;
  tailOpen: boolean;
  allKnown: boolean;
  last: number;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={`${RAISED} flex flex-col gap-1 p-4 sm:p-5`}>
      <p className="text-[13px] text-ink-6">{label}</p>
      <p className="text-[26px] font-medium tracking-[-0.035em] text-ink tabular-nums">{value}</p>
      {note && <p className="text-[12.5px] leading-[1.45] text-ink-6">{note}</p>}
    </div>
  );
}

export default async function CostsPage() {
  const session = await requireSession("/admin/costs");
  if (!isOwner(session.user.id)) notFound();

  const bindings = await getBindings();
  const rows: EngineRunRow[] = bindings ? await listRecentEngineRuns(bindings.db, 500) : [];
  const now = Math.floor(Date.now() / 1000);
  const priced = priceRuns(rows.map(toMeteredRun), now);

  const byDoc = new Map<string, DocTotals>();
  let gemini = 0;
  let container = 0;
  let allKnown = true;
  for (const row of rows) {
    const p = priced.get(row.id);
    if (!p) continue;
    gemini += p.geminiUsd;
    container += p.awakeUsd + p.cpuUsd;
    if (!p.allRatesKnown) allKnown = false;
    const d =
      byDoc.get(row.documentId) ??
      ({
        documentId: row.documentId,
        filename: row.filename ?? "Deleted document",
        pages: 0,
        runs: 0,
        inTok: 0,
        outTok: 0,
        thinkTok: 0,
        active: 0,
        boot: 0,
        idle: 0,
        gemini: 0,
        container: 0,
        total: 0,
        tailOpen: false,
        allKnown: true,
        last: 0,
      } satisfies DocTotals);
    d.runs += 1;
    // Pages fixed: what the extract run reported, else the document's own count. Free checks fix nothing,
    // so their cost is spread over the pages that were paid for.
    if (row.jobType === "extract") d.pages = Math.max(d.pages, row.pages ?? row.pageCount ?? 0);
    d.inTok += row.geminiInputTokens;
    d.outTok += row.geminiOutputTokens;
    d.thinkTok += row.geminiThinkingTokens;
    d.active += p.activeSeconds;
    d.boot += p.bootSeconds;
    d.idle += p.tailSeconds;
    d.gemini += p.geminiUsd;
    d.container += p.awakeUsd + p.cpuUsd;
    d.total += p.totalUsd;
    d.tailOpen ||= p.tailOpen;
    d.allKnown &&= p.allRatesKnown;
    d.last = Math.max(d.last, row.startedAt);
    byDoc.set(row.documentId, d);
  }
  const docs = [...byDoc.values()].sort((a, b) => b.last - a.last);
  const total = gemini + container;
  const pagesFixed = docs.reduce((n, d) => n + d.pages, 0);
  const perPage = pagesFixed > 0 ? total / pagesFixed : 0;
  const cheapest = Math.min(...PLAN_LIST.map((p) => p.priceUsd / p.pages));
  const margin = perPage > 0 ? 1 - perPage / cheapest : null;

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <PageHeader heading="Costs." aside="What each document cost to run." />

      {rows.length === 0 ? (
        <p className={`${PLATE} px-5 py-10 text-center text-[14px] text-ink-6`}>
          No runs recorded yet. Every check, fix and build from now on shows up here.
        </p>
      ) : (
        <>
          <section aria-label="Totals" className={`${PLATE} grid gap-1.5 p-1.5 sm:grid-cols-2 lg:grid-cols-4`}>
            <Stat label={`Total, last ${rows.length} runs`} value={formatUsd(total)} />
            <Stat label="Gemini" value={formatUsd(gemini)} note={allKnown ? undefined : "Some runs used a model with no rate on file."} />
            <Stat label="Container" value={formatUsd(container)} note={`${formatUsd(AWAKE_RATE_PER_SECOND * 3600)} an hour awake, plus CPU`} />
            <Stat
              label="Per page fixed"
              value={perPage > 0 ? formatUsd(perPage) : "—"}
              note={
                margin === null
                  ? undefined
                  : `Your cheapest page sells for ${formatUsd(cheapest)}: ${Math.round(margin * 100)}% margin.`
              }
            />
          </section>

          <section aria-labelledby="docs-heading" className="flex flex-col gap-3">
            <h2 id="docs-heading" className="px-1 text-[17px] font-medium tracking-[-0.02em] text-ink">
              By document.
            </h2>
            <div className={`${PLATE} p-1.5`}>
              <div tabIndex={0} role="region" aria-label="Cost by document" className={`${RAISED} overflow-x-auto ${FOCUS}`}>
                <table className="w-full border-collapse">
                  <thead className="border-b border-edge/[0.07]">
                    <tr>
                      <th className={TH}>Document</th>
                      <th className={`${TH} text-right`}>Pages</th>
                      <th className={`${TH} text-right`}>Runs</th>
                      <th className={`${TH} text-right`}>Tokens in · out · thinking</th>
                      <th className={`${TH} text-right`}>Awake: active · boot · idle</th>
                      <th className={`${TH} text-right`}>Gemini</th>
                      <th className={`${TH} text-right`}>Container</th>
                      <th className={`${TH} text-right`}>Total</th>
                      <th className={`${TH} text-right`}>Per page</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge/[0.07]">
                    {docs.map((d) => (
                      <tr key={d.documentId}>
                        <td className={`${TD} max-w-[260px] truncate`}>
                          <Link href={`/documents/${d.documentId}`} className={`rounded text-ink hover:underline ${FOCUS}`}>
                            {d.filename}
                          </Link>
                        </td>
                        <td className={`${TD} text-right`}>{d.pages || "—"}</td>
                        <td className={`${TD} text-right`}>{d.runs}</td>
                        <td className={`${TD} text-right`}>
                          {tokens(d.inTok)} · {tokens(d.outTok)} · {tokens(d.thinkTok)}
                        </td>
                        <td className={`${TD} text-right`}>
                          {seconds(d.active)} · {seconds(d.boot)} · {seconds(d.idle)}
                          {d.tailOpen && <span className="text-ink-6">+</span>}
                        </td>
                        <td className={`${TD} text-right`}>{formatUsd(d.gemini)}</td>
                        <td className={`${TD} text-right`}>{formatUsd(d.container)}</td>
                        <td className={`${TD} text-right font-medium text-ink`}>{formatUsd(d.total)}</td>
                        <td className={`${TD} text-right`}>{d.pages > 0 ? formatUsd(d.total / d.pages) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section aria-labelledby="runs-heading" className="flex flex-col gap-3">
            <h2 id="runs-heading" className="px-1 text-[17px] font-medium tracking-[-0.02em] text-ink">
              Runs.
            </h2>
            <div className={`${PLATE} p-1.5`}>
              <div tabIndex={0} role="region" aria-label="Recent runs" className={`${RAISED} overflow-x-auto ${FOCUS}`}>
                <table className="w-full border-collapse">
                  <thead className="border-b border-edge/[0.07]">
                    <tr>
                      <th className={TH}>Started (UTC)</th>
                      <th className={TH}>Document</th>
                      <th className={TH}>Job</th>
                      <th className={`${TH} text-right`}>Wall</th>
                      <th className={`${TH} text-right`}>CPU</th>
                      <th className={`${TH} text-right`}>Gemini calls</th>
                      <th className={`${TH} text-right`}>Tokens in · out</th>
                      <th className={`${TH} text-right`}>Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge/[0.07]">
                    {rows.slice(0, 100).map((row) => {
                      const p: PricedRun | undefined = priced.get(row.id);
                      return (
                        <tr key={row.id}>
                          <td className={TD}>{when(row.startedAt)}</td>
                          <td className={`${TD} max-w-[220px] truncate`}>{row.filename ?? "Deleted document"}</td>
                          <td className={TD}>
                            {row.jobType}
                            {row.outcome !== "ok" && <span className="text-bad"> · {row.outcome}</span>}
                            {row.coldStart ? <span className="text-ink-6"> · cold</span> : null}
                          </td>
                          <td className={`${TD} text-right`}>{seconds(row.wallSeconds)}</td>
                          <td className={`${TD} text-right`}>{seconds(row.cpuSeconds)}</td>
                          <td className={`${TD} text-right`}>
                            {row.geminiCalls}
                            {row.geminiErrors > 0 && <span className="text-ink-6"> ({row.geminiErrors} retried)</span>}
                          </td>
                          <td className={`${TD} text-right`}>
                            {tokens(row.geminiInputTokens)} · {tokens(row.geminiOutputTokens + row.geminiThinkingTokens)}
                          </td>
                          <td className={`${TD} text-right font-medium text-ink`}>{p ? formatUsd(p.totalUsd) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <ul className="flex max-w-[78ch] flex-col gap-1.5 px-1 text-[13px] leading-[1.55] text-ink-6">
            <li>
              Gross cost, before the allowance Workers Paid includes each month (25 GiB-hours memory, 375 vCPU-minutes,
              200 GB-hours disk). The web Worker, D1 and R2 add fractions of a cent per document and aren&apos;t counted.
            </li>
            <li>
              Container: memory and disk for every second the instance is awake (boot, work, and up to 6 minutes idle
              before it sleeps), CPU only while working. Jobs that overlap on one instance split that time. Idle time
              goes to the run before it; a + means the instance may still be awake.
            </li>
            <li>
              Gemini: tokens from each response, thinking billed as output, at the rate on the run&apos;s date. Rates
              double on 1 January 2027.
            </li>
          </ul>
        </>
      )}
    </div>
  );
}
