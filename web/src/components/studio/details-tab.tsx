"use client";

import { useState } from "react";
import type { DocumentAST, HeadingBlock } from "@/lib/a11y/ast-schema";
import { BCP47_LANGUAGES } from "./studio-helpers";
import { FIELD, FOCUS, HELP, LABEL, ON_PLATE_SM, SELECT } from "@/components/app/ui";

/** "English — United States (en-US)" → "English — United States"; "Arabic — RTL (ar)" → "Arabic". */
function languageName(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+—\s+RTL$/, "");
}

const CUSTOM = "__custom__";

export function DetailsTab({
  ast,
  headings,
  onChange,
  onJumpToHeading,
}: {
  ast: DocumentAST;
  headings: HeadingBlock[];
  onChange: (updater: (prev: DocumentAST) => DocumentAST) => void;
  onJumpToHeading: (id: string) => void;
}) {
  const known = BCP47_LANGUAGES.some((l) => l.code === ast.lang);
  const [otherOpen, setOtherOpen] = useState(!known);
  const [otherCode, setOtherCode] = useState(known ? "" : ast.lang);
  const otherValid = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(otherCode.trim()) && otherCode.trim().length <= 16;
  const minHeadingLevel = headings.length > 0 ? Math.min(...headings.map((h) => h.level)) : 2;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${LABEL} sm:col-span-2`}>
          Title
          <input
            type="text"
            value={ast.title}
            onChange={(e) => onChange((p) => ({ ...p, title: e.target.value }))}
            className={`${FIELD} mt-1.5`}
          />
          <span className={`${HELP} block font-normal`}>Screen readers say this when the file opens.</span>
        </label>

        <label className={LABEL}>
          Author <span className="font-normal text-ink-6">(optional)</span>
          <input
            type="text"
            value={ast.author || ""}
            onChange={(e) => onChange((p) => ({ ...p, author: e.target.value || null }))}
            className={`${FIELD} mt-1.5`}
          />
        </label>

        <div>
          <label className={LABEL} htmlFor="doc-language">
            Language
          </label>
          <select
            id="doc-language"
            value={otherOpen ? CUSTOM : ast.lang}
            onChange={(e) => {
              if (e.target.value === CUSTOM) {
                setOtherOpen(true);
                return;
              }
              setOtherOpen(false);
              onChange((p) => ({ ...p, lang: e.target.value }));
            }}
            className={`${SELECT} mt-1.5`}
          >
            {BCP47_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {languageName(l.label)}
              </option>
            ))}
            <option value={CUSTOM}>Another language…</option>
          </select>
          {otherOpen && (
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                aria-label="Language code"
                value={otherCode}
                onChange={(e) => setOtherCode(e.target.value)}
                placeholder="Language code, like es-419"
                className={`${FIELD} min-w-0 flex-1 font-mono md:text-[13.5px]!`}
              />
              <button
                type="button"
                disabled={!otherValid || otherCode.trim() === ast.lang}
                onClick={() => onChange((p) => ({ ...p, lang: otherCode.trim() }))}
                className={`${ON_PLATE_SM} h-10!`}
              >
                Use
              </button>
            </div>
          )}
          <span className={HELP + " block"}>So screen readers pronounce it right.</span>
        </div>

        <label className={LABEL}>
          Page shape
          <select
            value={ast.orientation || "portrait"}
            onChange={(e) => onChange((p) => ({ ...p, orientation: e.target.value as DocumentAST["orientation"] }))}
            className={`${SELECT} mt-1.5`}
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
            <option value="slides_16_9">Slides (16:9)</option>
          </select>
        </label>

        <label className={LABEL}>
          Kind of document
          <select
            value={ast.document_mode || "standard"}
            onChange={(e) => onChange((p) => ({ ...p, document_mode: e.target.value as DocumentAST["document_mode"] }))}
            className={`${SELECT} mt-1.5`}
          >
            <option value="standard">Document</option>
            <option value="wide_table">Wide tables</option>
            <option value="slides">Slides</option>
            <option value="web_form">Form</option>
          </select>
        </label>

        <label className="inline-flex items-center gap-2.5 text-[14px] text-ink-3 sm:col-span-2">
          <input
            type="checkbox"
            className="app-check"
            checked={Boolean(ast.has_toc)}
            onChange={(e) => onChange((p) => ({ ...p, has_toc: e.target.checked }))}
          />
          Add a table of contents
        </label>
      </div>

      <div>
        <h3 className="text-[15.5px] font-medium tracking-[-0.015em] text-ink">
          Outline <span className="font-normal text-ink-6">{headings.length > 0 ? "· click a heading to edit it" : ""}</span>
        </h3>
        {headings.length === 0 ? (
          <p className="mt-2 text-[14px] text-ink-6">No headings yet. Turn a paragraph into a heading on the Text tab.</p>
        ) : (
          <ul className="mt-2 flex flex-col">
            {headings.map((h) => (
              <li key={h.id} style={{ paddingLeft: `${Math.max(0, h.level - minHeadingLevel) * 16}px` }}>
                <button
                  type="button"
                  onClick={() => onJumpToHeading(h.id)}
                  className={`flex w-full items-baseline justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left text-[14px] text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink ${FOCUS}`}
                >
                  <span className="min-w-0 truncate">{h.text || "Untitled heading"}</span>
                  <span className="shrink-0 text-[12.5px] text-ink-6">p. {h.page}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
