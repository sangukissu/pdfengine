"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Block, DocumentAST, TextRun } from "@/lib/a11y/ast-schema";
import { figureAssetPath, isRtlLang, normalizeListItem } from "./studio-helpers";

const SHEET_WIDTH_PX = 816; // 8.5in @ 96dpi (matches Typst Letter layout)
const SHEET_MIN_HEIGHT_PX = 1056; // 11in @ 96dpi
const BLANK_RE = /(_{3,})/g;

function TextWithBlanks({ text }: { text: string }) {
  const parts = text.split(BLANK_RE);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, idx) =>
        /^_{3,}$/.test(part) ? (
          <span
            key={idx}
            role="img"
            aria-label="blank"
            style={{
              display: "inline-block",
              minWidth: "4.5em",
              height: "0.85em",
              borderBottom: "1.5px solid #374151",
              verticalAlign: "baseline",
            }}
          />
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

function RunsView({ runs }: { runs: TextRun[] }) {
  return (
    <>
      {runs.map((r, i) => {
        if (r.math_latex != null) {
          const expr = r.math_latex.trim();
          const spoken = (r.math_spoken || "").trim();
          if (!expr && !spoken) return null;
          return <code key={i} role="math" aria-label={spoken || expr}>{expr || spoken}</code>;
        }
        let node: React.ReactNode = <TextWithBlanks text={r.text} />;
        if (r.code) {
          node = (
            <code
              style={{
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                fontSize: "0.9em",
                background: "#f1f5f9",
                padding: "0.08em 0.28em",
                borderRadius: "3px",
              }}
            >
              {node}
            </code>
          );
        }
        if (r.sup) node = <sup>{node}</sup>;
        if (r.sub) node = <sub>{node}</sub>;
        if (r.italic) node = <em>{node}</em>;
        const safeColor = r.color && /^#[0-9a-fA-F]{6}$/.test(r.color) && !r.href ? r.color : undefined;
        if (r.bold || safeColor) {
          node = <strong style={safeColor ? { color: safeColor } : undefined}>{node}</strong>;
        }
        if (r.href) {
          node = (
            <span
              style={{
                color: "#0f4c81",
                textDecoration: "underline",
                textUnderlineOffset: "2px",
              }}
            >
              {node}
            </span>
          );
        }
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

function BlockView({
  blk,
  documentId,
}: {
  blk: Block;
  documentId: string;
}) {
  switch (blk.type) {
    case "heading": {
      const sizes: Record<number, { fontSize: string; marginTop: string }> = {
        1: { fontSize: "22px", marginTop: "0" },
        2: { fontSize: "17px", marginTop: "20px" },
        3: { fontSize: "14.5px", marginTop: "16px" },
        4: { fontSize: "13.5px", marginTop: "14px" },
      };
      const st = sizes[blk.level] ?? { fontSize: "13px", marginTop: "12px" };
      return (
        <div
          style={{
            fontWeight: 700,
            color: "#0f172a",
            lineHeight: 1.25,
            marginBottom: "6px",
            ...st,
          }}
        >
          {blk.text}
        </div>
      );
    }
    case "paragraph":
      return (
        <p style={{ margin: "0 0 10px", lineHeight: 1.52 }}>
          <RunsView runs={blk.runs} />
        </p>
      );
    case "list": {
      const Tag = blk.ordered ? "ol" : "ul";
      const customParenTop = Boolean(blk.numbering && /^[(\[]/.test(blk.numbering));
      return (
        <Tag style={{ margin: "0 0 12px", paddingInlineStart: "22px", lineHeight: 1.5 }}>
          {blk.items.map((it, idx) => {
            const norm = normalizeListItem(it);
            const joined = norm.runs.map((r) => r.text || "").join("");
            const hasOwnLbl =
              norm.number == null && /^\s*[(\[]?(?:\d{1,3}|[A-Za-z]{1,6})[.)\]]\s+\S/.test(joined);
            const topCustomLbl =
              customParenTop && norm.indent === 0 && norm.number != null && blk.numbering
                ? blk.numbering.replace(/[1aAiI]/, String(norm.number))
                : null;
            const suppressMarker = hasOwnLbl || topCustomLbl !== null;
            return (
              <li
                key={idx}
                value={blk.ordered && norm.number != null ? norm.number : undefined}
                style={{
                  marginBottom: "4px",
                  marginInlineStart: `${norm.indent * 20}px`,
                  listStyleType: suppressMarker ? "none" : undefined,
                  paddingInlineStart: suppressMarker ? "18px" : undefined,
                  textIndent: suppressMarker ? "-18px" : undefined,
                }}
              >
                {topCustomLbl ? <strong style={{ marginInlineEnd: "5px" }}>{topCustomLbl}</strong> : null}
                <RunsView runs={norm.runs} />
              </li>
            );
          })}
        </Tag>
      );
    }
    case "table":
      return (
        <div tabIndex={0} role="region" aria-label={blk.caption || "Table preview"}
          style={{ margin: "12px 0 14px", overflowX: "auto" }}>
          {blk.caption && (
            <div style={{ fontWeight: 700, fontSize: "12.5px", color: "#0f172a", marginBottom: "5px" }}>
              {blk.caption}
            </div>
          )}
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "12px",
              lineHeight: 1.4,
            }}
          >
            <tbody>
              {blk.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => {
                    const isTh = cell.is_header || rIdx < blk.header_rows || (blk.has_row_headers && cIdx === 0);
                    const CellTag = isTh ? "th" : "td";
                    return (
                      <CellTag
                        key={cIdx}
                        colSpan={cell.colspan > 1 ? cell.colspan : undefined}
                        rowSpan={cell.rowspan > 1 ? cell.rowspan : undefined}
                        style={{
                          whiteSpace: "pre-line",
                          border: "1px solid #64748b",
                          padding: "5px 8px",
                          textAlign: "start",
                          verticalAlign: "top",
                          background: isTh ? "#f1f5f9" : "#ffffff",
                          fontWeight: isTh ? 700 : 400,
                          color: isTh ? "#0f172a" : "#111827",
                        }}
                      >
                        {cell.runs && cell.runs.length > 0 ? (
                          <RunsView runs={cell.runs} />
                        ) : (
                          <TextWithBlanks text={cell.text} />
                        )}
                      </CellTag>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "figure": {
      if (blk.is_decorative) return null;
      const asset = figureAssetPath(blk);
      const src = asset
        ? `/api/documents/${encodeURIComponent(documentId)}/asset?path=${encodeURIComponent(asset)}`
        : null;
      return (
        <figure style={{ margin: "14px 0", textAlign: "center" }}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt={blk.alt_text || "Figure"}
              style={{
                maxWidth: "100%",
                maxHeight: "340px",
                margin: "0 auto",
                display: "block",
                border: "1px solid #cbd5e1",
                borderRadius: "3px",
              }}
            />
          ) : (
            <div
              style={{
                border: "1px dashed #64748b",
                background: "#f8fafc",
                borderRadius: "4px",
                padding: "12px",
                fontSize: "12px",
                color: "#334155",
                textAlign: "start",
              }}
            >
              <strong>Figure:</strong> {blk.alt_text || "Description needed"}
            </div>
          )}
          {blk.caption && (
            <figcaption style={{ fontSize: "12px", color: "#334155", marginTop: "6px" }}>
              {blk.caption}
            </figcaption>
          )}
        </figure>
      );
    }
    case "math": {
      const expr = blk.latex.trim();
      const spoken = blk.spoken_alt.trim();
      return (
        <div
          role="math"
          aria-label={spoken || expr || "Formula"}
          style={{
            margin: "12px 0",
            padding: "8px 12px",
            background: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderRadius: "4px",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: "12.5px",
            color: expr || spoken ? "#0f172a" : "#64748b",
          }}
        >
          {expr || spoken || "Formula (enter LaTeX to preview)"}
        </div>
      );
    }
    case "quote":
      return (
        <blockquote
          style={{
            margin: "12px 0",
            paddingInlineStart: "14px",
            borderInlineStart: "3px solid #334155",
            color: "#1f2937",
            fontStyle: "italic",
          }}
        >
          <RunsView runs={blk.runs} />
        </blockquote>
      );
    case "code":
      return (
        <pre
          style={{
            margin: "12px 0",
            padding: "10px 12px",
            background: "#f8fafc",
            border: "1px solid #cbd5e1",
            borderRadius: "4px",
            fontSize: "12px",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          <code>{blk.code}</code>
        </pre>
      );
    case "form_field": {
      if (blk.source_field) return null;
      const cleanLabel = (blk.label || blk.field_name).replace(/:\s*$/, "");
      if (blk.field_type === "textarea") {
        return (
          <div style={{ margin: "8px 0" }}>
            {!blk.hide_label && (
              <div style={{ fontSize: "13px", marginBottom: "4px" }}>
                {cleanLabel}
                {blk.required ? " (required)" : ""}
              </div>
            )}
            <div
              style={{
                height: "38px",
                border: "1px solid #475569",
                borderRadius: "2px",
                background: "#f8fafc",
              }}
            />
          </div>
        );
      }
      if (blk.field_type === "checkbox" || blk.field_type === "radio") {
        const radius = blk.field_type === "radio" ? "50%" : "2px";
        const opts = blk.options.length > 0 ? blk.options : [cleanLabel];
        return (
          <div style={{ margin: "8px 0", fontSize: "13px" }}>
            {blk.options.length > 0 && !blk.hide_label && <div style={{ marginBottom: "4px" }}>{cleanLabel}</div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
              {opts.map((opt, idx) => (
                <span key={idx} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span
                    style={{
                      display: "inline-block",
                      width: "12px",
                      height: "12px",
                      border: "1px solid #475569",
                      background: "#f8fafc",
                      borderRadius: radius,
                    }}
                  />
                  {opt}
                </span>
              ))}
            </div>
          </div>
        );
      }
      if (blk.hide_label || cleanLabel.length > 28) {
        return (
          <div style={{ margin: "8px 0", fontSize: "13px" }}>
            {!blk.hide_label && (
              <div style={{ marginBottom: "4px" }}>
                {cleanLabel}
                {blk.required ? " (required)" : ""}
              </div>
            )}
            <div
              style={{
                height: "22px",
                border: "1px solid #475569",
                borderRadius: "2px",
                background: "#f8fafc",
              }}
            />
          </div>
        );
      }
      return (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "8px 0", fontSize: "13px" }}>
          <span style={{ minWidth: "152px" }}>
            {cleanLabel}
            {blk.required ? " (required)" : ""}
          </span>
          <span
            style={{
              flex: 1,
              border: "1px solid #475569",
              borderRadius: "2px",
              background: "#f8fafc",
              height: "21px",
            }}
          />
        </div>
      );
    }
  }
}

/**
 * Print-accurate scaled US Letter paper sheet preview for pre-build live editing.
 * Renders at true 816px Letter width (Typst typography & margins) and smoothly scales down
 * to fit desktop split-panes AND mobile viewports with zero giant wrapped headings or clunky scrollbars.
 */
export function PaperPreview({
  ast,
  documentId,
  pageNumber,
  totalPages,
}: {
  ast: DocumentAST;
  documentId: string;
  pageNumber: number;
  totalPages: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [sheetHeight, setSheetHeight] = useState(SHEET_MIN_HEIGHT_PX);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const measure = () => {
      const w = host.clientWidth;
      if (w > 0) setScale(Math.min(1, w / SHEET_WIDTH_PX));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  const blocks = ast.blocks.filter((b) => b.page === pageNumber);
  const firstPage = Math.min(...ast.blocks.map((b) => b.page || 1), 1);
  const hasBodyH1 = ast.blocks.some((b) => b.type === "heading" && b.level === 1);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const measureH = () => {
      setSheetHeight(Math.max(SHEET_MIN_HEIGHT_PX, sheet.scrollHeight));
    };
    measureH();
    const ro = new ResizeObserver(measureH);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [blocks.length, pageNumber, ast.title]);

  const isSerif = ast.style?.font_family === "serif";
  const fontFamily = isSerif
    ? '"Liberation Serif", Georgia, "Times New Roman", serif'
    : 'Inter, "Liberation Sans", system-ui, -apple-system, sans-serif';
  const dir = isRtlLang(ast.lang) ? "rtl" : "ltr";
  const effectiveScale = scale ?? 0.4;

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-2">
      <div
        ref={hostRef}
        className="w-full min-w-0 max-h-[calc(100dvh-16rem)] overflow-y-auto overflow-x-hidden rounded-[6px] bg-white shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.1)]"
      >
        <div
          style={{
            width: "100%",
            height: `${Math.ceil(sheetHeight * effectiveScale)}px`,
            position: "relative",
            overflow: "hidden",
            visibility: scale === null ? "hidden" : "visible",
          }}
        >
          <div
            ref={sheetRef}
            dir={dir}
            lang={ast.lang}
            style={{
              position: "absolute",
              top: 0,
              left: "50%",
              width: `${SHEET_WIDTH_PX}px`,
              minHeight: `${SHEET_MIN_HEIGHT_PX}px`,
              transform: `translateX(-50%) scale(${effectiveScale})`,
              transformOrigin: "top center",
              padding: "60px 68px 36px",
              boxSizing: "border-box",
              background: "#ffffff",
              color: "#111827",
              fontFamily,
              fontSize: "13.5px",
              lineHeight: 1.52,
              overflowWrap: "anywhere",
              wordBreak: "normal",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div style={{ flex: 1 }}>
              {pageNumber === firstPage && !hasBodyH1 && (
                <div
                  style={{
                    fontSize: "23px",
                    fontWeight: 700,
                    color: "#0f172a",
                    lineHeight: 1.2,
                    marginBottom: "18px",
                    letterSpacing: "-0.015em",
                  }}
                >
                  {ast.title}
                </div>
              )}

              {blocks.length === 0 ? (
                <p style={{ color: "#64748b", fontStyle: "italic" }}>No content blocks on page {pageNumber}.</p>
              ) : (
                blocks.map((blk) => <BlockView key={blk.id} blk={blk} documentId={documentId} />)
              )}
            </div>

            <div
              style={{
                marginTop: "24px",
                textAlign: "end",
                fontSize: "11px",
                color: "#475569",
              }}
            >
              Page {pageNumber} of {totalPages}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[12px] text-ink-6">Live layout draft · updates as you edit before building the final PDF</p>
    </div>
  );
}
