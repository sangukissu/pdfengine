"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckSquare, Image as ImageIcon, Sparkles, ZoomIn } from "lucide-react";
import type { FigureBlock } from "@/lib/a11y/ast-schema";
import { figureAssetPath, isSmallIconFigure } from "./studio-helpers";

const PAGE_SIZE = 12;

type FigureFilter = "needs_review" | "all" | "decorative";

export function FiguresBulkTriage({
  documentId,
  figures,
  onUpdateFigure,
  onBulkMarkDecorative,
  onZoomImage,
  onJumpToPage,
}: {
  documentId: string;
  figures: FigureBlock[];
  onUpdateFigure: (id: string, patch: Partial<FigureBlock>) => void;
  onBulkMarkDecorative: (ids: string[]) => void;
  onZoomImage: (src: string, caption: string) => void;
  onJumpToPage: (page: number) => void;
}) {
  const [filter, setFilter] = useState<FigureFilter>("needs_review");
  const [pageIdx, setPageIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    if (filter === "decorative") return figures.filter((f) => f.is_decorative);
    if (filter === "needs_review") {
      return figures.filter(
        (f) => !f.is_decorative && (f.needs_human_alt_review || !f.alt_text.trim())
      );
    }
    return figures;
  }, [figures, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const visible = filtered.slice(safePageIdx * PAGE_SIZE, (safePageIdx + 1) * PAGE_SIZE);

  const smallIconIds = useMemo(
    () => figures.filter((f) => !f.is_decorative && isSmallIconFigure(f)).map((f) => f.id),
    [figures]
  );

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Filter & Bulk Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter figures">
          {(
            [
              ["needs_review", `Needs Review (${figures.filter((f) => !f.is_decorative && (f.needs_human_alt_review || !f.alt_text.trim())).length})`],
              ["all", `All (${figures.length})`],
              ["decorative", `Decorative (${figures.filter((f) => f.is_decorative).length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFilter(key);
                setPageIdx(0);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                filter === key
                  ? "bg-blue-700 text-white"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={() => {
              onBulkMarkDecorative(Array.from(selectedIds));
              setSelectedIds(new Set());
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-40"
          >
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Mark selected decorative ({selectedIds.size})
          </button>
          <button
            type="button"
            disabled={smallIconIds.length === 0}
            onClick={() => onBulkMarkDecorative(smallIconIds)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Mark small icons (&lt;80px) decorative ({smallIconIds.length})
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          {figures.length === 0
            ? "No figures detected in this document."
            : "No figures match this filter."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((fig) => {
            const path = figureAssetPath(fig);
            const thumbSrc = path
              ? `/api/documents/${encodeURIComponent(documentId)}/asset?path=${encodeURIComponent(path)}`
              : null;
            const checked = selectedIds.has(fig.id);

            return (
              <div
                key={fig.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row"
              >
                <div className="flex items-start gap-2.5 sm:w-36 sm:shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(fig.id)}
                    aria-label={`Select figure ${fig.id}`}
                    className="mt-1 h-4 w-4 rounded border-slate-400 text-blue-700"
                  />
                  <div className="relative h-24 w-28 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {thumbSrc ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumbSrc}
                          alt={fig.alt_text || `Figure ${fig.id}`}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onZoomImage(thumbSrc, fig.caption || fig.alt_text || `Figure ${fig.id}`)
                          }
                          aria-label={`Zoom figure ${fig.id}`}
                          className="absolute right-1 bottom-1 rounded bg-slate-900/75 p-1 text-white hover:bg-slate-900"
                        >
                          <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <ImageIcon className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onJumpToPage(fig.page)}
                        className="font-bold text-blue-700 hover:underline"
                      >
                        Page {fig.page}
                      </button>
                      <span className="font-mono text-slate-500">{fig.id}</span>
                      {fig.needs_human_alt_review && !fig.is_decorative && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Needs Alt Review
                        </span>
                      )}
                      {isSmallIconFigure(fig) && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          Small Icon (&lt;80px)
                        </span>
                      )}
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={fig.is_decorative}
                        onChange={(e) =>
                          onUpdateFigure(fig.id, { is_decorative: e.target.checked })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                      />
                      Decorative artifact
                    </label>
                  </div>

                  {!fig.is_decorative && (
                    <>
                      <label className="block text-xs font-semibold text-slate-700">
                        Alt Text (ISO 14289-1 / WCAG 1.1.1)
                        <textarea
                          rows={2}
                          value={fig.alt_text}
                          onChange={(e) =>
                            onUpdateFigure(fig.id, {
                              alt_text: e.target.value,
                              needs_human_alt_review: false,
                            })
                          }
                          placeholder="Describe the essential data or meaning conveyed by this figure…"
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-950 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-slate-700">
                        Visible Caption (optional)
                        <input
                          type="text"
                          value={fig.caption || ""}
                          onChange={(e) =>
                            onUpdateFigure(fig.id, { caption: e.target.value || null })
                          }
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-950"
                        />
                      </label>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs">
          <button
            type="button"
            disabled={safePageIdx === 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            ← Prev 12
          </button>
          <span className="font-semibold text-slate-700">
            Page {safePageIdx + 1} of {totalPages} ({filtered.length} figures)
          </span>
          <button
            type="button"
            disabled={safePageIdx >= totalPages - 1}
            onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            Next 12 →
          </button>
        </div>
      )}
    </div>
  );
}
