"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CircleCheckIcon } from "@/components/icons";
import { AGENCY_SUBSCRIPTION, FREE_TRIAL_PAGES, PACKS, formatUsd } from "@/data/plans";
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
type EntityType =
  | "public_50k"
  | "public_under_50k"
  | "clinic_15_plus"
  | "clinic_under_15"
  | "agency";

const ENTITY_META: Record<
  EntityType,
  {
    short: string;
    label: string;
    rule: string;
    deadline: string;
    note: string;
    preferMonthly?: boolean;
  }
> = {
  public_50k: {
    short: "50k+ Gov / Uni",
    label: "Public entity (50,000+ population) or public university",
    rule: "DOJ ADA Title II (28 CFR Part 35)",
    deadline: "April 26, 2027",
    note: "Applies to active syllabi, handbooks, permits, policies, and board packets. Under $1,000 P-card packs avoid slow IT procurement.",
  },
  public_under_50k: {
    short: "<50k Town / District",
    label: "Small town (<50,000) or special district (water, fire, library, transit)",
    rule: "DOJ ADA Title II",
    deadline: "April 26, 2028",
    note: "Start with active forms, notices and meeting packets. State requirements can have different dates.",
  },
  clinic_15_plus: {
    short: "15+ Staff Clinic",
    label: "Healthcare clinic (15+ employees, Medicare/Medicaid)",
    rule: "HHS Section 504 Web & Document Rule",
    deadline: "May 11, 2027",
    note: "Built for blank patient intake forms, consent packets, and care guides only — never upload patient data (HIPAA/PHI).",
  },
  clinic_under_15: {
    short: "<15 Staff Clinic",
    label: "Small healthcare clinic (under 15 employees, Medicare/Medicaid)",
    rule: "HHS Section 504 Web & Document Rule",
    deadline: "May 10, 2028",
    note: "Publish blank intake packets as mobile-friendly WCAG HTML web forms + fillable PDF/UA-1. Never upload patient PHI.",
  },
  agency: {
    short: "Web Agency",
    label: "WordPress / Drupal agency or freelance web designer",
    rule: "Ongoing client PDF remediation retainers",
    deadline: "Rolling client launches",
    note: "Our $49/month Agency / Team plan includes 200 rolling pages/month ($0.245/page) with clean semantic HTML for WordPress & Drupal.",
    preferMonthly: true,
  },
};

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
    label: "Standard digital (syllabi, agendas, policies, care guides)",
    short: "Standard text",
    agencyLow: 5,
    agencyHigh: 8,
    acrobatMinutesPerPage: 8,
    studioMinutesPerPage: 0.35,
  },
  scanned: {
    label: "Scanned PDFs, multi-column readings & handouts",
    short: "Scans & handouts",
    agencyLow: 8,
    agencyHigh: 20,
    acrobatMinutesPerPage: 16,
    studioMinutesPerPage: 0.75,
  },
  forms: {
    label: "Tables & blank fillable intake / permit forms",
    short: "Tables & forms",
    agencyLow: 15,
    agencyHigh: 45,
    acrobatMinutesPerPage: 25,
    studioMinutesPerPage: 0.85,
  },
};

const PRESET_PAGES = [20, 60, 200, 300, 1500, 5000] as const;

function computeBestPdftouaOption(
  pages: number,
  preferMonthly: boolean,
  multipleFiles: boolean
): {
  label: string;
  cost: number;
  effectivePerPage: number;
  leftoverPages: number;
  underPcard: boolean;
  ctaHref: string;
  isMonthly?: boolean;
} {
  if (!multipleFiles && pages <= FREE_TRIAL_PAGES) {
    return {
      label: `1st document free (up to ${FREE_TRIAL_PAGES} pages)`,
      cost: 0,
      effectivePerPage: 0,
      leftoverPages: 0,
      underPcard: true,
      ctaHref: "/pricing",
    };
  }

  if (preferMonthly && pages > 60 && pages <= AGENCY_SUBSCRIPTION.pagesPerMonth) {
    return {
      label: `${AGENCY_SUBSCRIPTION.name} (${AGENCY_SUBSCRIPTION.pagesPerMonth} pages/mo, ${formatUsd(AGENCY_SUBSCRIPTION.perPageUsd)}/p)`,
      cost: AGENCY_SUBSCRIPTION.priceUsd,
      effectivePerPage: AGENCY_SUBSCRIPTION.priceUsd / pages,
      leftoverPages: AGENCY_SUBSCRIPTION.pagesPerMonth - pages,
      underPcard: true,
      ctaHref: `/credits?plan=${AGENCY_SUBSCRIPTION.code}`,
      isMonthly: true,
    };
  }

  const largestPack = PACKS[PACKS.length - 1]!;
  const multiCount = Math.ceil(pages / largestPack.pages);
  const multiCost = multiCount * largestPack.priceUsd;
  const multiPages = multiCount * largestPack.pages;

  let best = {
    label:
      multiCount === 1
        ? `${largestPack.name} — ${largestPack.pages.toLocaleString("en-US")}-page pack (${formatUsd(largestPack.perPageUsd)}/page)`
        : `${multiCount}× ${largestPack.name} packs (${formatUsd(largestPack.perPageUsd)}/page) or custom PO`,
    cost: multiCost,
    effectivePerPage: multiCost / pages,
    leftoverPages: multiPages - pages,
    underPcard: multiCost < 1000,
    ctaHref: multiCount === 1 ? `/credits?pack=${largestPack.code}` : "/procurement#invoice",
    isMonthly: false,
  };

  for (const pack of PACKS) {
    if (pack.pages >= pages && pack.priceUsd <= best.cost) {
      best = {
        label: `${pack.name} — ${pack.pages.toLocaleString("en-US")}-page pack (${formatUsd(pack.perPageUsd)}/page)`,
        cost: pack.priceUsd,
        effectivePerPage: pack.priceUsd / pages,
        leftoverPages: pack.pages - pages,
        underPcard: pack.priceUsd < 1000,
        ctaHref: `/credits?pack=${pack.code}`,
        isMonthly: false,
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
  const [entity, setEntity] = useState<EntityType>("public_under_50k");
  const [pages, setPages] = useState<number>(300);
  const [multipleFiles, setMultipleFiles] = useState(false);
  const [complexity, setComplexity] = useState<Complexity>("standard");
  const [hourlyRate, setHourlyRate] = useState<number>(45);

  useEffect(() => {
    const match = /^#pages=([1-9]\d{0,4})(&batch=1)?$/.exec(window.location.hash);
    if (!match || Number(match[1]) > 30000) return;
    setPages(Number(match[1]));
    setMultipleFiles(Boolean(match[2]));
    document.getElementById("calc-pages")?.scrollIntoView({ block: "center" });
  }, []);

  const calc = useMemo(() => {
    const safePages = Math.max(1, Math.min(30000, Number.isFinite(pages) ? Math.round(pages) : 60));
    const safeRate = Math.max(15, Math.min(150, Number.isFinite(hourlyRate) ? hourlyRate : 45));
    const meta = COMPLEXITY_META[complexity];
    const entityMeta = ENTITY_META[entity];

    const ours = computeBestPdftouaOption(safePages, Boolean(entityMeta.preferMonthly), multipleFiles);
    const agencyLow = safePages * meta.agencyLow;
    const agencyHigh = safePages * meta.agencyHigh;

    const acrobatHours = (safePages * meta.acrobatMinutesPerPage) / 60;
    const acrobatLabor = Math.round(acrobatHours * safeRate);

    const studioReviewHours = (safePages * meta.studioMinutesPerPage) / 60;
    const savingsVsAgency = Math.max(0, agencyLow - ours.cost);
    const savingsPct = agencyLow > 0 ? Math.round((savingsVsAgency / agencyLow) * 100) : 0;

    return {
      safePages,
      safeRate,
      meta,
      entityMeta,
      ours,
      agencyLow,
      agencyHigh,
      acrobatHours,
      acrobatLabor,
      studioReviewHours,
      savingsVsAgency,
      savingsPct,
    };
  }, [entity, pages, complexity, hourlyRate, multipleFiles]);

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Controls */}
        <div className={`${RAISED} min-w-0 flex flex-col gap-6 p-5 sm:p-6`}>
          <div>
            <p className={LABEL}>Organization type &amp; compliance deadline</p>
            <div role="radiogroup" aria-label="Organization type" className={`${SEGMENTS} mt-2.5 flex-wrap`}>
              {(Object.keys(ENTITY_META) as EntityType[]).map((key) => {
                const selected = entity === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setEntity(key)}
                    className={`${SEGMENT} ${selected ? SEGMENT_ON : SEGMENT_OFF}`}
                  >
                    {ENTITY_META[key].short}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 rounded-xl border border-edge/[0.07] bg-surface-2 px-3.5 py-2.5 text-[12.5px] leading-[1.5]">
              <p className="font-medium text-ink">
                {calc.entityMeta.rule} · Deadline:{" "}
                <span className="text-primary-text">{calc.entityMeta.deadline}</span>
              </p>
              <p className="mt-0.5 text-ink-5">{calc.entityMeta.note}</p>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="calc-pages" className={LABEL}>
                Total PDF pages to remediate
              </label>
              <span className="text-[13px] font-medium tabular-nums text-primary-text">
                {calc.safePages.toLocaleString("en-US")} {calc.safePages === 1 ? "page" : "pages"}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-3">
              <input
                id="calc-pages"
                type="number"
                min={1}
                max={30000}
                value={pages}
                onChange={(e) => setPages(Number(e.target.value) || 1)}
                className={`${FIELD} max-w-[130px] tabular-nums`}
              />
              <div className="flex flex-wrap gap-1.5">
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
            <label className="mt-3 flex items-center gap-2 text-sm text-ink-3">
              <input type="checkbox" checked={multipleFiles} onChange={e => setMultipleFiles(e.target.checked)} />
              Multiple PDFs (estimate without the single-file trial)
            </label>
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
              <span>$120/hr (agency/consultant)</span>
            </div>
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
                  Under $1,000 before tax
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[40px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
                {formatUsd(calc.ours.cost)}
                {calc.ours.isMonthly && <span className="text-[18px] font-normal text-ink-5">/mo</span>}
              </p>
              <p className="text-[14px] text-ink-5">{calc.ours.label}</p>
            </div>

            <p className="mt-2.5 text-[13.5px] leading-[1.55] text-ink-5">
              Est. Review Studio spot-check time:{" "}
              <strong className="font-medium text-ink">{formatHours(calc.studioReviewHours)}</strong>.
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
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Try 1 file free (up to 5 pages)
                <ArrowChip />
              </Link>
              <Link href={calc.ours.ctaHref} className={SECONDARY}>
                {calc.ours.cost === 0 ? "View all packs" : "Get this plan"}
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
                <p className="text-[14.5px] font-medium text-ink">CivicPlus DocAccess / Enterprise suites</p>
                <p className="text-[12.5px] text-ink-6">
                  DocAccess ($3,000/yr + $500 setup min) or Equidox / CommonLook annual contracts
                </p>
              </div>
              <p className="text-[15px] font-medium tabular-nums text-ink-5">$3,000 – $15,000+ / yr</p>
            </div>
          </div>

          <p className="text-[12.5px] leading-[1.5] text-ink-6">
            1 page = 1 credit, scanned or not — every rebuild passes all 87 automated PDF/UA-1 checks plus Review
            Studio, WCAG 2.1 AA HTML, and Canvas snippet. Need 5,000+ pages?{" "}
            <Link href="/procurement#invoice" className={INLINE_LINK}>
              Request a custom invoice or PO
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
