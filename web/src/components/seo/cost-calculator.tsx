"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheckIcon } from "@/components/icons";
import { MIN_PAGES_PER_PURCHASE, PACKS, PAGE_PRICE_USD, formatUsd } from "@/data/plans";
import { GET_STARTED_HREF } from "@/data/site";
import {
  ArrowChip,
  FIELD,
  FOCUS,
  INLINE_LINK,
  LABEL,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SEGMENT,
  SEGMENTS,
  SEGMENT_OFF,
  SEGMENT_ON,
} from "@/components/app/ui";

type Complexity = "standard" | "scanned" | "forms";

const COMPLEXITY_META: Record<
  Complexity,
  {
    label: string;
    short: string;
    agencyLow: number;
    agencyHigh: number;
    acrobatMinutesPerPage: number;
    studioMinutesPerPage: number;
  }
> = {
  standard: {
    label: "Standard digital (syllabi, agendas, policies)",
    short: "Standard text",
    agencyLow: 5,
    agencyHigh: 10,
    acrobatMinutesPerPage: 8,
    studioMinutesPerPage: 0.35,
  },
  scanned: {
    label: "Scanned PDFs, multi-column & STEM math",
    short: "Scans & STEM",
    agencyLow: 10,
    agencyHigh: 22,
    acrobatMinutesPerPage: 16,
    studioMinutesPerPage: 0.75,
  },
  forms: {
    label: "Tables & fillable PDF forms",
    short: "Tables & forms",
    agencyLow: 15,
    agencyHigh: 45,
    acrobatMinutesPerPage: 25,
    studioMinutesPerPage: 0.85,
  },
};

const PRESET_PAGES = [20, 60, 300, 1500, 6000] as const;

function computeBestPdftouaOption(pages: number): {
  label: string;
  cost: number;
  effectivePerPage: number;
  leftoverPages: number;
  underPcard: boolean;
  ctaHref: string;
} {
  const billableSingle = Math.max(MIN_PAGES_PER_PURCHASE, pages);
  const perDocCost = billableSingle * PAGE_PRICE_USD;
  const largestPack = PACKS[PACKS.length - 1]!;
  const multiCount = Math.ceil(pages / largestPack.pages);
  const multiCost = multiCount * largestPack.priceUsd;
  const multiPages = multiCount * largestPack.pages;

  // Consider pay-per-doc (up to 1,000 pages) and every pack (or multiples of the largest pack)
  let best = {
    label:
      pages <= 1000
        ? `Pay per document ($0.50/page)`
        : multiCount === 1
          ? `${largestPack.pages.toLocaleString("en-US")}-page pack (${formatUsd(largestPack.perPageUsd)}/page)`
          : `${multiCount}× ${largestPack.pages.toLocaleString("en-US")}-page packs (${formatUsd(largestPack.perPageUsd)}/page)`,
    cost: pages <= 1000 ? perDocCost : multiCost,
    effectivePerPage: pages <= 1000 ? perDocCost / pages : multiCost / pages,
    leftoverPages: pages <= 1000 ? Math.max(0, billableSingle - pages) : multiPages - pages,
    underPcard: pages <= 1000 ? perDocCost < 5000 : multiCost < 5000,
    ctaHref:
      pages <= 1000
        ? GET_STARTED_HREF
        : multiCount === 1
          ? `/credits?pack=${largestPack.code}`
          : "/procurement#invoice",
  };

  for (const pack of PACKS) {
    if (pack.pages >= pages && pack.priceUsd <= best.cost) {
      best = {
        label: `${pack.pages.toLocaleString("en-US")}-page pack (${formatUsd(pack.perPageUsd)}/page)`,
        cost: pack.priceUsd,
        effectivePerPage: pack.priceUsd / pages,
        leftoverPages: pack.pages - pages,
        underPcard: pack.priceUsd < 5000,
        ctaHref: `/credits?pack=${pack.code}`,
      };
    }
  }

  return best;
}

function formatHours(hours: number): string {
  if (hours < 1) return `${Math.max(2, Math.round(hours * 60))} minutes`;
  if (hours < 10) return `${hours.toFixed(1)} hours`;
  return `${Math.round(hours).toLocaleString("en-US")} hours`;
}

export function PdfCostCalculator() {
  const [pages, setPages] = useState<number>(300);
  const [complexity, setComplexity] = useState<Complexity>("scanned");
  const [hourlyRate, setHourlyRate] = useState<number>(45);

  const calc = useMemo(() => {
    const safePages = Math.max(6, Math.min(30000, Number.isFinite(pages) ? Math.round(pages) : 60));
    const safeRate = Math.max(15, Math.min(150, Number.isFinite(hourlyRate) ? hourlyRate : 45));
    const meta = COMPLEXITY_META[complexity];

    const ours = computeBestPdftouaOption(safePages);
    const agencyLow = safePages * meta.agencyLow;
    const agencyHigh = safePages * meta.agencyHigh;
    const agencyMid = Math.round((agencyLow + agencyHigh) / 2);

    const acrobatHours = (safePages * meta.acrobatMinutesPerPage) / 60;
    const acrobatLabor = Math.round(acrobatHours * safeRate);

    const studioReviewHours = (safePages * meta.studioMinutesPerPage) / 60;
    const savingsVsAgency = Math.max(0, agencyLow - ours.cost);
    const savingsPct = agencyLow > 0 ? Math.round((savingsVsAgency / agencyLow) * 100) : 0;

    return {
      safePages,
      safeRate,
      meta,
      ours,
      agencyLow,
      agencyHigh,
      agencyMid,
      acrobatHours,
      acrobatLabor,
      studioReviewHours,
      savingsVsAgency,
      savingsPct,
    };
  }, [pages, complexity, hourlyRate]);

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Controls */}
        <div className={`${RAISED} min-w-0 flex flex-col gap-6 p-5 sm:p-6`}>
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="calc-pages" className={LABEL}>
                Total PDF pages to remediate
              </label>
              <span className="text-[13px] font-medium tabular-nums text-primary-text">
                {calc.safePages.toLocaleString("en-US")} pages
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <input
                id="calc-pages"
                type="number"
                min={6}
                max={30000}
                value={pages}
                onChange={(e) => setPages(Number(e.target.value) || 6)}
                className={`${FIELD} max-w-[140px] tabular-nums`}
              />
              <div className="flex flex-wrap gap-2">
                {PRESET_PAGES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPages(preset)}
                    className={`touch-target relative rounded-full px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors ${FOCUS} ${
                      pages === preset
                        ? "bg-ink text-surface"
                        : "bg-surface-2 text-ink-5 hover:bg-surface-3 hover:text-ink"
                    }`}
                  >
                    {preset.toLocaleString("en-US")}p
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <p className={LABEL}>Document complexity</p>
            <div role="radiogroup" aria-label="Document complexity" className={`${SEGMENTS} mt-2.5 flex-wrap`}>
              {(Object.keys(COMPLEXITY_META) as Complexity[]).map((key) => {
                const selected = complexity === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setComplexity(key)}
                    className={`${SEGMENT} ${selected ? SEGMENT_ON : SEGMENT_OFF}`}
                  >
                    {COMPLEXITY_META[key].short}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[12.5px] text-ink-6">{calc.meta.label}</p>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="calc-rate" className={LABEL}>
                Internal staff hourly rate (for Acrobat labor comparison)
              </label>
              <span className="text-[13px] font-medium tabular-nums text-ink">${calc.safeRate}/hr</span>
            </div>
            <input
              id="calc-rate"
              type="range"
              min={20}
              max={120}
              step={5}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(Number(e.target.value))}
              className="mt-3 w-full accent-[var(--primary)]"
            />
            <div className="mt-1 flex justify-between text-[11.5px] tabular-nums text-ink-7">
              <span>$20/hr</span>
              <span>$45/hr (avg public staff)</span>
              <span>$120/hr (consultant)</span>
            </div>
          </div>

          <div className="mt-auto rounded-xl border border-edge/[0.07] bg-surface-2 p-4 text-[13px] leading-[1.55] text-ink-5">
            <p className="font-medium text-ink">Every PDFtoUA page costs the same flat rate</p>
            <p className="mt-1">
              Scans, tables, STEM math, and fillable forms carry zero complexity surcharges—and every job includes
              PDF/UA-1, WCAG 2.1 AA HTML, Canvas HTML, and Review Studio.
            </p>
          </div>
        </div>

        {/* Live Output */}
        <div className={`${RAISED} flex flex-col gap-4 p-5 sm:p-6`} aria-live="polite">
          <div className="rounded-2xl border border-primary/25 bg-surface-2 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-primary-text">Recommended PDFtoUA option</p>
              {calc.ours.underPcard && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-medium text-ink-3 shadow-[var(--plate-ring)]">
                  <CircleCheckIcon size={13} className="text-good" />
                  Fits under $5,000 P-card cap
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[40px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
                {formatUsd(calc.ours.cost)}
              </p>
              <p className="text-[14px] text-ink-5">{calc.ours.label}</p>
            </div>

            <p className="mt-2.5 text-[13.5px] leading-[1.55] text-ink-5">
              Est. Studio spot-check time: <strong className="font-medium text-ink">{formatHours(calc.studioReviewHours)}</strong>.
              {calc.ours.leftoverPages > 0 && (
                <>
                  {" "}
                  Includes{" "}
                  <strong className="font-medium text-ink">
                    {calc.ours.leftoverPages.toLocaleString("en-US")} leftover pages
                  </strong>{" "}
                  that never expire.
                </>
              )}
              {calc.savingsPct > 0 && (
                <>
                  {" "}
                  Saves at least{" "}
                  <strong className="font-medium text-good">
                    {formatUsd(calc.savingsVsAgency)} ({calc.savingsPct}%+)
                  </strong>{" "}
                  vs. manual agency quotes.
                </>
              )}
            </p>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href={calc.ours.ctaHref} className={PRIMARY}>
                Get started
                <ArrowChip />
              </Link>
              <Link href="/procurement#invoice" className={SECONDARY}>
                Request invoice / PO
              </Link>
            </div>
          </div>

          {/* Comparison rows */}
          <div className="flex flex-col divide-y divide-edge/[0.07] rounded-2xl border border-edge/[0.08] bg-surface">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
              <div>
                <p className="text-[14.5px] font-medium text-ink">Outsourced manual agency</p>
                <p className="text-[12.5px] text-ink-6">
                  ${calc.meta.agencyLow}–${calc.meta.agencyHigh}/page · 3–10+ business days turnaround
                </p>
              </div>
              <p className="text-[16px] font-medium tabular-nums text-ink">
                {formatUsd(calc.agencyLow)} – {formatUsd(calc.agencyHigh)}
              </p>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
              <div>
                <p className="text-[14.5px] font-medium text-ink">In-house Adobe Acrobat Pro (staff time)</p>
                <p className="text-[12.5px] text-ink-6">
                  ~{formatHours(calc.acrobatHours)} at ${calc.safeRate}/hr (+ ~$240/yr Acrobat license)
                </p>
              </div>
              <p className="text-[16px] font-medium tabular-nums text-ink">
                ~{formatUsd(calc.acrobatLabor)}
              </p>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3.5">
              <div>
                <p className="text-[14.5px] font-medium text-ink">Enterprise annual tagging suite</p>
                <p className="text-[12.5px] text-ink-6">
                  Equidox / CommonLook annual contract + training &amp; procurement wait
                </p>
              </div>
              <p className="text-[15px] font-medium tabular-nums text-ink-5">$2,500 – $15,000+ / yr</p>
            </div>
          </div>

          <p className="text-[12.5px] leading-[1.5] text-ink-6">
            Need more than 6,000 pages or hybrid advice?{" "}
            <Link href="/alternatives/allyant-remediation-services" className={INLINE_LINK}>
              See our 85/15 hybrid remediation playbook
            </Link>{" "}
            or{" "}
            <Link href="/procurement" className={INLINE_LINK}>
              request a custom quote
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
