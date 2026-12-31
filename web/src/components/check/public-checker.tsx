"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowChip, FOCUS, PLATE, PRIMARY, RAISED, SECONDARY } from "@/components/app/ui";
import { FileCheckIcon } from "@/components/icons";
import { blockedMessage, checkPdfInBrowser } from "@/lib/a11y/browser-check";
import { BATCH_LIMIT, type InventoryRow } from "@/lib/a11y/inventory";
import { recordCheck } from "@/lib/seo/checker-events";
import { fileProblem } from "./check-report";
import { InventoryReport } from "./inventory-report";

export function PublicChecker() {
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const [progress, setProgress] = useState("");
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<InventoryRow[]>([]);

  useEffect(() => () => { run.current++; }, []);
  function reset() {
    run.current++;
    setRows([]);
    setError("");
    setProgress("");
    panel.current?.focus();
  }

  async function check(files: File[]) {
    if (!files.length || progress) return;
    if (files.length > BATCH_LIMIT) {
      setError(`Choose up to ${BATCH_LIMIT} files at a time. No files were checked.`);
      return;
    }
    const id = ++run.current;
    recordCheck("pdf_check_started");
    const batch: InventoryRow[] = [];
    setError("");
    // Keep at most one decoded document in memory. Never write to the signed-in checkout slot.
    for (const file of files) {
      if (id !== run.current) return;
      const label = `Checking file ${batch.length + 1} of ${files.length}`;
      setProgress(label);
      const name = file.name;
      const problem = fileProblem(file);
      if (problem) {
        batch.push({ name, error: problem });
        continue;
      }
      try {
        const result = await checkPdfInBrowser(file, (n, total) => {
          if (id === run.current) setProgress(`${label} · Page ${n} of ${total}`);
        });
        if (result.blocked) {
          batch.push({ name, error: blockedMessage(result.blocked, result.pageCount) });
        } else {
          batch.push({ name, result });
        }
      } catch {
        batch.push({ name, error: "The check couldn’t finish. Try reopening this PDF or refreshing the page." });
      }
    }
    if (id !== run.current) return;
    setProgress("");
    setRows(batch);
    recordCheck(batch.some(row => row.result) ? "pdf_check_completed" : "pdf_check_unavailable");
    panel.current?.focus();
  }

  return (
    <div ref={panel} tabIndex={-1} role="region" aria-label="PDF accessibility check" id="checker"
      className={`${PLATE} mt-6 scroll-mt-24 p-1.5 sm:p-2 ${FOCUS}`}>
      <span role="status" className="sr-only">{progress || (rows.length ? "Check complete. Results below." : "")}</span>
      {rows.length ? <InventoryReport rows={rows} reset={reset} /> : (
        <div className={`${RAISED} plate-dots flex flex-col items-center gap-3 px-4 py-8 text-center sm:py-10 ${drag ? "ring-2 ring-primary" : ""}`}
          onDragOver={e => { e.preventDefault(); if (!progress) setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); void check(Array.from(e.dataTransfer.files)); }}>
          <FileCheckIcon size={28} className="text-primary-text" />
          {progress ? (
            <>
              <p className="font-medium text-ink">{progress}</p>
              <button className={SECONDARY} onClick={reset}>Discard results and stop queue</button>
            </>
          ) : (
            <>
              <input hidden ref={input} type="file" multiple accept="application/pdf,.pdf" aria-label="Select PDFs"
                onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void check(files); }} />
              <button className={PRIMARY} onClick={() => input.current?.click()}>Choose PDFs <ArrowChip /></button>
              <p className="text-sm text-ink-4">Or drop up to {BATCH_LIMIT} PDFs here · 50 MB and 150 pages per file</p>
              <noscript>Enable JavaScript to run the checker on your device.</noscript>
            </>
          )}
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        </div>
      )}
    </div>
  );
}
