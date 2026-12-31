"use client";

import { useMemo, useState } from "react";
import { ArrowUpRightIcon, DownloadIcon, SearchIcon, XIcon } from "@/components/icons";
import { FOCUS, PLATE, RAISED } from "@/components/app/ui";
import type { StudyDocumentRow } from "@/data/research/study-2026";
import { STUDY_2026_CSV_PATH } from "@/data/research/study-2026";

type SortKey = "rank" | "failedChecks" | "allyScore" | "pages";

export function StudyExplorer({
  documents,
  categories,
  tools,
}: {
  documents: readonly StudyDocumentRow[];
  categories: readonly string[];
  tools: readonly string[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [tool, setTool] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "tagged-fail" | "untagged" | "pass" | "red">("all");
  const [sortBy, setSortBy] = useState<SortKey>("rank");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = documents.filter((doc) => {
      if (category !== "All" && doc.category !== category) return false;
      if (tool !== "All" && doc.authoringTool !== tool) return false;
      if (doc.triageTier === "red" && statusFilter !== "all" && statusFilter !== "red") return false;
      if (statusFilter === "tagged-fail" && !(doc.isTagged && !doc.isoCompliant)) return false;
      if (statusFilter === "untagged" && doc.isTagged) return false;
      if (statusFilter === "pass" && !doc.isoCompliant) return false;
      if (statusFilter === "red" && doc.triageTier !== "red") return false;
      if (!q) return true;
      const hay = `${doc.title} ${doc.organization} ${doc.category} ${doc.region} ${doc.authoringTool} ${doc.sha256}`.toLowerCase();
      return hay.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === "failedChecks" || sortBy === "allyScore") {
        const blocked = Number(a.triageTier === "red") - Number(b.triageTier === "red");
        if (blocked) return blocked;
      }
      if (sortBy === "failedChecks") return b.failedChecks - a.failedChecks;
      if (sortBy === "allyScore") return a.allyScore - b.allyScore;
      if (sortBy === "pages") return b.pages - a.pages;
      return a.rank - b.rank;
    });
    return sorted;
  }, [documents, query, category, tool, statusFilter, sortBy]);

  const visibleRows = showAll ? filtered : filtered.slice(0, 25);

  return (
    <div className="flex flex-col gap-5">
      {/* Controls Plate */}
      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <div className={`${RAISED} flex flex-col gap-4 p-4 sm:p-5`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1">
              <label htmlFor="study-search" className="sr-only">
                Search all 100 audited public PDFs
              </label>
              <SearchIcon
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-6"
              />
              <input
                id="study-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowAll(true);
                }}
                placeholder="Search agency, school, university, form, state, or SHA-256…"
                className={`min-h-11 w-full rounded-xl border border-edge/[0.12] bg-surface-2 py-2 pl-9 pr-9 text-[14px] text-ink placeholder:text-ink-6 sm:min-h-0 ${FOCUS}`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-6 hover:text-ink ${FOCUS}`}
                >
                  <XIcon size={14} />
                </button>
              )}
            </div>

            <a
              href={STUDY_2026_CSV_PATH}
              download
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-[13.5px] font-medium text-primary-text transition-colors hover:bg-primary/15 sm:min-h-0 ${FOCUS}`}
            >
              <DownloadIcon size={14} />
              Download all 100 rows (CSV)
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="study-cat" className="block text-[11.5px] font-medium text-ink-6">
                Public Sector
              </label>
              <select
                id="study-cat"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setShowAll(true);
                }}
                className={`mt-1 min-h-11 w-full rounded-lg border border-edge/[0.12] bg-surface-2 px-3 py-1.5 text-[13.5px] text-ink sm:min-h-0 ${FOCUS}`}
              >
                <option value="All">All 10 sectors (100 PDFs)</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="study-tool" className="block text-[11.5px] font-medium text-ink-6">
                Authoring Software
              </label>
              <select
                id="study-tool"
                value={tool}
                onChange={(e) => {
                  setTool(e.target.value);
                  setShowAll(true);
                }}
                className={`mt-1 min-h-11 w-full rounded-lg border border-edge/[0.12] bg-surface-2 px-3 py-1.5 text-[13.5px] text-ink sm:min-h-0 ${FOCUS}`}
              >
                <option value="All">All authoring tools</option>
                {tools.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="study-status" className="block text-[11.5px] font-medium text-ink-6">
                Audit Filter
              </label>
              <select
                id="study-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as typeof statusFilter);
                  setShowAll(true);
                }}
                className={`mt-1 min-h-11 w-full rounded-lg border border-edge/[0.12] bg-surface-2 px-3 py-1.5 text-[13.5px] text-ink sm:min-h-0 ${FOCUS}`}
              >
                <option value="all">All documents</option>
                <option value="tagged-fail">Tagged with failures (57)</option>
                <option value="untagged">Untagged (40)</option>
                <option value="pass">Passed ISO 14289-1 (1)</option>
                <option value="red">Not tested (2)</option>
              </select>
            </div>

            <div>
              <label htmlFor="study-sort" className="block text-[11.5px] font-medium text-ink-6">
                Sort By
              </label>
              <select
                id="study-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className={`mt-1 min-h-11 w-full rounded-lg border border-edge/[0.12] bg-surface-2 px-3 py-1.5 text-[13.5px] text-ink sm:min-h-0 ${FOCUS}`}
              >
                <option value="rank">Dataset order (#1–#100)</option>
                <option value="failedChecks">Most failed checks first</option>
                <option value="allyScore">Lowest accessibility score first</option>
                <option value="pages">Most pages first</option>
              </select>
            </div>
          </div>

          <p className="text-[12.5px] text-ink-6">
            Showing <strong className="font-medium text-ink-3">{visibleRows.length}</strong> of{" "}
            <strong className="font-medium text-ink-3">{filtered.length}</strong> matching public documents (
            {documents.length} total in corpus)
          </p>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto rounded-2xl border border-edge/[0.08] bg-surface-2">
        <table className="w-full min-w-[760px] border-collapse text-left text-[13.5px]">
          <caption className="sr-only">
            Complete 100-document audit explorer for the 2026 Public PDF Accessibility Study
          </caption>
          <thead>
            <tr className="border-b border-edge/[0.08] bg-surface-3/40 text-[12px] font-medium text-ink-5">
              <th scope="col" className="px-4 py-3">
                #
              </th>
              <th scope="col" className="px-4 py-3">
                Document &amp; Publisher
              </th>
              <th scope="col" className="px-4 py-3">
                Sector
              </th>
              <th scope="col" className="px-4 py-3">
                Authoring Tool
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Pages
              </th>
              <th scope="col" className="px-3 py-3">
                Tagged
              </th>
              <th scope="col" className="px-3 py-3 text-right">
                Failed Checks
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Result
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge/[0.06]">
            {visibleRows.map((doc) => {
              const isRed = doc.triageTier === "red";
              return (
                <tr key={doc.id} className="align-top transition-colors hover:bg-surface-3/25">
                  <td className="px-4 py-3 font-mono text-[12px] text-ink-6">{doc.rank}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{doc.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-ink-6">
                      <span>{doc.organization}</span>
                      <span aria-hidden="true">·</span>
                      <a
                        href={doc.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`touch-target relative inline-flex items-center gap-0.5 text-primary-text hover:underline ${FOCUS}`}
                      >
                        Source PDF
                        <ArrowUpRightIcon size={11} />
                      </a>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px]" title={`SHA-256: ${doc.sha256}`}>
                        sha256:{doc.sha256.slice(0, 8)}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-4">{doc.category}</td>
                  <td className="px-4 py-3 text-ink-4">{doc.authoringTool}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-ink-3">{doc.pages}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11.5px] font-medium ${
                        doc.isTagged
                          ? "bg-surface-3 text-ink-3"
                          : "border border-warn/25 bg-warn/10 text-warn"
                      }`}
                    >
                      {isRed ? "—" : doc.isTagged ? "Yes" : "No"}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[13px] tabular-nums text-ink">
                    {isRed ? "—" : doc.failedChecks.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {doc.isoCompliant ? (
                      <span className="inline-block rounded-full border border-good/30 bg-good/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-good">
                        PASS · 100
                      </span>
                    ) : isRed ? (
                      <span className="inline-block rounded-full border border-edge/[0.16] bg-surface-3 px-2.5 py-0.5 text-[11.5px] font-medium text-ink-4">
                        Not tested
                      </span>
                    ) : (
                      <span className="inline-block rounded-full border border-warn/30 bg-warn/10 px-2.5 py-0.5 text-[11.5px] font-medium text-warn">
                        FAIL · {doc.allyScore}/100
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Expand all button */}
      {!showAll && filtered.length > 25 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={`min-h-11 rounded-full border border-edge/[0.14] bg-surface-2 px-5 py-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-3 sm:min-h-0 ${FOCUS}`}
          >
            Show all {filtered.length} audited documents
          </button>
        </div>
      )}
    </div>
  );
}
