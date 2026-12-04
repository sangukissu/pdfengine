"use client";

import {
  ArrowDown,
  ArrowUp,
  IndentDecrease,
  IndentIncrease,
  Link2,
  Plus,
  Trash2,
  ZoomIn,
} from "lucide-react";
import type { Block, TextRun } from "@/lib/a11y/ast-schema";
import { figureAssetPath, normalizeListItem } from "./studio-helpers";

function runsToPlainText(runs: TextRun[]): string {
  return runs.map((r) => r.text).join("");
}

export function BlockEditorCard({
  documentId,
  block,
  isFirst,
  isLast,
  isActive,
  onFocus,
  onChange,
  onMoveUp,
  onMoveDown,
  onDelete,
  onZoomImage,
}: {
  documentId: string;
  block: Block;
  isFirst: boolean;
  isLast: boolean;
  isActive: boolean;
  onFocus: () => void;
  onChange: (next: Block) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onZoomImage: (src: string, caption: string) => void;
}) {
  const badgeLabel =
    block.type === "heading"
      ? `H${block.level}`
      : block.type === "form_field"
        ? `Form (${block.field_type})`
        : block.type.toUpperCase();

  return (
    <div
      id={`studio-block-${block.id}`}
      onClick={onFocus}
      className={`rounded-xl border p-3.5 transition ${
        isActive
          ? "border-blue-600 bg-blue-50/30 ring-1 ring-blue-600"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      {/* Block Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
            {badgeLabel}
          </span>
          <span className="font-semibold text-slate-600">p.{block.page}</span>
          <span className="font-mono text-[11px] text-slate-600">{block.id}</span>
        </div>

        <div className="flex items-center gap-1">
          {block.type === "heading" && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  type: "paragraph",
                  id: block.id,
                  page: block.page,
                  runs: [{ text: block.text, bold: false, italic: false, code: false }],
                })
              }
              className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              → Paragraph
            </button>
          )}
          {block.type === "paragraph" && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  type: "heading",
                  id: block.id,
                  page: block.page,
                  level: 2,
                  text: runsToPlainText(block.runs),
                })
              }
              className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              → H2
            </button>
          )}
          <button
            type="button"
            disabled={isFirst}
            onClick={onMoveUp}
            aria-label={`Move block ${block.id} up`}
            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={isLast}
            onClick={onMoveDown}
            aria-label={`Move block ${block.id} down`}
            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete block ${block.id}`}
            className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Block Body Editor */}
      <div className="mt-2.5 space-y-2.5 text-xs">
        {block.type === "heading" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`h-lvl-${block.id}`}>
              Heading level
            </label>
            <select
              id={`h-lvl-${block.id}`}
              value={block.level}
              onChange={(e) => onChange({ ...block, level: Number(e.target.value) || 2 })}
              className="rounded-md border border-slate-300 bg-white px-2 py-1.5 font-bold text-slate-900"
            >
              {[2, 3, 4, 5, 6].map((lvl) => (
                <option key={lvl} value={lvl}>
                  H{lvl}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label={`Heading text for ${block.id}`}
              value={block.text}
              onChange={(e) => onChange({ ...block, text: e.target.value })}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-bold text-slate-950"
            />
          </div>
        )}

        {block.type === "paragraph" && (
          <div className="space-y-2">
            <textarea
              rows={3}
              aria-label={`Paragraph text for ${block.id}`}
              value={runsToPlainText(block.runs)}
              onChange={(e) => {
                const nextText = e.target.value;
                const linkRuns = block.runs.filter((r) => Boolean(r.href));
                if (linkRuns.length === 0) {
                  onChange({
                    ...block,
                    runs: [{ text: nextText, bold: false, italic: false, code: false }],
                  });
                  return;
                }
                // Re-attach existing link hrefs onto matching substrings so typo fixes never drop hyperlinks
                const rebuilt: TextRun[] = [];
                let remaining = nextText;
                for (const lr of linkRuns) {
                  const idx = lr.text ? remaining.indexOf(lr.text) : -1;
                  if (idx >= 0) {
                    if (idx > 0) {
                      rebuilt.push({
                        text: remaining.slice(0, idx),
                        bold: false,
                        italic: false,
                        code: false,
                      });
                    }
                    rebuilt.push(lr);
                    remaining = remaining.slice(idx + lr.text.length);
                  } else {
                    rebuilt.push(lr);
                  }
                }
                if (remaining.length > 0) {
                  rebuilt.push({ text: remaining, bold: false, italic: false, code: false });
                }
                onChange({ ...block, runs: rebuilt });
              }}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-950"
            />
            {/* Separate Editable Inline Links List so editing never drops hyperlinks */}
            {block.runs.some((r) => Boolean(r.href)) && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2">
                <p className="flex items-center gap-1 text-[11px] font-bold text-blue-900">
                  <Link2 className="h-3 w-3" aria-hidden="true" />
                  Inline Links in this Paragraph
                </p>
                <div className="mt-1.5 space-y-1.5">
                  {block.runs.map((run, rIdx) =>
                    run.href ? (
                      <div key={rIdx} className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Link label"
                          value={run.text}
                          onChange={(e) => {
                            const nextRuns = block.runs.map((r, i) =>
                              i === rIdx ? { ...r, text: e.target.value } : r
                            );
                            onChange({ ...block, runs: nextRuns });
                          }}
                          className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                        />
                        <input
                          type="url"
                          aria-label="Link URL"
                          value={run.href}
                          onChange={(e) => {
                            const nextRuns = block.runs.map((r, i) =>
                              i === rIdx ? { ...r, href: e.target.value || null } : r
                            );
                            onChange({ ...block, runs: nextRuns });
                          }}
                          className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px]"
                        />
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {block.type === "list" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={block.ordered}
                  onChange={(e) => onChange({ ...block, ordered: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                />
                Numbered / Ordered List
              </label>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...block,
                    items: [
                      ...block.items,
                      { indent: 0, runs: [{ text: "", bold: false, italic: false, code: false }] },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Item
              </button>
            </div>
            <div className="space-y-1.5">
              {block.items.map((rawItem, idx) => {
                const item = normalizeListItem(rawItem);
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5"
                    style={{ paddingLeft: `${item.indent * 14}px` }}
                  >
                    <button
                      type="button"
                      disabled={item.indent <= 0}
                      onClick={() => {
                        const next = block.items.map((it, i) => {
                          const n = normalizeListItem(it);
                          return i === idx ? { ...n, indent: Math.max(0, n.indent - 1) } : n;
                        });
                        onChange({ ...block, items: next });
                      }}
                      aria-label="Outdent list item"
                      className="rounded border border-slate-200 p-1 text-slate-600 disabled:opacity-30"
                    >
                      <IndentDecrease className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={item.indent >= 4}
                      onClick={() => {
                        const next = block.items.map((it, i) => {
                          const n = normalizeListItem(it);
                          return i === idx ? { ...n, indent: Math.min(4, n.indent + 1) } : n;
                        });
                        onChange({ ...block, items: next });
                      }}
                      aria-label="Indent list item"
                      className="rounded border border-slate-200 p-1 text-slate-600 disabled:opacity-30"
                    >
                      <IndentIncrease className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <input
                      type="text"
                      aria-label={`List item ${idx + 1}`}
                      value={runsToPlainText(item.runs)}
                      onChange={(e) => {
                        const next = block.items.map((it, i) => {
                          const n = normalizeListItem(it);
                          return i === idx
                            ? {
                                ...n,
                                runs: [
                                  { text: e.target.value, bold: false, italic: false, code: false },
                                ],
                              }
                            : n;
                        });
                        onChange({ ...block, items: next });
                      }}
                      className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...block, items: block.items.filter((_, i) => i !== idx) })
                      }
                      aria-label={`Remove list item ${idx + 1}`}
                      className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {block.type === "table" && (
          <div className="space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block font-semibold text-slate-700">
                Table Caption
                <input
                  type="text"
                  value={block.caption || ""}
                  onChange={(e) => onChange({ ...block, caption: e.target.value || null })}
                  className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
                />
              </label>
              <label className="block font-semibold text-slate-700">
                Accessible Summary (optional)
                <input
                  type="text"
                  value={block.summary || ""}
                  onChange={(e) => onChange({ ...block, summary: e.target.value || null })}
                  className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                Header rows:
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={block.header_rows}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      header_rows: Math.max(0, Math.min(5, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-xs"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={block.has_row_headers}
                  onChange={(e) => onChange({ ...block, has_row_headers: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                />
                1st Column Row Headers (&lt;TH&gt;)
              </label>
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={Boolean(block.force_landscape)}
                  onChange={(e) => onChange({ ...block, force_landscape: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                />
                Force Landscape Page
              </label>
              <button
                type="button"
                onClick={() => {
                  const colCount = Math.max(1, block.rows[0]?.length ?? 2);
                  const newRow = Array.from({ length: colCount }, () => ({
                    text: "",
                    colspan: 1,
                    rowspan: 1,
                  }));
                  onChange({ ...block, rows: [...block.rows, newRow] });
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add Row
              </button>
            </div>

            {/* Full Editable Table Grid (ALL rows — ZERO .slice(0, 6) cap!) */}
            <div
              tabIndex={0}
              role="region"
              aria-label={`Editable table ${block.id}`}
              className="max-h-72 overflow-auto rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <table className="w-full border-collapse text-left text-xs">
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={rIdx < block.header_rows ? "bg-slate-100 font-bold" : "bg-white"}
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="border border-slate-200 p-1">
                          <input
                            type="text"
                            aria-label={`Table ${block.id} row ${rIdx + 1} col ${cIdx + 1}`}
                            value={cell.text}
                            onChange={(e) => {
                              const nextRows = block.rows.map((r, ri) =>
                                ri === rIdx
                                  ? r.map((c, ci) =>
                                      ci === cIdx ? { ...c, text: e.target.value } : c
                                    )
                                  : r
                              );
                              onChange({ ...block, rows: nextRows });
                            }}
                            className="w-full min-w-[70px] rounded bg-transparent px-1 py-0.5 text-xs text-slate-950 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-700"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Showing all {block.rows.length} rows × {block.rows[0]?.length ?? 0} columns.
            </p>
          </div>
        )}

        {block.type === "figure" && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {(() => {
              const p = figureAssetPath(block);
              const src = p
                ? `/api/documents/${encodeURIComponent(documentId)}/asset?path=${encodeURIComponent(p)}`
                : null;
              return src ? (
                <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={block.alt_text || `Figure ${block.id}`}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => onZoomImage(src, block.caption || block.alt_text || block.id)}
                    aria-label={`Zoom figure ${block.id}`}
                    className="absolute right-1 bottom-1 rounded bg-slate-900/75 p-1 text-white"
                  >
                    <ZoomIn className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ) : null;
            })()}
            <div className="min-w-0 flex-1 space-y-2">
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={block.is_decorative}
                  onChange={(e) => onChange({ ...block, is_decorative: e.target.checked })}
                  className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                />
                Mark Decorative Artifact (skipped by screen readers)
              </label>
              {!block.is_decorative && (
                <>
                  <textarea
                    rows={2}
                    aria-label={`Alt text for figure ${block.id}`}
                    value={block.alt_text}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        alt_text: e.target.value,
                        needs_human_alt_review: false,
                      })
                    }
                    placeholder="Concise, informative alt-text…"
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
                  />
                  <input
                    type="text"
                    aria-label={`Caption for figure ${block.id}`}
                    value={block.caption || ""}
                    onChange={(e) => onChange({ ...block, caption: e.target.value || null })}
                    placeholder="Caption (optional)"
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
                  />
                </>
              )}
            </div>
          </div>
        )}

        {block.type === "math" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block font-semibold text-slate-700">
              LaTeX Expression
              <input
                type="text"
                value={block.latex}
                onChange={(e) => onChange({ ...block, latex: e.target.value })}
                className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs text-slate-950"
              />
            </label>
            <label className="block font-semibold text-slate-700">
              Spoken Alt-Text (NVDA / JAWS)
              <input
                type="text"
                value={block.spoken_alt}
                onChange={(e) => onChange({ ...block, spoken_alt: e.target.value })}
                className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-950"
              />
            </label>
          </div>
        )}

        {block.type === "quote" && (
          <textarea
            rows={2}
            aria-label={`Quote text for ${block.id}`}
            value={runsToPlainText(block.runs)}
            onChange={(e) =>
              onChange({
                ...block,
                runs: [{ text: e.target.value, bold: false, italic: false, code: false }],
              })
            }
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs italic text-slate-900"
          />
        )}

        {block.type === "code" && (
          <div className="space-y-1.5">
            <input
              type="text"
              aria-label={`Code language for ${block.id}`}
              value={block.language || ""}
              onChange={(e) => onChange({ ...block, language: e.target.value || null })}
              placeholder="Language (e.g. python, json)"
              className="w-40 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
            />
            <textarea
              rows={4}
              aria-label={`Code content for ${block.id}`}
              value={block.code}
              onChange={(e) => onChange({ ...block, code: e.target.value })}
              className="w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-950"
            />
          </div>
        )}

        {block.type === "form_field" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block font-semibold text-slate-700">
              Field Label
              <input
                type="text"
                value={block.label}
                onChange={(e) => onChange({ ...block, label: e.target.value })}
                className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
            </label>
            <label className="block font-semibold text-slate-700">
              Input Type
              <select
                value={block.field_type}
                onChange={(e) =>
                  onChange({
                    ...block,
                    field_type: e.target.value as typeof block.field_type,
                  })
                }
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                {["text", "textarea", "checkbox", "radio", "select", "date", "signature", "email", "tel", "number"].map(
                  (ft) => (
                    <option key={ft} value={ft}>
                      {ft}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
