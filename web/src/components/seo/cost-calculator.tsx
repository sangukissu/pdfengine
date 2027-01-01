"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowChip, FIELD, FOCUS, INLINE_LINK, LABEL, PLATE, PRIMARY, RAISED,
  SEGMENT, SEGMENT_OFF, SEGMENT_ON,
} from "@/components/app/ui";
import { AGENCY_SUBSCRIPTION as monthly, FREE_TRIAL_PAGES } from "@/data/plans";
import { GET_STARTED_HREF } from "@/data/site";
import { MAX_PAGES_PER_JOB, MAX_TOTAL_PAGES } from "@/lib/a11y/limits";
import { laborCost, parseAmount, parsePages, purchaseFor, usd } from "@/lib/seo/cost-estimate";
import { MAX_ESTIMATE_PAGES } from "@/lib/seo/pack-estimate";
import { CalculatorDeadlines } from "./calculator-deadlines";
import { VendorQuote } from "./vendor-quote";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format;
const hint = "text-[13px] leading-relaxed text-ink-5";

function duration(hours: number) {
  const minutes = Math.round(hours * 6000) / 100;
  if (minutes > 0 && minutes < 60) return minutes === 1 ? "1 minute" : `${number(minutes)} minutes`;
  return hours === 1 ? "1 hour" : `${number(hours)} hours`;
}

function BudgetField({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const invalid = parseAmount(value) === null;
  return (
    <label className={`${LABEL} space-y-1.5`}>
      <span>{label}</span>
      <input inputMode="decimal" autoComplete="off" className={`${FIELD} w-full`}
        value={value} aria-invalid={invalid} onChange={event => onChange(event.target.value)} />
      {invalid && <span className={hint}>Enter zero or a positive number with up to two decimals.</span>}
    </label>
  );
}

export function PdfCostCalculator() {
  const [count, setCount] = useState("300");
  const [trialExcluded, setTrialExcluded] = useState(false);
  const [rate, setRate] = useState("45");
  const [review, setReview] = useState("2");
  const [manual, setManual] = useState("8");

  useEffect(() => {
    const match = /^#pages=(\d+)(&batch=1)?$/.exec(window.location.hash);
    if (!match) return;
    setCount(match[1]!);
    setTrialExcluded(Boolean(match[2]));
    document.getElementById("calc-pages")?.scrollIntoView({ block: "center" });
  }, []);

  const pages = parsePages(count);
  const purchase = useMemo(() => pages && purchaseFor(pages, trialExcluded), [pages, trialExcluded]);
  const hourly = parseAmount(rate);
  const reviewTime = parseAmount(review);
  const manualTime = parseAmount(manual);
  const staff = pages && hourly !== null && reviewTime !== null ? laborCost(pages, reviewTime, hourly) : null;
  const inHouse = pages && hourly !== null && manualTime !== null ? laborCost(pages, manualTime, hourly) : null;
  const total = purchase && staff ? purchase.cost + staff.cost : null;

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className={`${RAISED} flex min-w-0 flex-col gap-6 p-5 sm:p-6`}>
          <div className="space-y-2">
            <label htmlFor="calc-pages" className={LABEL}>Total PDF pages to remediate</label>
            <input id="calc-pages" inputMode="numeric" autoComplete="off" className={`${FIELD} w-full`}
              value={count} aria-invalid={!pages} aria-describedby="page-help"
              onChange={event => setCount(event.target.value)} />
            <p id="page-help" className={hint}>
              {pages ? <>
                Count all files and repeat conversions in your project.
                {pages > MAX_PAGES_PER_JOB && ` Process up to ${MAX_PAGES_PER_JOB} pages at a time.`}
                {pages > MAX_TOTAL_PAGES && ` Split files longer than ${MAX_TOTAL_PAGES} pages first.`}
              </> : `Enter a whole number from 1 to ${number(MAX_ESTIMATE_PAGES)}.`}
            </p>
            <div className="flex flex-wrap gap-1">
              {[20, 60, 200, 300, 1500, 5000].map(preset => (
                <button key={preset} type="button" aria-pressed={pages === preset}
                  className={`${SEGMENT} rounded-full ${pages === preset ? SEGMENT_ON : SEGMENT_OFF}`}
                  onClick={() => setCount(String(preset))}>{number(preset)}</button>
              ))}
            </div>
            {pages && pages <= FREE_TRIAL_PAGES && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={trialExcluded} className={FOCUS}
                  onChange={event => setTrialExcluded(event.target.checked)} />
                Multiple PDFs or free trial already used
              </label>
            )}
          </div>
          <fieldset className="space-y-3">
            <legend className="font-medium">Staff time</legend>
            <p className={hint}>
              These are example inputs. Time a sample from your own files, including any corrections and final checks.
              Scans, tables and forms may take longer.
            </p>
            <BudgetField label="Staff cost per hour (USD)" value={rate} onChange={setRate} />
            <BudgetField label="Review after PDFtoUA (minutes per page)" value={review} onChange={setReview} />
            <BudgetField label="Manual repair and review (minutes per page)" value={manual} onChange={setManual} />
          </fieldset>
          <CalculatorDeadlines />
        </div>

        <div className={`${RAISED} flex min-w-0 flex-col gap-5 p-5 sm:p-6`}>
          <div className="rounded-2xl border border-primary/20 bg-surface-2 p-4 sm:p-5">
            <h2 className={LABEL}>PDFtoUA project cost including staff review</h2>
            <p role="status" className="mt-2">
              {pages && total !== null ? <>
                <strong className="block break-words text-4xl font-semibold tracking-tight tabular-nums">
                  {usd(total)}
                </strong>
                {usd(total / pages)} per requested page before tax
              </> : "Check the page count, hourly rate and review time for a total."}
            </p>
            {purchase && pages && (
              <dl className="mt-4 space-y-3 border-t border-edge/10 pt-4 text-sm">
                <div>
                  <dt className="font-medium">One-time purchase · {usd(purchase.cost)}</dt>
                  <dd className={hint}>{purchase.label}. {usd(purchase.cost / pages)} per requested page.
                    {purchase.leftoverPages > 0 && ` ${number(purchase.leftoverPages)} unused credits stay in your account.`}
                  </dd>
                </div>
                {staff && <div>
                  <dt className="font-medium">Staff review · {usd(staff.cost)}</dt>
                  <dd className={hint}>{duration(staff.hours)} at {usd(hourly!)} per hour</dd>
                </div>}
              </dl>
            )}
          </div>
          {purchase && (
            <div className="flex flex-wrap items-center gap-4">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                {purchase.cost === 0 ? "Try one PDF free" : "Start with one PDF"} <ArrowChip />
              </Link>
              {purchase.cost > 0 && <Link href={purchase.ctaHref} className={INLINE_LINK}>
                {purchase.ctaHref === "/pricing" ? "Compare packs" : "View selected pack"}
              </Link>}
            </div>
          )}
          {pages && purchase && purchase.cost > 0 && pages <= monthly.pagesPerMonth && (
            <p className={hint}>
              For recurring work, <Link className={INLINE_LINK} href={`/credits?plan=${monthly.code}`}>{monthly.name}</Link>
              {" "}costs {usd(monthly.priceUsd)} per month for {monthly.pagesPerMonth} pages.
              This separate subscription renews monthly and is excluded from the total.
            </p>
          )}
          <div className="space-y-1">
            <h3 className="font-medium">Manual in-house alternative</h3>
            <p role="status" className="text-sm">{inHouse
              ? `${usd(inHouse.cost)} in labor for ${duration(inHouse.hours)} of repair and review.`
              : "Check the page count, hourly rate and manual repair time."}</p>
            <p className={hint}>Add any software licenses, training or independent testing to your budget separately.</p>
          </div>
          <VendorQuote total={total} />
          <p className={hint}>Check your purchasing limits. <Link href="/procurement#invoice" className={INLINE_LINK}>
            Invoice and purchase order options
          </Link></p>
        </div>
      </div>
    </div>
  );
}
