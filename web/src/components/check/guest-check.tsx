"use client";

import { useEffect, useRef, useState } from "react";
import { EntryLayout } from "@/components/app/entry-layout";
import { ArrowChip, GHOST_SM, INLINE_LINK, PRIMARY } from "@/components/app/ui";
import { FREE_TRIAL_PAGES, PACKS } from "@/data/plans";
import { blockedMessage, checkPdfInBrowser, preloadBrowserCheck, type BrowserCheckResult } from "@/lib/a11y/browser-check";
import { savePendingFile } from "@/lib/a11y/pending-file";
import { CheckReport, DropStage, fileProblem } from "./check-report";

type Checked = { file: File; result: BrowserCheckResult };
const signIn = "/sign-in?next=%2Ffix";

/** Guests only run the local quick check. The server still authorizes every upload and trial. */
export function GuestCheck() {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [progress, setProgress] = useState<{ read: number; total: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const result = checked?.result;
  const trial = result && result.pageCount <= FREE_TRIAL_PAGES;
  const starter = PACKS[0];

  useEffect(() => {
    if (checked || error) heading.current?.focus();
  }, [checked, error]);

  async function check(file: File) {
    const problem = fileProblem(file);
    if (problem) return setError(problem);
    setError("");
    setProgress({ read: 0, total: 0 });
    try {
      const result = await checkPdfInBrowser(file, (read, total) => setProgress({ read, total }));
      setChecked({ file, result });
    } catch {
      setError("Your browser couldn’t read this PDF. Try another file or browser.");
    } finally {
      setProgress(null);
    }
  }

  async function continueToAccount() {
    if (!checked || checked.result.blocked || saving) return;
    setSaving(true);
    try {
      // Store file and results together only when the visitor chooses to continue.
      await savePendingFile(checked.file, null, checked.result);
      window.location.assign(signIn + (trial ? "&trial=1" : ""));
    } catch {
      setSaving(false);
      setError("This browser couldn’t keep your PDF for sign-in. Sign in first, then select it again.");
    }
  }

  return (
    <EntryLayout guest>
      <h1 ref={heading} tabIndex={-1}>
        {!result ? "Check your PDF for free." : result.blocked ? "This PDF needs another step." : "Your PDF check is ready."}
      </h1>
      {error && <p role="alert" className="my-4 text-bad">{error}</p>}
      {!result ? (
        <>
          <p className="entry-intro">
            Find accessibility issues in your browser. No upload or account needed. Fix your first PDF of up to {FREE_TRIAL_PAGES} pages free.
          </p>
          <DropStage
            heading="Drop a PDF here"
            sub="One file, up to 50 MB"
            busy={!!progress}
            progress={progress?.total ? progress.read / progress.total : null}
            busyLabel={progress?.total ? `Reading page ${progress.read} of ${progress.total}` : "Opening your PDF…"}
            onFile={check}
            onHover={preloadBrowserCheck}
          />
          <p className="entry-note">
            Public and teaching documents only. Leave out private student records, patient data and Social Security numbers.
          </p>
        </>
      ) : (
        <>
          {result.blocked ? (
            <p className="entry-intro">{blockedMessage(result.blocked, result.pageCount)}</p>
          ) : (
            <>
              <p className="entry-intro">
                {result.failing ? "Review these items before publishing. " + result.checks.filter(c => c.state === "fail").map(c => c.name).join(", ") + "." :
                  "Your PDF passed the basic checks. A full audit may still find issues."}
              </p>
              <details className="mb-5">
                <summary className={`cursor-pointer ${INLINE_LINK}`}>View all checks for {result.pageCount} {result.pageCount === 1 ? "page" : "pages"}</summary>
                <CheckReport result={result} className="mt-4" />
              </details>
              <p className="mb-4 text-ink-3">
                {trial ? "Your first PDF of up to 5 pages is free. No card required." :
                  `This file exceeds the ${FREE_TRIAL_PAGES}-page trial. Use existing credits or buy a pack from $${starter.priceUsd} for ${starter.pages} pages.`}
              </p>
              <button className={PRIMARY} disabled={saving} onClick={continueToAccount}>
                {saving ? "Continuing…" : "Sign in to continue"} <ArrowChip />
              </button>
              <p className="entry-note">We’ll keep this PDF in your browser through sign-in. You choose when to upload it.</p>
            </>
          )}
          <button type="button" disabled={saving} className={`${GHOST_SM} mt-4`} onClick={() => {
            setChecked(null);
            setError("");
            heading.current?.focus();
          }}>Choose another PDF</button>
        </>
      )}
    </EntryLayout>
  );
}
