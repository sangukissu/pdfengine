"use client";

import { useState } from "react";
import { SITE_NAME } from "@/data/site";
import { FOCUS, SITE_COLUMN } from "@/components/app/ui";
import { SectionHead } from "./reveal";

type Mode = "cost" | "time";

interface ScaleEntry {
  name: string;
  note: string;
  figure: string;
  ratio: number; // 0..1 relative bar width
  ours?: boolean;
}

const DATA: Record<Mode, { caption: string; rows: ScaleEntry[] }> = {
  cost: {
    caption: "Typical cost to fix a 20-page syllabus or board packet",
    rows: [
      {
        name: "Manual remediation vendor",
        note: "$5 to $25 per page, quoted per job",
        figure: "$100 – $500",
        ratio: 1,
      },
      {
        name: "Adobe Acrobat Pro by hand",
        note: "$240/yr license plus 1 to 6 hours of staff time",
        figure: "~$120 in staff time",
        ratio: 0.42,
      },
      {
        name: SITE_NAME,
        note: "1st doc free (<=5p), or $0.18 to $0.40/p with non-expiring packs",
        figure: "$4 – $8",
        ratio: 0.02,
        ours: true,
      },
    ],
  },
  time: {
    caption: "Typical wait from uploading a 20-page PDF to ready files",
    rows: [
      {
        name: "Manual remediation vendor",
        note: "Email quotes, handoffs and revisions",
        figure: "3 – 10 business days",
        ratio: 1,
      },
      {
        name: "Adobe Acrobat Pro by hand",
        note: "Dragging tags manually across every page",
        figure: "1 – 6 hours",
        ratio: 0.16,
      },
      {
        name: SITE_NAME,
        note: "Automatic rebuild plus a quick visual review",
        figure: "About 1 minute",
        ratio: 0.012,
        ours: true,
      },
    ],
  },
};

export function CostScale() {
  const [mode, setMode] = useState<Mode>("cost");
  const current = DATA[mode];

  return (
    <section id="compare" aria-labelledby="compare-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="compare"
        title={["Drawn to scale.", "What one 20-page PDF actually costs."]}
        lead="Most teams choose between $5-a-page vendors, enterprise sales contracts, or hours inside Acrobat. Here is how they compare side by side."
      />

      <div className="mt-12 rounded-2xl border border-edge/[0.07] bg-surface-2 p-6 sm:mt-14 sm:rounded-3xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] text-ink-5">{current.caption}</p>
          <div
            role="tablist"
            aria-label="Compare by"
            className="inline-flex items-center gap-0.5 rounded-full border border-edge/[0.07] bg-surface-3 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "cost"}
              onClick={() => setMode("cost")}
              className={`touch-target relative rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                mode === "cost"
                  ? "border border-edge/[0.08] bg-surface text-ink"
                  : "border border-transparent text-ink-5 hover:text-ink"
              }`}
            >
              Cost (20 pages)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "time"}
              onClick={() => setMode("time")}
              className={`touch-target relative rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                mode === "time"
                  ? "border border-edge/[0.08] bg-surface text-ink"
                  : "border border-transparent text-ink-5 hover:text-ink"
              }`}
            >
              Turnaround
            </button>
          </div>
        </div>

        <ul className="mt-7 flex flex-col gap-6">
          {current.rows.map((row) => (
            <li key={row.name} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <span className={`text-[16px] font-medium tracking-[-0.015em] ${row.ours ? "text-primary-text" : "text-ink"}`}>
                    {row.name}
                  </span>
                  <span className="ml-2.5 text-[13.5px] text-ink-6">{row.note}</span>
                </div>
                <span
                  className={`shrink-0 text-[15px] font-medium tabular-nums ${row.ours ? "text-primary-text" : "text-ink"}`}
                >
                  {row.figure}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-clip rounded-full bg-surface">
                <div
                  className={`h-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                    row.ours ? "min-w-[6px] bg-primary" : "bg-ink"
                  }`}
                  style={{
                    width: row.ours ? `max(8px, ${row.ratio * 100}%)` : "100%",
                    transform: row.ours ? "scaleX(1)" : `scaleX(${row.ratio})`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-7 border-t border-edge/[0.06] pt-5 text-[13.5px] leading-[1.55] text-ink-6">
          CivicPlus DocAccess starts at $3,000/yr + $500 setup and enterprise suites like Equidox and CommonLook run
          $2,000–$15,000+/yr. {SITE_NAME} gives you 1 free document (up to 5 pages), non-expiring packs from $24 to
          $899 (under $1,000 P-card caps), or $49/mo for agencies.
        </p>
      </div>
    </section>
  );
}
