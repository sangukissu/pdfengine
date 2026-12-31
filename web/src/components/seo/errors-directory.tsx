"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, SearchIcon, XIcon } from "@/components/icons";
import { BODY, FOCUS, H2, H3, PLATE, RAISED } from "@/components/app/ui";
import { matchesCheckerLabel, reportCodes } from "@/lib/seo/error-search";
import type { ErrorCategory } from "@/data/seo/types";

export interface ErrorDirectoryItem {
  rules: readonly string[];
  slug: string;
  path: string;
  category: ErrorCategory;
  errorLabel: string;
  bluf: string;
  isoClause: string;
  flaggedBy: readonly string[];
  exactMessages: readonly string[];
  prevalencePct: number | null;
}

const CATEGORIES: readonly ("All" | ErrorCategory)[] = [
  "All",
  "Structure & Metadata",
  "Headings & Reading Order",
  "Tables & Figures",
  "Fonts, Links & Forms",
];

const CHECKERS: readonly { id: string; label: string; match: string }[] = [
  { id: "all", label: "All checkers", match: "" },
  { id: "pac", label: "PAC 2026", match: "pac" },
  { id: "verapdf", label: "veraPDF", match: "verapdf" },
  { id: "acrobat", label: "Adobe Acrobat", match: "acrobat" },
  { id: "ally", label: "Canvas / Blackboard Ally", match: "ally" },
];

export function ErrorsDirectory({ items }: { items: readonly ErrorDirectoryItem[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"All" | ErrorCategory>("All");
  const [checker, setChecker] = useState<string>("all");
  const codes = useMemo(() => reportCodes(query), [query]);
  const unmapped = codes.filter(code => !items.some(item => item.rules.includes(code)));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const checkerMatch = CHECKERS.find((c) => c.id === checker)?.match ?? "";

    return items.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (checkerMatch) {
        const hitChecker = item.flaggedBy.some((f) => f.toLowerCase().includes(checkerMatch));
        if (!hitChecker) return false;
      }
      if (!q) return true;
      if (codes.length) return item.rules.some(code => codes.includes(code));
      return matchesCheckerLabel(q, [
        item.errorLabel,
        item.bluf,
        item.category,
        item.isoClause,
        ...item.flaggedBy,
        ...item.exactMessages,
      ]);
    });
  }, [items, query, category, checker, codes]);

  const grouped = useMemo(() => {
    const activeCategories =
      category === "All" ? (CATEGORIES.slice(1) as ErrorCategory[]) : [category];
    return activeCategories
      .map((cat) => ({
        category: cat,
        rows: filtered.filter((item) => item.category === cat),
      }))
      .filter((g) => g.rows.length > 0);
  }, [filtered, category]);

  return (
    <div className="flex flex-col gap-10">
      {/* Search + Filter control bar */}
      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <div className={`${RAISED} flex flex-col gap-4 p-4 sm:p-5`}>
          <div className="relative">
            <label htmlFor="error-search-input" className="sr-only">
              Search PDF error messages
            </label>
            <SearchIcon
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-6"
            />
            <textarea
              id="error-search-input"
              rows={2}
              spellCheck={false}
              autoComplete="off"
              maxLength={8000}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try Tab order failed or paste rule numbers such as 7.18.3-1, 7.1-10"
              className={`w-full rounded-xl border border-edge/[0.12] bg-surface-2 py-2.5 pl-10 pr-10 text-[14.5px] text-ink placeholder:text-ink-6 ${FOCUS}`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-6 hover:text-ink ${FOCUS}`}
              >
                <XIcon size={14} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-5">
            <span>Try an example</span>
            {["Figure has BBox", "Tagged annotations failed", "7.18.3-1, 7.1-10, 7.3-1"].map(example => (
              <button type="button" key={example} className={`text-primary-text underline underline-offset-4 ${FOCUS}`}
                onClick={() => { setQuery(example); setCategory("All"); setChecker("all"); }}>
                {example}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Category filter pills */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by error topic">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={active}
                    className={`touch-target relative rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${FOCUS} ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "border border-edge/[0.1] bg-surface-2 text-ink-4 hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Checker filter pills */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by accessibility checker">
              {CHECKERS.map((c) => {
                const active = checker === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChecker(c.id)}
                    aria-pressed={active}
                    className={`touch-target relative rounded-full px-2.5 py-1 text-[12px] transition-colors ${FOCUS} ${
                      active
                        ? "border border-primary/40 bg-primary/10 font-medium text-primary-text"
                        : "border border-edge/[0.08] text-ink-5 hover:text-ink"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p role="status" className="text-[12.5px] text-ink-6">
            Showing <strong className="font-medium text-ink-3">{filtered.length}</strong> of {items.length} PDF
            accessibility error guides
            {codes.length > 0 && <> · Matched by rule number only</>}
            {unmapped.length > 0 && <span className="block">No guide for {unmapped.slice(0, 8).join(", ")}
              {unmapped.length > 8 && ` and ${unmapped.length - 8} more`}. Check the full profile for these rules.</span>}
          </p>
        </div>
      </div>

      {/* Results */}
      {grouped.length === 0 ? (
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} p-8 text-center`}>
            <p className="text-[15px] font-medium text-ink">No matching error guide found.</p>
            <p className="mt-1.5 text-[14px] text-ink-5">
              Try searching a shorter keyword like &ldquo;table&rdquo;, &ldquo;heading&rdquo;, &ldquo;font&rdquo;, or
              clear your filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("All");
                setChecker("all");
              }}
              className={`mt-4 rounded-full border border-edge/[0.14] px-4 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-2 ${FOCUS}`}
            >
              Reset filters
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-14">
          {grouped.map((group) => (
            <section key={group.category} aria-labelledby={`err-cat-${CATEGORIES.indexOf(group.category)}`}>
              <div className="flex items-baseline justify-between gap-4">
                <h2 id={`err-cat-${CATEGORIES.indexOf(group.category)}`} className={H2}>
                  {group.category}
                </h2>
                <span className="text-[13px] text-ink-6">
                  {group.rows.length} {group.rows.length === 1 ? "error" : "errors"}
                </span>
              </div>
              <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
                <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
                  {group.rows.map((err) => (
                    <li key={err.slug} className="min-w-0">
                      <Link
                        href={err.path}
                        className={`${RAISED} group flex h-full min-w-0 flex-col p-5 transition-colors hover:bg-surface-2 sm:p-6 [overflow-wrap:anywhere] ${FOCUS}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-6">
                          <span>{err.flaggedBy.slice(0, 3).join(" · ")}</span>
                          {err.prevalencePct !== null && (
                            <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 font-medium text-primary-text">
                              Related flags in {err.prevalencePct}%
                            </span>
                          )}
                        </div>
                        <h3 className={`mt-2.5 ${H3}`}>{err.errorLabel}</h3>
                        {codes.length > 0 && (
                          <p className="mt-2 text-sm font-medium text-primary-text">
                            {err.rules.filter(code => codes.includes(code)).join(" · ")}
                          </p>
                        )}
                        <p className={`mt-2 flex-1 ${BODY}`}>{err.bluf}</p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                          See plain-English fix
                          <ArrowRightIcon
                            size={14}
                            className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
