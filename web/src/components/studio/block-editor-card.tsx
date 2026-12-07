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
import { FIELD_SM, GHOST_SM, HELP, ICON_BTN_SM, LABEL, SELECT_SM, TEXTAREA } from "@/components/app/ui";

function runsToPlainText(runs: TextRun[]): string {
  return runs.map((r) => r.text).join("");
}

export const FIELD_TYPE_LABELS: Record<string, string> = {
  text: "Short text",
  textarea: "Long text",
  checkbox: "Checkbox",
  radio: "Choose one",
  select: "Dropdown",
  date: "Date",
  signature: "Signature",
  email: "Email",
  tel: "Phone",
  number: "Number",
};

export function blockLabel(block: Block): string {
  switch (block.type) {
    case "heading":
      return `Heading ${block.level}`;
    case "paragraph":
      return "Paragraph";
    case "list":
      return block.ordered ? "Numbered list" : "List";
    case "table":
      return "Table";
    case "figure":
      return block.is_decorative ? "Decoration" : "Image";
    case "math":
      return "Formula";
    case "quote":
      return "Quote";
    case "code":
      return "Code";
    case "form_field":
      return "Form field";
    default:
      return "Block";
  }
}

const SMALL_TEXT_BTN = `${GHOST_SM} h-8! px-2.5! text-[13px]!`;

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
  const label = blockLabel(block);
  const lower = label.toLowerCase();

  return (
    <div
      id={`studio-block-${block.id}`}
      onFocusCapture={onFocus}
      onClick={onFocus}
      className={`plate-corners-sm scroll-mt-24 bg-surface p-3.5 transition-shadow duration-150 sm:p-4 ${
        isActive
          ? "shadow-[0_0_0_2px_rgb(var(--edge-rgb)/0.3)]"
          : "shadow-[var(--plate-ring)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-ink-6">
          <span className="font-medium text-ink-3">{label}</span> · Page {block.page}
        </p>
        <div className="-mr-1.5 flex items-center gap-0.5">
          {block.type === "heading" && (
            <button
              type="button"
              className={SMALL_TEXT_BTN}
              onClick={() =>
                onChange({
                  type: "paragraph",
                  id: block.id,
                  page: block.page,
                  runs: [{ text: block.text, bold: false, italic: false, code: false }],
                })
              }
            >
              Make paragraph
            </button>
          )}
          {block.type === "paragraph" && (
            <button
              type="button"
              className={SMALL_TEXT_BTN}
              onClick={() =>
                onChange({
                  type: "heading",
                  id: block.id,
                  page: block.page,
                  level: 2,
                  text: runsToPlainText(block.runs),
                })
              }
            >
              Make heading
            </button>
          )}
          <button type="button" disabled={isFirst} onClick={onMoveUp} aria-label={`Move ${lower} up`} className={ICON_BTN_SM}>
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
          <button type="button" disabled={isLast} onClick={onMoveDown} aria-label={`Move ${lower} down`} className={ICON_BTN_SM}>
            <ArrowDown className="size-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={onDelete} aria-label={`Remove ${lower}`} className={ICON_BTN_SM}>
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex flex-col gap-3">
        {block.type === "heading" && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`h-lvl-${block.id}`}>
              Heading level
            </label>
            <select
              id={`h-lvl-${block.id}`}
              value={block.level}
              onChange={(e) => onChange({ ...block, level: Number(e.target.value) || 2 })}
              className={`${SELECT_SM} w-auto!`}
            >
              {[1, 2, 3, 4, 5, 6].map((lvl) => (
                <option key={lvl} value={lvl}>
                  Level {lvl}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label="Heading text"
              value={block.text}
              onChange={(e) => onChange({ ...block, text: e.target.value })}
              className={`${FIELD_SM} min-w-0 flex-1 font-medium`}
            />
          </div>
        )}

        {block.type === "paragraph" && (
          <>
            <textarea
              rows={3}
              aria-label="Paragraph text"
              value={runsToPlainText(block.runs)}
              onChange={(e) => {
                const nextText = e.target.value;
                const linkRuns = block.runs.filter((r) => Boolean(r.href));
                if (linkRuns.length === 0) {
                  onChange({ ...block, runs: [{ text: nextText, bold: false, italic: false, code: false }] });
                  return;
                }
                // Re-attach each link to its text, so fixing a typo never drops a link.
                const rebuilt: TextRun[] = [];
                let remaining = nextText;
                for (const lr of linkRuns) {
                  const idx = lr.text ? remaining.indexOf(lr.text) : -1;
                  if (idx >= 0) {
                    if (idx > 0) rebuilt.push({ text: remaining.slice(0, idx), bold: false, italic: false, code: false });
                    rebuilt.push(lr);
                    remaining = remaining.slice(idx + lr.text.length);
                  } else {
                    rebuilt.push(lr);
                  }
                }
                if (remaining.length > 0) rebuilt.push({ text: remaining, bold: false, italic: false, code: false });
                onChange({ ...block, runs: rebuilt });
              }}
              className={TEXTAREA}
            />
            {block.runs.some((r) => Boolean(r.href)) && (
              <div className="plate-corners-xs bg-surface-2 p-3">
                <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3">
                  <Link2 className="size-3.5 text-ink-6" aria-hidden="true" />
                  Links in this paragraph
                </p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {block.runs.map((run, rIdx) =>
                    run.href ? (
                      <div key={rIdx} className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Link text"
                          value={run.text}
                          onChange={(e) =>
                            onChange({
                              ...block,
                              runs: block.runs.map((r, i) => (i === rIdx ? { ...r, text: e.target.value } : r)),
                            })
                          }
                          className={`${FIELD_SM} w-40!`}
                        />
                        <input
                          type="url"
                          aria-label="Link address"
                          value={run.href}
                          onChange={(e) =>
                            onChange({
                              ...block,
                              runs: block.runs.map((r, i) => (i === rIdx ? { ...r, href: e.target.value || null } : r)),
                            })
                          }
                          className={`${FIELD_SM} min-w-0 flex-1 font-mono md:text-[12.5px]!`}
                        />
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {block.type === "list" && (
          <>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
                <input
                  type="checkbox"
                  className="app-check"
                  checked={block.ordered}
                  onChange={(e) => onChange({ ...block, ordered: e.target.checked })}
                />
                Numbered
              </label>
              <button
                type="button"
                className={SMALL_TEXT_BTN}
                onClick={() =>
                  onChange({
                    ...block,
                    items: [...block.items, { indent: 0, runs: [{ text: "", bold: false, italic: false, code: false }] }],
                  })
                }
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add item
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {block.items.map((rawItem, idx) => {
                const item = normalizeListItem(rawItem);
                return (
                  <div key={idx} className="flex items-center gap-0.5" style={{ paddingLeft: `${item.indent * 16}px` }}>
                    <button
                      type="button"
                      disabled={item.indent <= 0}
                      aria-label={`Indent item ${idx + 1} less`}
                      className={ICON_BTN_SM}
                      onClick={() =>
                        onChange({
                          ...block,
                          items: block.items.map((it, i) => {
                            const n = normalizeListItem(it);
                            return i === idx ? { ...n, indent: Math.max(0, n.indent - 1) } : n;
                          }),
                        })
                      }
                    >
                      <IndentDecrease className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={item.indent >= 4}
                      aria-label={`Indent item ${idx + 1} more`}
                      className={ICON_BTN_SM}
                      onClick={() =>
                        onChange({
                          ...block,
                          items: block.items.map((it, i) => {
                            const n = normalizeListItem(it);
                            return i === idx ? { ...n, indent: Math.min(4, n.indent + 1) } : n;
                          }),
                        })
                      }
                    >
                      <IndentIncrease className="size-4" aria-hidden="true" />
                    </button>
                    <input
                      type="text"
                      aria-label={`Item ${idx + 1}`}
                      value={runsToPlainText(item.runs)}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          items: block.items.map((it, i) => {
                            const n = normalizeListItem(it);
                            return i === idx
                              ? { ...n, runs: [{ text: e.target.value, bold: false, italic: false, code: false }] }
                              : n;
                          }),
                        })
                      }
                      className={`${FIELD_SM} ml-1 min-w-0 flex-1`}
                    />
                    <button
                      type="button"
                      aria-label={`Remove item ${idx + 1}`}
                      className={ICON_BTN_SM}
                      onClick={() => onChange({ ...block, items: block.items.filter((_, i) => i !== idx) })}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {block.type === "table" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={LABEL}>
                Title
                <input
                  type="text"
                  value={block.caption || ""}
                  onChange={(e) => onChange({ ...block, caption: e.target.value || null })}
                  className={`${FIELD_SM} mt-1.5`}
                />
              </label>
              <label className={LABEL}>
                Summary <span className="font-normal text-ink-6">(optional, read before the table)</span>
                <input
                  type="text"
                  value={block.summary || ""}
                  onChange={(e) => onChange({ ...block, summary: e.target.value || null })}
                  className={`${FIELD_SM} mt-1.5`}
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-ink-3">
              <label className="inline-flex items-center gap-2">
                Heading rows
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={block.header_rows}
                  onChange={(e) =>
                    onChange({ ...block, header_rows: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })
                  }
                  className={`${FIELD_SM} w-16! px-3! text-center`}
                />
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  className="app-check"
                  checked={block.has_row_headers}
                  onChange={(e) => onChange({ ...block, has_row_headers: e.target.checked })}
                />
                First column is row headings
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  className="app-check"
                  checked={Boolean(block.force_landscape)}
                  onChange={(e) => onChange({ ...block, force_landscape: e.target.checked })}
                />
                Put on a landscape page
              </label>
              <button
                type="button"
                className={SMALL_TEXT_BTN}
                onClick={() => {
                  const colCount = Math.max(1, block.rows[0]?.length ?? 2);
                  const newRow = Array.from({ length: colCount }, () => ({ text: "", colspan: 1, rowspan: 1 }));
                  onChange({ ...block, rows: [...block.rows, newRow] });
                }}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add row
              </button>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-label={block.caption ? `Cells of ${block.caption}` : "Table cells"}
              className="plate-corners-xs max-h-72 overflow-auto bg-surface-2 p-1 outline-none focus-visible:ring-[3px] focus-visible:ring-primary/35"
            >
              <table className="w-full border-separate border-spacing-0.5 text-left text-[13px]">
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-0">
                          <input
                            type="text"
                            aria-label={`Row ${rIdx + 1}, column ${cIdx + 1}`}
                            value={cell.text || (cell.runs ? runsToPlainText(cell.runs) : "")}
                            onChange={(e) =>
                              onChange({
                                ...block,
                                rows: block.rows.map((r, ri) =>
                                  ri === rIdx
                                    ? r.map((c, ci) =>
                                        ci === cIdx ? { ...c, text: e.target.value, runs: null } : c
                                      )
                                    : r
                                ),
                              })
                            }
                            className={`h-8 w-full min-w-[84px] rounded-[8px] px-2 text-[13px] text-ink outline-none transition-[background-color,box-shadow] focus:shadow-[0_0_0_2px_var(--primary)] ${
                              rIdx < block.header_rows ? "bg-surface-4 font-medium" : "bg-surface"
                            }`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={HELP}>
              {block.rows.length} rows × {block.rows[0]?.length ?? 0} columns
            </p>
          </>
        )}

        {block.type === "figure" && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {(() => {
              const p = figureAssetPath(block);
              const src = p
                ? `/api/documents/${encodeURIComponent(documentId)}/asset?path=${encodeURIComponent(p)}`
                : null;
              return src ? (
                <div className="plate-corners-xs relative h-28 w-32 shrink-0 overflow-hidden bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" loading="lazy" className="h-full w-full object-contain" />
                  <button
                    type="button"
                    onClick={() => onZoomImage(src, block.caption || block.alt_text || "Image")}
                    aria-label="Enlarge image"
                    className="absolute bottom-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80"
                  >
                    <ZoomIn className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null;
            })()}
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
                <input
                  type="checkbox"
                  className="app-check"
                  checked={block.is_decorative}
                  onChange={(e) => onChange({ ...block, is_decorative: e.target.checked })}
                />
                Decoration only (screen readers skip it)
              </label>
              {!block.is_decorative && (
                <>
                  <label className={LABEL}>
                    Description for screen readers
                    <textarea
                      rows={2}
                      value={block.alt_text}
                      onChange={(e) => onChange({ ...block, alt_text: e.target.value, needs_human_alt_review: false })}
                      placeholder="What does this image show? A sentence or two."
                      className={`${TEXTAREA} mt-1.5`}
                    />
                  </label>
                  <input
                    type="text"
                    aria-label="Caption"
                    value={block.caption || ""}
                    onChange={(e) => onChange({ ...block, caption: e.target.value || null })}
                    placeholder="Caption (optional)"
                    className={FIELD_SM}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {block.type === "math" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Formula (LaTeX)
              <input
                type="text"
                value={block.latex}
                onChange={(e) => onChange({ ...block, latex: e.target.value })}
                className={`${FIELD_SM} mt-1.5 font-mono md:text-[12.5px]!`}
              />
            </label>
            <label className={LABEL}>
              How a screen reader says it
              <input
                type="text"
                value={block.spoken_alt}
                onChange={(e) => onChange({ ...block, spoken_alt: e.target.value })}
                className={`${FIELD_SM} mt-1.5`}
              />
            </label>
          </div>
        )}

        {block.type === "quote" && (
          <textarea
            rows={2}
            aria-label="Quote text"
            value={runsToPlainText(block.runs)}
            onChange={(e) =>
              onChange({ ...block, runs: [{ text: e.target.value, bold: false, italic: false, code: false }] })
            }
            className={`${TEXTAREA} italic`}
          />
        )}

        {block.type === "code" && (
          <>
            <input
              type="text"
              aria-label="Code language"
              value={block.language || ""}
              onChange={(e) => onChange({ ...block, language: e.target.value || null })}
              placeholder="Language (optional)"
              className={`${FIELD_SM} w-48! font-mono md:text-[12.5px]!`}
            />
            <textarea
              rows={4}
              aria-label="Code"
              value={block.code}
              onChange={(e) => onChange({ ...block, code: e.target.value })}
              className={`${TEXTAREA} font-mono md:text-[12.5px]!`}
            />
          </>
        )}

        {block.type === "form_field" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Label
              <input
                type="text"
                value={block.label}
                onChange={(e) => onChange({ ...block, label: e.target.value })}
                className={`${FIELD_SM} mt-1.5`}
              />
            </label>
            <label className={LABEL}>
              Answer type
              <select
                value={block.field_type}
                onChange={(e) => onChange({ ...block, field_type: e.target.value as typeof block.field_type })}
                className={`${SELECT_SM} mt-1.5`}
              >
                {Object.entries(FIELD_TYPE_LABELS).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
