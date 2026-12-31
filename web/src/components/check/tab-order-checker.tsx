"use client";

import { useEffect, useRef, useState } from "react";
import type { TabReport } from "@/lib/a11y/tab-order";
import { ArrowChip, BODY, H2, PLATE, PRIMARY, RAISED, SECONDARY } from "@/components/app/ui";
import { recordCheck } from "@/lib/seo/checker-events";
import { fileProblem } from "./check-report";

function Findings({ report }: { report: TabReport }) {
  const { pages, annotated, missing, different, structure } = report;
  if (!annotated) return <p>No annotations found across {pages} pages. This setting applies to pages with annotations.</p>;
  return (
    <div className="space-y-2">
      <p className="font-medium text-ink">{annotated} of {pages} pages have annotations.</p>
      {missing.length > 0 && <p>Missing tab order · {missing.join(", ")}</p>}
      {different.length > 0 && <p>Setting other than structure · {different.join(", ")}</p>}
      {structure.length > 0 && <p>Uses document structure · {structure.join(", ")}</p>}
      <p>{structure.length !== annotated
        ? "Set the missing or different pages to Use Document Structure, then save and check again."
        : "The page settings match PDF/UA-1. Now check that the tags exist and follow the intended sequence."}
        {" "}Test links and fields in both directions with Tab and Shift+Tab.</p>
    </div>
  );
}

export function TabOrderChecker() {
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<Worker | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<TabReport | null>(null);
  useEffect(() => () => { active.current?.terminate(); active.current = null; }, []);

  function inspect(file: File) {
    setReport(null);
    const problem = fileProblem(file);
    setError(problem ?? "");
    if (problem) return;
    setBusy(true);
    recordCheck("tab_check_started");
    const failure = "Couldn’t read this file. Try an unencrypted PDF with up to 150 pages.";
    try {
      const worker = new Worker(new URL("../../lib/a11y/tab-order.worker.ts", import.meta.url), { type: "module" });
      active.current = worker;
      const finish = (result: TabReport | null) => {
        if (active.current !== worker) return;
        clearTimeout(timer);
        worker.terminate();
        active.current = null;
        setBusy(false);
        recordCheck(result ? "tab_check_completed" : "tab_check_unavailable");
        if (result) setReport(result);
        else setError(failure);
      };
      const timer = setTimeout(() => finish(null), 20000);
      worker.onmessage = e => finish(e.data);
      worker.onerror = () => finish(null);
      worker.postMessage(file);
    } catch {
      active.current?.terminate();
      active.current = null;
      setBusy(false);
      setError("The checker couldn’t start. Use the Acrobat steps below.");
    }
  }

  return (
    <section className={`${PLATE} mt-6 p-2`} aria-labelledby="tab-checker">
      <div className={`${RAISED} p-5 sm:p-6`}>
        <h2 className={H2} id="tab-checker">Free PDF tab order checker</h2>
        <p className={`${BODY} mt-2 max-w-2xl`}>
          Find pages with annotations where the PDF/UA-1 tab order setting is missing or different.
          This checks the setting only. It runs locally, up to 50 MB and 150 pages.
        </p>
        <input ref={input} hidden type="file" accept="application/pdf,.pdf" aria-label="Select PDF for tab order"
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) inspect(file); }} />
        <div className="mt-4 flex flex-wrap gap-3">
          <button className={PRIMARY} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Checking…" : "Check a PDF"} <ArrowChip />
          </button>
          {report && <button className={SECONDARY} onClick={() => setReport(null)}>Clear results</button>}
        </div>
        <div role="status" className="mt-4 text-sm text-ink-3 empty:hidden">
          {error || (report && <Findings report={report} />)}
        </div>
      </div>
    </section>
  );
}
