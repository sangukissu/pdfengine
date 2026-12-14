"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UndoIcon } from "@/components/icons";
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
  matchesCheckout,
  prepareCheckout,
  savePendingFile,
  type PendingChoice,
} from "@/lib/a11y/pending-file";
import { PENDING_FILE_EVENT } from "./fix-flow-events";
import { FREE_TRIAL_PAGES, type PackCode } from "@/data/plans";
import { CheckReport, CheckSummary, DropStage, choicePages, defaultChoice, fileProblem, plural } from "./check-report";
import { FixActions, type ActionStage } from "./fix-actions";
import { UploadGuidance } from "./upload-guidance";
import { GHOST_SM, H2, Notice, PageHeader, PLATE, RAISED, StatusPill } from "@/components/app/ui";

type Stage =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "checking"; read: number; total: number }
  | ActionStage;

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
 * Only starting a fix uploads the PDF. The server audits it before rebuilding.
 */
export function FixFlow({
  accountId,
  initialBalance,
  freeTrial,
}: {
  accountId: string;
  initialBalance: number;
  freeTrial: boolean;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<BrowserCheckResult | null>(null);
  const [choice, setChoice] = useState<PendingChoice | null>(null);
  const [balance, setBalance] = useState(initialBalance);
  const [error, setError] = useState<string | null>(null);
  const [freeTrialLeft, setFreeTrialLeft] = useState(freeTrial);
  const paidReturn = useRef(false);
  const returnedId = useRef<string | null>(null);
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
      if (!paidReturn.current) void savePendingFile(accountId, f, keep, res).catch(() => {});
      setStage(paidReturn.current ? { kind: "awaiting_payment", late: false } : { kind: "ready" });
    } catch {
      setError("This browser couldn't read the PDF. Try again, or try another browser.");
      setStage({ kind: "empty" });
    }
  }, [accountId]);

  const loadWaiting = useCallback(async () => {
    const pending = await loadPendingFile(accountId);
    if (paidReturn.current && !matchesCheckout(pending, returnedId.current)) {
      paidReturn.current = false;
      setError("We couldn’t confirm which PDF you chose. Check your credit balance and select the PDF again. No file was uploaded.");
      setStage({ kind: "empty" });
      return;
    }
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
  }, [accountId, runCheck]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") === "1") {
      paidReturn.current = true;
      returnedId.current = params.get("resume");
      params.delete("paid");
      params.delete("resume");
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
  const start = useCallback(
    async (useFreeTrial = false) => {
      if (!file || !result || !choice || pages === 0 || ackMissing) return;
      setError(null);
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
        setStage({ kind: "preparing" });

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
          setStage({ kind: "redirecting" });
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
    [file, result, choice, pages, ackMissing, router]
  );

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
    if (!choice || !file || !result) return;
    setError(null);
    setStage({ kind: "paying" });
    try {
      let checkoutId: string;
      try {
        checkoutId = await prepareCheckout(accountId, file, choice, result);
      } catch {
        throw new Error("Checkout hasn’t started. Allow site storage or free up space in this browser, then try again.");
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pack: packCode, returnTo: "fix", checkoutId }),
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
    await savePendingFile(accountId, f).catch(() => {});
    await runCheck(f, null);
  }

  const picking = stage.kind === "empty" || stage.kind === "loading" || stage.kind === "checking";
  const busy = stage.kind !== "ready";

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
        heading={result && !result.blocked && !busy ? "Quick check complete." : "Fix a PDF."}
        aside={
          stage.kind !== "empty" ? undefined
            : balance > 0 ? `${plural(balance, "page")} left.`
            : freeTrialLeft ? `One free fix, up to ${FREE_TRIAL_PAGES} pages.`
            : undefined
        }
      />

      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      {picking && (
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <DropStage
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

      {stage.kind === "empty" && <UploadGuidance accountId={accountId} />}

      {!picking && result?.blocked && (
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

      {result && !result.blocked && choice && !picking && (
        <section
          aria-label="Your PDF"
          className={`${PLATE} grid grid-cols-1 items-start gap-1.5 p-1.5 sm:p-2 lg:grid-cols-[minmax(0,1fr)_380px]`}
        >
          <CheckSummary result={result} busy={busy} onClear={clearFile} />
          <FixActions
            stage={stage}
            result={result}
            choice={choice}
            balance={balance}
            freeTrial={freeTrialLeft}
            onChange={(next) => {
              setChoice(next);
              if (file) void savePendingFile(accountId, file, next, result).catch(() => {});
            }}
            onFix={(trial) => void start(trial)}
            onBuy={(code) => void buyPack(code)}
            onRetryPayment={() => setStage({ kind: "awaiting_payment", late: false })}
          />
          <CheckReport result={result} />
        </section>
      )}
    </>
  );
}
