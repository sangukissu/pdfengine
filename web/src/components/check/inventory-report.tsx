import { ArrowChip, BODY, FOCUS, H2, INLINE_LINK, PRIMARY, RAISED, SECONDARY } from "@/components/app/ui";
import { GET_STARTED_HREF } from "@/data/site";
import { checkLabels, guides, inventoryCsv, type InventoryRow } from "@/lib/a11y/inventory";
import { plural } from "./check-report";

function download(rows: InventoryRow[]) {
  const url = URL.createObjectURL(new Blob([inventoryCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "pdf-accessibility-inventory.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function FileDetails({ row, expanded }: { row: InventoryRow; expanded: boolean }) {
  const { name, result, error } = row;
  const summary = result
    ? plural(result.pageCount, "page") + " · " + result.failing + " to review"
    : "Couldn’t check";
  return (
    <details open={expanded} className={RAISED}>
      <summary className={`cursor-pointer rounded-xl p-4 text-[15px] text-ink ${FOCUS}`}>
        <bdi className="font-medium [overflow-wrap:anywhere]">{name}</bdi>
        <span className="ml-2 inline-block text-sm text-ink-4">{summary}</span>
      </summary>
      {result ? (
        <div className="px-4 pb-4">
          {result.pagesWithoutText.length > 0 && (
            <p className={`mb-3 ${BODY}`}>Possible scan pages · {result.pagesWithoutText.join(", ")}</p>
          )}
          <ul>
            {[...result.checks].sort((a, b) => Number(b.state === "fail") - Number(a.state === "fail")).map(c => (
              <li key={c.key} className="grid gap-1 border-t border-edge/10 py-3 text-sm sm:grid-cols-[9rem_1fr_auto] sm:gap-4">
                <span className={c.state === "fail" ? "font-medium text-ink" : "text-ink-5"}>{checkLabels[c.state]}</span>
                <span className="[overflow-wrap:anywhere]"><strong className="font-medium text-ink">{c.name}. </strong>{c.found}</span>
                {c.state === "fail" && (
                  <a data-oa-event="pdf_check_guide_click" href={`/pdf-accessibility-errors/${guides[c.key]}`} className={INLINE_LINK}>
                    Fix guide<span className="sr-only"> for {c.name}</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : <p className={`px-4 pb-4 ${BODY}`}>{error}</p>}
    </details>
  );
}

export function InventoryReport({ rows, reset }: { rows: InventoryRow[]; reset: () => void }) {
  const reviewed = rows.filter(row => row.result);
  const flagged = reviewed.filter(row => row.result && row.result.failing > 0);
  const pages = flagged.reduce((n, row) => n + (row.result?.pageCount ?? 0), 0);
  return (
    <div className="grid gap-2">
      <div className={`${RAISED} p-5 sm:p-6`}>
        <h2 className={H2}>{reviewed.length} of {rows.length} checked · {flagged.length} flagged</h2>
        <p className={`mt-2 max-w-3xl ${BODY}`}>
          {flagged.length > 0 && <>Flagged files contain {plural(pages, "page")} in total. </>}
          Even a PDF with no flags needs a reading order, keyboard and content review.
          This screen cannot establish PDF/UA or WCAG conformance.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button data-oa-event="pdf_inventory_download" className={SECONDARY} onClick={() => download(rows)}>Download CSV</button>
          <button className={SECONDARY} onClick={reset}>Clear and start over</button>
        </div>
        <p className="mt-2 text-xs text-ink-5">The CSV includes filenames. Check them before sharing.</p>
      </div>
      {rows.map((row, i) => <FileDetails key={i} row={row} expanded={rows.length === 1} />)}
      {reviewed.length > 0 && (
        <div className={`${RAISED} p-5 sm:p-6`}>
          <h3 className="font-medium text-ink">Need a rebuilt PDF and web page?</h3>
          <p className={`mt-1 max-w-2xl ${BODY}`}>
            Sign in and select the file again to start a fix. Your first PDF up to 5 pages is free.
            Keep private records off the upload service.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <a data-oa-event="pdf_check_fix_click" className={PRIMARY} href={GET_STARTED_HREF}>Fix a PDF <ArrowChip /></a>
            {pages > 0 && <a data-oa-event="pdf_check_cost_click" className={INLINE_LINK} href={`/pdf-remediation-cost-calculator#pages=${pages}${flagged.length > 1 ? "&batch=1" : ""}`}>Estimate cost for {plural(pages, "page")}</a>}
          </div>
        </div>
      )}
    </div>
  );
}
