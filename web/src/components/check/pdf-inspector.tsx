"use client";

import { useEffect, useRef, useState } from "react";
import type { TabReport } from "@/lib/a11y/tab-order";
import type { FormReport } from "@/lib/a11y/form-kind";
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

function FormFindings({ report }: { report: FormReport }) {
  const title = report.xfa ? "XFA data detected" : report.hasFields ? "PDF form fields detected" : "No form fields detected";
  return (
    <div className="space-y-2">
      <p className="font-medium text-ink">{title}</p>
      {report.xfa ? (
        <p>{report.hasFields && "The file also lists PDF fields. "}
          XFA data alone cannot tell you whether the layout is dynamic. Keep the original and check the issuer’s
          instructions for signing or submitting. A printed copy can lose required features.</p>
      ) : report.hasFields ? (
        <p>The form lists fields without an XFA packet. Check that each field is editable, has a clear label and accepts keyboard input.</p>
      ) : (
        <p>This file may be flat or scanned. If you expected a fillable form, check the original download before recreating fields.</p>
      )}
    </div>
  );
}

export function PdfInspector({ mode }: { mode: "tab" | "form" }) {
  const form = mode === "form";
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<Worker | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<TabReport | FormReport | null>(null);
  useEffect(() => () => { active.current?.terminate(); active.current = null; }, []);

  function inspect(file: File) {
    setReport(null);
    const problem = fileProblem(file);
    setError(problem ?? "");
    if (problem) return;
    setBusy(true);
    recordCheck(`${mode}_check_started`);
    const failure = "Couldn’t read this file. Try an unencrypted PDF with up to 150 pages.";
    try {
      const worker = new Worker(new URL("../../lib/a11y/inspect-pdf.worker.ts", import.meta.url), { type: "module" });
      active.current = worker;
      const finish = (result: TabReport | FormReport | null) => {
        if (active.current !== worker) return;
        clearTimeout(timer);
        worker.terminate();
        active.current = null;
        setBusy(false);
        recordCheck(result ? `${mode}_check_completed` : `${mode}_check_unavailable`);
        if (result) setReport(result);
        else setError(failure);
      };
      const timer = setTimeout(() => finish(null), 20000);
      worker.onmessage = e => finish(e.data);
      worker.onerror = () => finish(null);
      worker.postMessage({ file, mode });
    } catch {
      active.current?.terminate();
      active.current = null;
      setBusy(false);
      setError("The checker couldn’t start. Use the Acrobat steps below.");
    }
  }

  return (
    <section className={`${PLATE} mt-6 p-2`} aria-labelledby="inspector-heading">
      <div className={`${RAISED} p-5 sm:p-6`}>
        <h2 className={H2} id="inspector-heading">{form ? "Free XFA form checker" : "Free PDF tab order checker"}</h2>
        <p className={`${BODY} mt-2 max-w-2xl`}>
          {form ? "Check for XFA data and standard PDF form fields without running form scripts."
            : "Find pages with annotations where the PDF/UA-1 tab order setting is missing or different. This checks the setting only."}
          {" "}Runs in your browser without uploading the PDF. Up to 50 MB and 150 pages.
        </p>
        <input ref={input} hidden type="file" accept="application/pdf,.pdf" aria-label="Select a PDF to inspect"
          onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) inspect(file); }} />
        <div className="mt-4 flex flex-wrap gap-3">
          <button className={PRIMARY} disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Checking…" : "Check a PDF"} <ArrowChip />
          </button>
          {report && <button className={SECONDARY} onClick={() => setReport(null)}>Clear results</button>}
        </div>
        <div role="status" className="mt-4 text-sm text-ink-3 empty:hidden">
          {error || (report && ("xfa" in report ? <FormFindings report={report} /> : <Findings report={report} />))}
        </div>
      </div>
    </section>
  );
}
