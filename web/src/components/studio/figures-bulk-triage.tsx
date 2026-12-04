"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon, ZoomIn } from "lucide-react";
import type { FigureBlock } from "@/lib/a11y/ast-schema";
import { figureAssetPath, isSmallIconFigure } from "./studio-helpers";
import {
  FIELD_SM,
  GHOST_SM,
  ICON_BTN_SM,
  LABEL,
  ON_PLATE_SM,
  SEGMENT,
  SEGMENT_OFF,
  SEGMENT_ON,
  SEGMENTS,
  StatusPill,
  TEXTAREA,
} from "@/components/app/ui";

const PAGE_SIZE = 12;

type FigureFilter = "needs_review" | "all" | "decorative";

export function needsDescription(f: FigureBlock): boolean {
  return !f.is_decorative && (f.needs_human_alt_review || !f.alt_text.trim());
}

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
  const needCount = useMemo(() => figures.filter(needsDescription).length, [figures]);
  const [filter, setFilter] = useState<FigureFilter>(needCount > 0 ? "needs_review" : "all");
  const [pageIdx, setPageIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    if (filter === "decorative") return figures.filter((f) => f.is_decorative);
    if (filter === "needs_review") return figures.filter(needsDescription);
    return figures;
  }, [figures, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const visible = filtered.slice(safePageIdx * PAGE_SIZE, (safePageIdx + 1) * PAGE_SIZE);

  const tinyIds = useMemo(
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

  const filters: Array<[FigureFilter, string]> = [
    ["needs_review", `Need a description · ${needCount}`],
    ["all", `All · ${figures.length}`],
    ["decorative", `Decoration · ${figures.filter((f) => f.is_decorative).length}`],
  ];

  if (figures.length === 0) {
    return <p className="px-1 py-10 text-center text-[14px] text-ink-6">This document has no images.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5">
        <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
          <div className={SEGMENTS} role="group" aria-label="Show images">
            {filters.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => {
                  setFilter(key);
                  setPageIdx(0);
                }}
                className={`${SEGMENT} ${filter === key ? SEGMENT_ON : SEGMENT_OFF}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {(selectedIds.size > 0 || tinyIds.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedIds.size > 0 && (
              <button
                type="button"
                className={ON_PLATE_SM}
                onClick={() => {
                  onBulkMarkDecorative(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }}
              >
                Mark {selectedIds.size} selected as decoration
              </button>
            )}
            {tinyIds.length > 0 && (
              <button type="button" className={ON_PLATE_SM} onClick={() => onBulkMarkDecorative(tinyIds)}>
                Mark {tinyIds.length} tiny {tinyIds.length === 1 ? "image" : "images"} as decoration
              </button>
            )}
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="px-1 py-10 text-center text-[14px] text-ink-6">
          {filter === "needs_review" ? "Every image has a description." : "Nothing here."}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {visible.map((fig) => {
            const path = figureAssetPath(fig);
            const thumbSrc = path
              ? `/api/documents/${encodeURIComponent(documentId)}/asset?path=${encodeURIComponent(path)}`
              : null;
            const tiny = isSmallIconFigure(fig);
            return (
              <li
                key={fig.id}
                className="plate-corners-sm flex flex-col gap-3 bg-surface p-3.5 shadow-[var(--plate-shadow),0_0_0_1px_rgb(var(--edge-rgb)/0.06)] sm:flex-row sm:p-4"
              >
                <div className="flex items-start gap-3 sm:shrink-0">
                  <input
                    type="checkbox"
                    className="app-check mt-1"
                    checked={selectedIds.has(fig.id)}
                    onChange={() => toggleSelect(fig.id)}
                    aria-label={`Select the image on page ${fig.page}`}
                  />
                  <div className="plate-corners-xs relative h-28 w-32 overflow-hidden bg-surface-2">
                    {thumbSrc ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={thumbSrc} alt="" loading="lazy" className="h-full w-full object-contain" />
                        <button
                          type="button"
                          onClick={() => onZoomImage(thumbSrc, fig.caption || fig.alt_text || `Image on page ${fig.page}`)}
                          aria-label={`Enlarge the image on page ${fig.page}`}
                          className="absolute bottom-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80"
                        >
                          <ZoomIn className="size-3.5" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <div className="grid h-full w-full place-items-center text-ink-7">
                        <ImageIcon className="size-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onJumpToPage(fig.page)}
                        className={`${GHOST_SM} -ml-2 h-7! px-2! text-[13px]!`}
                      >
                        Page {fig.page}
                      </button>
                      {needsDescription(fig) && <StatusPill tone="warn">Needs a description</StatusPill>}
                      {tiny && !fig.is_decorative && <StatusPill tone="neutral">Tiny image</StatusPill>}
                    </div>
                    <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
                      <input
                        type="checkbox"
                        className="app-check"
                        checked={fig.is_decorative}
                        onChange={(e) => onUpdateFigure(fig.id, { is_decorative: e.target.checked })}
                      />
                      Decoration only
                    </label>
                  </div>

                  {fig.is_decorative ? (
                    <p className="text-[13.5px] text-ink-6">Screen readers skip this image.</p>
                  ) : (
                    <>
                      <label className={LABEL}>
                        Description for screen readers
                        <textarea
                          rows={2}
                          value={fig.alt_text}
                          onChange={(e) =>
                            onUpdateFigure(fig.id, { alt_text: e.target.value, needs_human_alt_review: false })
                          }
                          placeholder="What does this image show? A sentence or two."
                          className={`${TEXTAREA} mt-1.5`}
                        />
                      </label>
                      <input
                        type="text"
                        aria-label="Caption"
                        value={fig.caption || ""}
                        onChange={(e) => onUpdateFigure(fig.id, { caption: e.target.value || null })}
                        placeholder="Caption (optional)"
                        className={FIELD_SM}
                      />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <nav aria-label="More images" className="flex items-center justify-between gap-3 px-1 pt-1">
          <button
            type="button"
            disabled={safePageIdx === 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            aria-label="Previous images"
            className={ICON_BTN_SM}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="text-[13px] text-ink-6">
            {safePageIdx * PAGE_SIZE + 1}–{Math.min(filtered.length, (safePageIdx + 1) * PAGE_SIZE)} of {filtered.length}
          </span>
          <button
            type="button"
            disabled={safePageIdx >= totalPages - 1}
            onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
            aria-label="Next images"
            className={ICON_BTN_SM}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
