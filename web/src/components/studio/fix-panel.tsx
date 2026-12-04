"use client";

import { useState } from "react";
import Link from "next/link";
import { Info, Loader2, Scissors, X } from "lucide-react";
import type { CanvasAllyCheck } from "@/lib/a11y/ast-schema";
import {
  ArrowChip,
  FIELD_SM,
  FOCUS,
  H2,
  HELP,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SECONDARY_SM,
} from "@/components/app/ui";
import { BuyPagesButton, CreditPacks } from "@/components/app/credit-packs";
import { PERSONAL_PACKS } from "@/data/plans";
import { plural } from "@/components/app/doc-status";
import { PROBLEM, goodToKnow } from "@/components/app/doc-copy";

const MAX_PAGES = 50;
const SPLIT_MAX = 150;

export interface FixOptions {
  allowHtmlConversion?: boolean;
  acknowledgeOwnerRestricted?: boolean;
  pageRangeStart?: number;
  pageRangeEnd?: number;
}

export interface SplitPart {
  id: string;
  partNumber: number;
  pageRangeStart: number;
  pageRangeEnd: number;
}

export function FixPanel({
  documentId,
  pageCount,
  firstPage,
  errorsFound,
  checks,
  mode,
  needsOwnerAck,
  ownerAckGiven,
  maxPagesPerJob,
  credits,
  retry,
  starting,
  onFix,
}: {
  documentId: string;
  pageCount: number;
  /** A part made by splitting starts later than page 1. */
  firstPage: number;
  errorsFound: number | null;
  checks: CanvasAllyCheck[];
  mode: string | null;
  needsOwnerAck: boolean;
  ownerAckGiven: boolean;
  maxPagesPerJob: number;
  credits: number;
  retry: boolean;
  starting: boolean;
  onFix: (opts: FixOptions) => void;
}) {
  const limit = Math.max(1, Math.min(MAX_PAGES, maxPagesPerJob));
  const lastPage = firstPage + pageCount - 1;
  const tooLong = pageCount > limit;

  const [ack, setAck] = useState(ownerAckGiven);
  const [from, setFrom] = useState(firstPage);
  const [to, setTo] = useState(Math.min(lastPage, firstPage + limit - 1));
  const [splitting, setSplitting] = useState(false);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [parts, setParts] = useState<SplitPart[] | null>(null);

  const rangeValid = Number.isInteger(from) && Number.isInteger(to) && from >= firstPage && to <= lastPage && to >= from;
  const selected = tooLong ? (rangeValid ? to - from + 1 : 0) : pageCount;
  const rangeTooBig = selected > limit;
  const short = Math.max(0, selected - credits);
  const ackMissing = needsOwnerAck && !ack;
  const alreadyPasses = mode === "already_compliant";
  const failing = checks.filter((c) => !c.passed && PROBLEM[c.key]);
  const note = goodToKnow(mode);

  async function split() {
    setSplitError(null);
    setSplitting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}/split`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { parts?: SplitPart[]; error?: string };
      if (!res.ok || !data.parts) throw new Error();
      setParts(data.parts);
    } catch {
      setSplitError("Couldn't split it. Try again.");
    } finally {
      setSplitting(false);
    }
  }

  function fix(allowHtmlConversion = false) {
    const opts: FixOptions = {};
    if (allowHtmlConversion) opts.allowHtmlConversion = true;
    if (needsOwnerAck) opts.acknowledgeOwnerRestricted = ack;
    if (tooLong) {
      opts.pageRangeStart = from;
      opts.pageRangeEnd = to;
    }
    onFix(opts);
  }

  const canFix = !starting && !ackMissing && selected > 0 && !rangeTooBig && short === 0;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="fix-what" className={`${PLATE} grid gap-1.5 p-1.5 lg:grid-cols-[minmax(0,1fr)_400px]`}>
        <div className={`${RAISED} p-5 sm:p-6`}>
          {alreadyPasses ? (
            <>
              <h2 id="fix-what" className={H2}>
                This PDF already passes.
                <span className="text-ink-6"> Screen readers can read it as it is.</span>
              </h2>
              <p className="mt-3 text-[14.5px] leading-[1.6] text-ink-5">
                There&apos;s nothing to fix. If you also want it as an accessible web page, we can make one.
              </p>
            </>
          ) : (
            <>
              <h2 id="fix-what" className={H2}>
                {errorsFound ? `${plural(errorsFound, "accessibility error")}.` : "Here's what's wrong."}
                {errorsFound ? <span className="text-ink-6"> Here&apos;s what they come down to.</span> : null}
              </h2>
              {failing.length > 0 ? (
                <ul className="mt-5 flex flex-col gap-2.5">
                  {failing.map((c) => (
                    <li key={c.key} className="flex items-start gap-3 text-[14.5px] leading-[1.55] text-ink-3">
                      <span aria-hidden="true" className="mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full bg-surface-3">
                        <X className="size-3 text-bad" strokeWidth={2.5} />
                      </span>
                      {PROBLEM[c.key]}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[14.5px] leading-[1.6] text-ink-5">
                  Screen readers will trip over parts of it.
                </p>
              )}
              <p className="mt-5 text-[14px] leading-[1.55] text-ink-3">
                We rebuild it as a clean, accessible copy: same words, same order, new layout.
              </p>
            </>
          )}
          {note && (
            <p className="mt-5 flex items-start gap-2.5 text-[14px] leading-[1.55] text-ink-5">
              <Info className="mt-[3px] size-4 shrink-0 text-ink-6" aria-hidden="true" />
              {note}
            </p>
          )}
        </div>

        <div className={`${RAISED} flex flex-col p-5 sm:p-6`}>
          {parts ? (
            <>
              <h3 className="text-[17px] font-medium tracking-[-0.02em] text-ink">Split into {parts.length} parts.</h3>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">Fix each part on its own. They&apos;re in your documents too.</p>
              <ul className="mt-4 flex flex-col gap-1.5">
                {parts.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/documents/${p.id}`}
                      className={`plate-corners-xs flex items-center justify-between gap-3 bg-surface-2 px-4 py-3 text-[14.5px] text-ink transition-colors hover:bg-surface-3 ${FOCUS}`}
                    >
                      <span className="font-medium">Part {p.partNumber}</span>
                      <span className="text-ink-6">
                        Pages {p.pageRangeStart}–{p.pageRangeEnd}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h3 className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                {alreadyPasses ? "Make a web page" : retry ? "Try again" : "Fix it"}
              </h3>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                {selected > 0
                  ? `Uses ${plural(selected, "page")}. You have ${credits}.`
                  : `You have ${plural(credits, "page")}.`}
              </p>

              {tooLong && (
                <div className="mt-5">
                  <p className="text-[14px] leading-[1.55] text-ink-3">
                    It has {pageCount} pages. We fix up to {limit} at a time.
                  </p>
                  <div className="mt-3 flex items-end gap-2">
                    <label className="text-[13px] font-medium text-ink-5">
                      From page
                      <input
                        type="number"
                        min={firstPage}
                        max={lastPage}
                        value={Number.isNaN(from) ? "" : from}
                        onChange={(e) => setFrom(e.target.valueAsNumber)}
                        className={`${FIELD_SM} mt-1.5 w-24! text-center`}
                      />
                    </label>
                    <label className="text-[13px] font-medium text-ink-5">
                      to
                      <input
                        type="number"
                        min={firstPage}
                        max={lastPage}
                        value={Number.isNaN(to) ? "" : to}
                        onChange={(e) => setTo(e.target.valueAsNumber)}
                        className={`${FIELD_SM} mt-1.5 w-24! text-center`}
                      />
                    </label>
                  </div>
                  {(!rangeValid || rangeTooBig) && (
                    <p role="alert" className="mt-2 text-[13px] text-bad">
                      {rangeValid ? `Choose up to ${limit} pages.` : `Use pages ${firstPage} to ${lastPage}.`}
                    </p>
                  )}
                  {pageCount <= SPLIT_MAX && firstPage === 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => void split()}
                        disabled={splitting}
                        className={`${SECONDARY_SM} mt-4`}
                      >
                        {splitting ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Scissors className="size-4" aria-hidden="true" />
                        )}
                        Or split it into parts of {limit}
                      </button>
                      {splitError && (
                        <p role="alert" className="mt-2 text-[13px] text-bad">
                          {splitError}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {needsOwnerAck && (
                <label className="plate-corners-xs mt-5 flex items-start gap-3 bg-surface-2 p-3.5 text-[14px] leading-[1.5] text-ink-3">
                  <input
                    type="checkbox"
                    className="app-check mt-[2px]"
                    checked={ack}
                    onChange={(e) => setAck(e.target.checked)}
                  />
                  <span>
                    I have the right to change this PDF.
                    <span className={`${HELP} block`}>Its owner has locked it against copying.</span>
                  </span>
                </label>
              )}

              <div className="mt-auto pt-6">
                {short > 0 && !ackMissing && selected > 0 && !rangeTooBig ? (
                  <BuyPagesButton neededPages={selected} balance={credits} documentId={documentId} />
                ) : short > 0 ? (
                  <p className="text-[14px] leading-[1.55] text-ink-3">
                    You need {plural(short, "more page")}.
                  </p>
                ) : alreadyPasses ? (
                  <button type="button" onClick={() => fix(true)} disabled={!canFix} className={`${SECONDARY} w-full`}>
                    {starting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                    Make a web page
                  </button>
                ) : (
                  <button type="button" onClick={() => fix()} disabled={!canFix} className={`${PRIMARY} w-full justify-between!`}>
                    {starting ? "Starting…" : `Fix ${plural(selected, "page")}`}
                    {starting ? (
                      <span className="grid size-[33px] place-items-center">
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      </span>
                    ) : (
                      <ArrowChip />
                    )}
                  </button>
                )}
                <p className="mt-3 text-[13px] leading-[1.5] text-ink-6">
                  If we can&apos;t fix it, the pages come back to you.
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {short > 0 && !parts && (
        <section aria-label="Buy pages" className="flex flex-col gap-3">
          <h2 className="px-1 text-[17px] font-medium tracking-[-0.02em] text-ink">
            Or buy a pack.
            <span className="text-ink-6"> Cheaper a page, and pages never expire.</span>
          </h2>
          <CreditPacks documentId={documentId} packs={PERSONAL_PACKS} />
        </section>
      )}
    </div>
  );
}
