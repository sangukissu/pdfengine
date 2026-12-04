"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import {
  blockedMessage,
  checkPdfInBrowser,
  preloadBrowserCheck,
  type BrowserCheckResult,
} from "@/lib/a11y/browser-check";
import { savePendingFile } from "@/lib/a11y/pending-file";
import { MAX_PAGES_PER_JOB } from "@/lib/a11y/limits";
import { MIN_PAGES_PER_PURCHASE, formatUsd, pagesPriceUsd } from "@/data/plans";
import { CheckReport, DropStage, fileProblem } from "@/components/check/check-report";
import { ArrowChip, GHOST_SM, H2, INLINE_LINK, Notice, PLATE, PRIMARY, RAISED, StatusPill } from "@/components/app/ui";

type Phase = { kind: "idle" } | { kind: "checking"; read: number; total: number };

/**
 * The free check on public pages: pdf.js reads the PDF on the visitor's computer, nothing is
 * uploaded and the server does no work. The public page shows only the result and the price.
 * Everything that is account work (which pages, the owner's permission, paying, starting the job)
 * happens behind sign-in on /fix: "Fix it" keeps the file in this browser and goes there.
 */
export function PdfCheckerWidget({
  heading = "Drop a PDF to check it, free",
  id,
}: {
  heading?: string;
  id?: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BrowserCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  async function handleFile(f: File) {
    setError(null);
    const problem = fileProblem(f);
    if (problem) {
      setError(problem);
      return;
    }
    setResult(null);
    setFile(f);
    setPhase({ kind: "checking", read: 0, total: 0 });
    try {
      setResult(await checkPdfInBrowser(f, (read, total) => setPhase({ kind: "checking", read, total })));
    } catch {
      setError("This browser couldn't read the PDF. Try again, or try another browser.");
    } finally {
      setPhase({ kind: "idle" });
    }
  }

  async function fixIt() {
    if (!file) return;
    setLeaving(true);
    try {
      await savePendingFile(file);
      router.push("/fix");
    } catch {
      setLeaving(false);
      setError("This browser couldn't hold the file for the next step. Try another browser.");
    }
  }

  function reset() {
    setResult(null);
    setFile(null);
    setError(null);
  }

  const checking = phase.kind === "checking";
  const pages = result ? Math.min(result.pageCount, MAX_PAGES_PER_JOB) : 0;
  const price = formatUsd(pagesPriceUsd(Math.max(pages, MIN_PAGES_PER_PURCHASE)));
  const offer = !result
    ? ""
    : result.pageCount > MAX_PAGES_PER_JOB
      ? `Fix ${MAX_PAGES_PER_JOB} pages at a time, ${price} each time.`
      : `Fix this ${result.pageCount}-page PDF for ${price}.`;

  return (
    <div id={id} className={`${PLATE} scroll-mt-24 p-1.5 sm:p-2`}>
      <DropStage
        heading={heading}
        sub="Checked on your computer · Nothing uploaded · Up to 50 MB"
        busy={checking}
        progress={checking && phase.total > 0 ? phase.read / phase.total : null}
        busyLabel={checking && phase.total > 0 ? `Reading page ${phase.read} of ${phase.total}` : "Opening the PDF…"}
        onFile={(f) => void handleFile(f)}
        onHover={preloadBrowserCheck}
      />

      {error && (
        <div className="mt-1.5">
          <Notice tone="bad" role="alert">
            {error}
          </Notice>
        </div>
      )}

      {result?.blocked && (
        <div role="region" aria-label="Can't be fixed" className={`${RAISED} mt-1.5 p-5 sm:mt-2 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusPill tone="bad">Can&apos;t be fixed</StatusPill>
            <span className="max-w-full truncate text-[13px] text-ink-6">{result.filename}</span>
          </div>
          <h3 className={`mt-4 ${H2}`}>This file can&apos;t be fixed automatically.</h3>
          <p className="mt-2 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-5">
            {blockedMessage(result.blocked, result.pageCount)}
          </p>
        </div>
      )}

      {result && !result.blocked && (
        <div className="mt-1.5 flex flex-col gap-1.5 sm:mt-2 sm:gap-2">
          <CheckReport result={result} />

          <div className={`${RAISED} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6`}>
            <div className="min-w-0">
              <p className="text-[17px] font-medium tracking-[-0.02em] text-ink">{offer}</p>
              <p className="mt-1 text-[13.5px] leading-[1.5] text-ink-6">
                $0.50 a page. Pages come back if we can&apos;t fix it.{" "}
                <Link href="/examples" className={INLINE_LINK}>
                  See real before and after files
                </Link>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={reset} className={GHOST_SM}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Another PDF
              </button>
              <button type="button" onClick={() => void fixIt()} disabled={leaving} className={PRIMARY}>
                {leaving ? "Opening…" : "Fix it"}
                {leaving ? (
                  <span className="grid size-[33px] place-items-center">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  </span>
                ) : (
                  <ArrowChip />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
