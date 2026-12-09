"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderIcon, ShieldCheckIcon, SparklesIcon, UndoIcon, WarningIcon } from "@/components/icons";
import {
  blockedMessage,
  checkPdfInBrowser,
  preloadBrowserCheck,
  type BrowserCheckResult,
} from "@/lib/a11y/browser-check";
import {
  CHECK_RESULT_VERSION,
  clearPendingFile,
  loadPendingFile,
  savePendingChoice,
  savePendingFile,
  savePendingResult,
  type PendingChoice,
} from "@/lib/a11y/pending-file";
import { PENDING_FILE_EVENT } from "./fix-flow-events";
import {
  FREE_TRIAL_PAGES,
  formatUsd,
  recommendedPackForPages,
  type PackCode,
} from "@/data/plans";
import { CheckReport, DropStage, RangeAndAck, choicePages, defaultChoice, fileProblem } from "./check-report";
import {
  ArrowChip,
  GHOST_SM,
  H2,
  INLINE_LINK,
  Notice,
  PageHeader,
  PLATE,
  PRIMARY,
  ProgressBar,
  RAISED,
  SECONDARY,
  StatusPill,
} from "@/components/app/ui";

type Stage =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "checking"; read: number; total: number }
  | { kind: "ready" }
  | { kind: "paying" }
  | { kind: "awaiting_payment"; late: boolean }
  | { kind: "uploading"; pct: number }
  | { kind: "starting" };

function putWithProgress(url: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", "application/pdf");
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = "The upload didn't go through. Try again.";
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {}
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("The connection dropped during the upload. Try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(file);
  });
}

async function fetchBalance(): Promise<number | null> {
  try {
    const res = await fetch("/api/documents", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { wallet?: { pageCredits?: number } };
    return typeof data.wallet?.pageCredits === "number" ? data.wallet.pageCredits : null;
  } catch {
    return null;
  }
}

/**
 * Check → free 1st doc (<=5 pages) or pack purchase → start, for the file waiting in this browser.
 * Paying returns here with `?paid=1`; the page waits for the pages to land and starts by itself.
 * The file leaves the browser only once you start a free trial, paid fix, or server audit.
 */
export function FixFlow({
  initialBalance,
  freeCheck,
  freeTrial,
}: {
  initialBalance: number;
  freeCheck: boolean;
  freeTrial: boolean;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BrowserCheckResult | null>(null);
  const [choice, setChoice] = useState<PendingChoice | null>(null);
  const [balance, setBalance] = useState(initialBalance);
  const [error, setError] = useState<string | null>(null);
  const [freeCheckLeft, setFreeCheckLeft] = useState(freeCheck);
  const [freeTrialLeft, setFreeTrialLeft] = useState(freeTrial);
  const [purpose, setPurpose] = useState<"fix" | "check" | "trial">("fix");
  const paidReturn = useRef(false);
  const autoStarted = useRef(false);

  const runCheck = useCallback(async (f: File, saved: PendingChoice | null) => {
    setError(null);
    setFile(f);
    setResult(null);
    setStage({ kind: "checking", read: 0, total: 0 });
    try {
      const res = await checkPdfInBrowser(f, (read, total) => setStage({ kind: "checking", read, total }));
      setResult(res);
      const fallback = defaultChoice(res);
      const keep = saved && choicePages(res, saved) > 0 ? saved : fallback;
      setChoice(keep);
      void savePendingResult(res).catch(() => {});
      setStage(paidReturn.current ? { kind: "awaiting_payment", late: false } : { kind: "ready" });
    } catch {
      setError("This browser couldn't read the PDF. Try again, or try another browser.");
      setStage({ kind: "empty" });
    }
  }, []);

  const loadWaiting = useCallback(async () => {
    const pending = await loadPendingFile();
    if (!pending) {
      setStage({ kind: "empty" });
      return;
    }
    if (pending.result && pending.resultVersion === CHECK_RESULT_VERSION) {
      setError(null);
      setFile(pending.file);
      setResult(pending.result);
      const fallback = defaultChoice(pending.result);
      const keep = pending.choice && choicePages(pending.result, pending.choice) > 0 ? pending.choice : fallback;
      setChoice(keep);
      setStage(paidReturn.current ? { kind: "awaiting_payment", late: false } : { kind: "ready" });
      return;
    }
    await runCheck(pending.file, pending.choice);
  }, [runCheck]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") === "1") {
      paidReturn.current = true;
      params.delete("paid");
      const qs = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
    void loadWaiting();
    const onNewFile = () => {
      paidReturn.current = false;
      autoStarted.current = false;
      void loadWaiting();
    };
    window.addEventListener(PENDING_FILE_EVENT, onNewFile);
    return () => window.removeEventListener(PENDING_FILE_EVENT, onNewFile);
  }, [loadWaiting]);

  const pages = result && choice ? choicePages(result, choice) : 0;
  const ackMissing = Boolean(result?.ownerRestricted && !choice?.ownerAck);
  const covered = pages > 0 && balance >= pages;
  const trialEligible = Boolean(
    freeTrialLeft &&
      result &&
      !result.blocked &&
      result.pageCount >= 1 &&
      result.pageCount <= FREE_TRIAL_PAGES &&
      choice &&
      choice.start === 1 &&
      choice.end === result.pageCount
  );
  const recommendedPack = recommendedPackForPages(pages, balance);

  const start = useCallback(
    async (useFreeTrial = false) => {
      if (!file || !result || !choice || pages === 0) return;
      setError(null);
      setPurpose(useFreeTrial ? "trial" : "fix");
      setStage({ kind: "uploading", pct: 0 });
      try {
        const initRes = await fetch("/api/documents/init", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            sizeBytes: file.size,
            pageCount: result.pageCount,
            pageRangeStart: choice.start,
            pageRangeEnd: choice.end,
            acknowledgeOwnerRestricted: choice.ownerAck,
            ...(useFreeTrial ? { purpose: "trial" } : {}),
          }),
        });
        const init = (await initRes.json().catch(() => ({}))) as {
          id?: string;
          uploadUrl?: string;
          error?: string;
          remainingCredits?: number;
          freeTrialUsed?: boolean;
        };
        if (init.freeTrialUsed) setFreeTrialLeft(false);
        if (initRes.status === 402) {
          if (typeof init.remainingCredits === "number") setBalance(init.remainingCredits);
          setStage({ kind: "ready" });
          return;
        }
        if (!initRes.ok || !init.id || !init.uploadUrl) throw new Error(init.error || "Couldn't start. Try again.");

        await putWithProgress(init.uploadUrl, file, (pct) => setStage({ kind: "uploading", pct }));
        setStage({ kind: "starting" });

        const res = await fetch(`/api/documents/${encodeURIComponent(init.id)}/remediate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            acknowledgeOwnerRestricted: choice.ownerAck,
            ...(useFreeTrial ? { useFreeTrial: true } : {}),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          documentId?: string;
          remainingCredits?: number;
          requiresCredits?: boolean;
          freeTrialUsed?: boolean;
        };
        if (data.freeTrialUsed) setFreeTrialLeft(false);
        if (res.ok || data.documentId) {
          await clearPendingFile();
          router.push(`/documents/${init.id}`);
          return;
        }
        if (res.status === 402) {
          if (typeof data.remainingCredits === "number") setBalance(data.remainingCredits);
          setStage({ kind: "ready" });
          return;
        }
        throw new Error(data.error || "The job didn't start. Try again.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
        setStage({ kind: "ready" });
      }
    },
    [file, result, choice, pages, router]
  );

  // The account's one free server check (useful when uploading a >5p file before buying a pack).
  const fullCheck = useCallback(async () => {
    if (!file || !result || !choice) return;
    setError(null);
    setPurpose("check");
    setStage({ kind: "uploading", pct: 0 });
    try {
      const initRes = await fetch("/api/documents/init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          sizeBytes: file.size,
          pageCount: result.pageCount,
          pageRangeStart: choice.start,
          pageRangeEnd: choice.end,
          acknowledgeOwnerRestricted: choice.ownerAck,
          purpose: "check",
        }),
      });
      const init = (await initRes.json().catch(() => ({}))) as { id?: string; uploadUrl?: string; error?: string };
      if (initRes.status === 403) setFreeCheckLeft(false);
      if (!initRes.ok || !init.id || !init.uploadUrl) throw new Error(init.error || "The check didn't start. Try again.");

      await putWithProgress(init.uploadUrl, file, (pct) => setStage({ kind: "uploading", pct }));
      setStage({ kind: "starting" });

      const res = await fetch(`/api/documents/${encodeURIComponent(init.id)}/check`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string; documentId?: string };
      if (res.ok) {
        await clearPendingFile();
        router.push(`/documents/${init.id}`);
        return;
      }
      if (res.status === 403) setFreeCheckLeft(false);
      throw new Error(data.error || "The check didn't run. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setStage({ kind: "ready" });
    }
  }, [file, result, choice, router]);

  // Back from pack checkout: wait for the pages to land, then start without another click.
  useEffect(() => {
    if (stage.kind !== "awaiting_payment" || stage.late || pages === 0) return;
    let cancelled = false;
    const startedAt = Date.now();
    const tick = async () => {
      if (cancelled) return;
      const next = await fetchBalance();
      if (cancelled) return;
      if (next !== null) setBalance(next);
      if (next !== null && next >= pages) {
        if (!autoStarted.current && !ackMissing) {
          autoStarted.current = true;
          void start(false);
        } else {
          setStage({ kind: "ready" });
        }
        return;
      }
      if (Date.now() - startedAt > 90_000) {
        setStage({ kind: "awaiting_payment", late: true });
        return;
      }
      timer = window.setTimeout(() => void tick(), 2000);
    };
    let timer = window.setTimeout(() => void tick(), 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [stage, pages, ackMissing, start]);

  async function buyPack(packCode: PackCode) {
    if (!choice) return;
    setError(null);
    setStage({ kind: "paying" });
    try {
      await savePendingChoice(choice);
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pack: packCode, returnTo: "fix" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        redirectUrl?: string;
        devGranted?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Checkout didn't open. Try again.");
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.devGranted && data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      throw new Error("Checkout didn't open. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout didn't open. Try again.");
      setStage({ kind: "ready" });
    }
  }

  async function pickNew(f: File) {
    const problem = fileProblem(f);
    if (problem) {
      setError(problem);
      return;
    }
    paidReturn.current = false;
    autoStarted.current = false;
    await savePendingFile(f).catch(() => {});
    await runCheck(f, null);
  }

  const busy =
    stage.kind === "paying" || stage.kind === "uploading" || stage.kind === "starting" || stage.kind === "awaiting_payment";

  const clearFile = () => {
    paidReturn.current = false;
    autoStarted.current = false;
    setError(null);
    void clearPendingFile();
    setResult(null);
    setFile(null);
    setChoice(null);
    setStage({ kind: "empty" });
  };

  return (
    <>
      <PageHeader
        heading="Fix a PDF."
        aside={
          balance > 0
            ? `You have ${balance.toLocaleString("en-US")} ${balance === 1 ? "page" : "pages"}.`
            : freeTrialLeft
              ? "1 free document (up to 5 pages) ready."
              : undefined
        }
        action={
          result && !result.blocked && !busy ? (
            <button type="button" onClick={clearFile} className={GHOST_SM}>
              <UndoIcon size={14} className="size-3.5" />
              Choose another PDF
            </button>
          ) : undefined
        }
      />

      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      {/* Bold upload guardrail: impossible to miss above the dropzone & check report */}
      <div
        role="note"
        aria-label="Allowed file types and privacy guardrail"
        className="plate-corners-xs flex items-start gap-3 border border-warn/35 bg-surface-2 px-4 py-3 text-[13.5px] leading-[1.5] text-ink-3"
      >
        <WarningIcon size={16} className="mt-[2px] size-4 shrink-0 text-warn" />
        <p className="min-w-0 flex-1">
          <strong className="font-medium text-ink">
            Built for public and instructional files only. Do not upload private student records (FERPA), patient data
            (HIPAA/PHI), or SSNs.
          </strong>{" "}
          Files auto-delete after 14 days or immediately with{" "}
          <span className="text-ink">Delete my files now</span>.{" "}
          <Link href="/trust" className={INLINE_LINK}>
            Trust &amp; privacy
          </Link>{" "}
          ·{" "}
          <Link href="/terms" className={INLINE_LINK}>
            Terms
          </Link>
          .
        </p>
      </div>

      {freeTrialLeft && (stage.kind === "loading" || stage.kind === "empty" || stage.kind === "checking" || !result) && (
        <div className="plate-corners-xs flex items-center gap-2.5 border border-primary/25 bg-surface-2 px-4 py-2.5 text-[13.5px] leading-[1.5] text-ink-3">
          <SparklesIcon size={16} className="size-4 shrink-0 text-primary-text" />
          <p>
            <strong className="font-medium text-ink">
              Your first document (up to {FREE_TRIAL_PAGES} pages) is free
            </strong>{" "}
            — test Review Studio, rebuilt PDF/UA-1, WCAG web page, and Canvas HTML before paying.
          </p>
        </div>
      )}

      {(stage.kind === "loading" || stage.kind === "empty" || stage.kind === "checking" || !result) && (
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <DropStage
            heading="Drop a PDF here, or choose one"
            sub="Instant browser quick check (works on Mac, Linux & Windows — no PAC install required). Nothing uploads until you start."
            busy={stage.kind === "checking" || stage.kind === "loading"}
            progress={stage.kind === "checking" && stage.total > 0 ? stage.read / stage.total : null}
            busyLabel={
              stage.kind === "checking" && stage.total > 0
                ? `Reading page ${stage.read} of ${stage.total}`
                : stage.kind === "loading"
                  ? "Opening your PDF…"
                  : "Opening the PDF…"
            }
            onFile={(f) => void pickNew(f)}
            onHover={preloadBrowserCheck}
          />
        </div>
      )}

      {result?.blocked && (
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusPill tone="bad">Can&apos;t be fixed</StatusPill>
              <span className="max-w-full truncate text-[13px] text-ink-6">{result.filename}</span>
            </div>
            <h2 className={`mt-4 ${H2}`}>This file can&apos;t be fixed automatically.</h2>
            <p className="mt-2 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-5">
              {blockedMessage(result.blocked, result.pageCount)}
            </p>
            <button type="button" onClick={clearFile} className={`${GHOST_SM} mt-4`}>
              <UndoIcon size={14} className="size-3.5" />
              Choose another PDF
            </button>
          </div>
        </div>
      )}

      {result && !result.blocked && choice && (
        <section
          aria-label="Your PDF"
          className={`${PLATE} grid grid-cols-1 gap-1.5 p-1.5 sm:p-2 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start`}
        >
          <div className={`${RAISED} order-1 flex flex-col p-5 sm:p-6 lg:order-2 lg:sticky lg:top-24`}>
            <h2 className="text-[17px] font-medium tracking-[-0.02em] text-ink">
              {pages > 0 ? `Fix this ${pages}-page PDF` : "Fix this PDF"}
            </h2>

            {trialEligible && !covered ? (
              <>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
                    $0
                  </span>
                  <span className="text-[13.5px] text-primary-text">1st document free (up to {FREE_TRIAL_PAGES} pages)</span>
                </p>
                <p className="mt-2 text-[13px] leading-[1.5] text-ink-6">
                  Full conversion with Review Studio, rebuilt PDF/UA-1, WCAG 2.1 AA web page, and Canvas HTML — no card
                  required.
                </p>
              </>
            ) : covered ? (
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                Uses {pages} of your {balance.toLocaleString("en-US")} pages.
              </p>
            ) : (
              <>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
                    {formatUsd(recommendedPack.priceUsd)}
                  </span>
                  <span className="text-[13.5px] text-ink-6">
                    {recommendedPack.name} · {recommendedPack.pages.toLocaleString("en-US")} pages (
                    {formatUsd(recommendedPack.perPageUsd)}/p)
                  </span>
                </p>
                <p className="mt-2 text-[13px] leading-[1.5] text-ink-6">
                  Uses {pages} {pages === 1 ? "page" : "pages"} for this PDF; the remaining{" "}
                  {(balance + recommendedPack.pages - pages).toLocaleString("en-US")} pages stay in your account and
                  never expire.
                </p>
                {freeTrialLeft && result.pageCount > FREE_TRIAL_PAGES && (
                  <p className="mt-2 text-[12.5px] leading-[1.5] text-ink-5">
                    Your free trial covers 1 complete document up to {FREE_TRIAL_PAGES} pages — drop a shorter file to
                    test free first, or start with {recommendedPack.name}.
                  </p>
                )}
              </>
            )}

            <RangeAndAck
              result={result}
              choice={choice}
              onChange={(next) => {
                setChoice(next);
                void savePendingChoice(next);
              }}
            />

            <div className="pt-5">
              {stage.kind === "uploading" || stage.kind === "starting" ? (
                <div aria-live="polite">
                  <p className="text-[15px] font-medium text-ink">
                    {stage.kind === "uploading" ? `Uploading ${stage.pct}%` : "Checking every page…"}
                  </p>
                  <div className="mt-3">
                    <ProgressBar
                      value={stage.kind === "uploading" ? stage.pct / 100 : null}
                      label={stage.kind === "uploading" ? "Upload progress" : "Starting the job"}
                    />
                  </div>
                  <p className="mt-3 text-[13px] leading-[1.5] text-ink-6">
                    {stage.kind !== "starting"
                      ? "Keep this page open."
                      : purpose === "check"
                        ? "We test every page against all 87 automated PDF/UA-1 rules. Your report opens when it's ready."
                        : "We check every page against all 87 automated PDF/UA-1 rules, then start rebuilding your document."}
                  </p>
                </div>
              ) : stage.kind === "awaiting_payment" ? (
                <div aria-live="polite">
                  {stage.late ? (
                    <>
                      <p className="text-[14.5px] leading-[1.55] text-ink-3">
                        Your payment hasn&apos;t reached us yet. It usually takes a few seconds.
                      </p>
                      <button
                        type="button"
                        onClick={() => setStage({ kind: "awaiting_payment", late: false })}
                        className={`${GHOST_SM} mt-3`}
                      >
                        <UndoIcon size={14} className="size-3.5" />
                        Check again
                      </button>
                    </>
                  ) : (
                    <p className="inline-flex items-center gap-2 text-[14.5px] text-ink-3">
                      <LoaderIcon size={16} className="size-4 animate-spin motion-reduce:animate-none" />
                      Payment received. Adding your pages…
                    </p>
                  )}
                </div>
              ) : trialEligible && !covered ? (
                <button
                  type="button"
                  onClick={() => void start(true)}
                  disabled={busy || ackMissing}
                  className={`${PRIMARY} w-full justify-between!`}
                >
                  {`Fix ${pages} ${pages === 1 ? "page" : "pages"} free`}
                  <ArrowChip />
                </button>
              ) : covered ? (
                <button
                  type="button"
                  onClick={() => void start(false)}
                  disabled={busy || ackMissing}
                  className={`${PRIMARY} w-full justify-between!`}
                >
                  {`Fix ${pages} ${pages === 1 ? "page" : "pages"}`}
                  <ArrowChip />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void buyPack(recommendedPack.code)}
                  disabled={busy || ackMissing || pages === 0}
                  className={`${PRIMARY} w-full justify-between!`}
                >
                  {stage.kind === "paying"
                    ? "Opening checkout…"
                    : `Buy ${recommendedPack.name} (${formatUsd(recommendedPack.priceUsd)}) & fix`}
                  {stage.kind === "paying" ? (
                    <span className="grid size-[33px] place-items-center">
                      <LoaderIcon size={16} className="size-4 animate-spin" />
                    </span>
                  ) : (
                    <ArrowChip />
                  )}
                </button>
              )}

              {stage.kind === "ready" && (
                <p className="mt-2.5 text-[12.5px] leading-[1.5] text-ink-6">
                  {trialEligible && !covered
                    ? "Runs all 87 automated PDF/UA-1 checks first. If your PDF already passes or can't be rebuilt, your free trial stays untouched."
                    : covered
                      ? `Runs all 87 automated PDF/UA-1 checks first. If your PDF already passes, all ${pages} ${pages === 1 ? "page is" : "pages are"} refunded automatically.`
                      : "Runs all 87 automated PDF/UA-1 checks before rebuilding. If your PDF already passes, all pages stay in your account."}
                </p>
              )}

              {freeCheckLeft && stage.kind === "ready" && !covered && !trialEligible && (
                <div className="mt-4 border-t border-edge/[0.08] pt-4">
                  <button type="button" onClick={() => void fullCheck()} className={`${SECONDARY} w-full`}>
                    Run the full PDF/UA check first, free
                  </button>
                  <p className="mt-2 text-[12.5px] leading-[1.5] text-ink-6">
                    See every automated PDF/UA-1 error before buying. One free audit per account.
                  </p>
                </div>
              )}

              {freeCheckLeft && stage.kind === "ready" && covered && (
                <div className="mt-3.5 border-t border-edge/[0.08] pt-3">
                  <button
                    type="button"
                    onClick={() => void fullCheck()}
                    className="text-left text-[13px] text-ink-5 underline decoration-edge/30 underline-offset-4 transition-colors hover:text-ink"
                  >
                    Just check for PDF/UA-1 errors without fixing (1 free audit left)
                  </button>
                </div>
              )}

              {!covered && !trialEligible && (
                <p className="mt-3 text-[13px] leading-[1.5] text-ink-6">
                  Need another pack or the $49/mo Agency plan?{" "}
                  <Link href="/credits" className={INLINE_LINK}>
                    Compare all packs
                  </Link>
                  .
                </p>
              )}

              <p className="mt-4 flex items-center gap-1.5 border-t border-edge/[0.07] pt-3 text-[12px] text-ink-6">
                <ShieldCheckIcon size={14} className="size-3.5 shrink-0 text-ink-5" />
                <span>
                  Encrypted in transit &amp; at rest · zero AI training ·{" "}
                  <Link href="/trust" className={INLINE_LINK}>
                    Trust center
                  </Link>
                </span>
              </p>
            </div>
          </div>

          <CheckReport result={result} className="order-2 lg:order-1" />
        </section>
      )}
    </>
  );
}
