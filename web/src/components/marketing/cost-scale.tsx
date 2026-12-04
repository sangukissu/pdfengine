"use client";

import { useState } from "react";
import { SITE_NAME } from "@/data/site";
import { PLATE, RAISED, SEGMENT, SEGMENT_OFF, SEGMENT_ON, SEGMENTS, SITE_COLUMN } from "@/components/app/ui";
import { Reveal, SectionHead } from "./reveal";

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
        note: "$0.17 to $0.38 per page, starting with a $19 pack",
        figure: "$3.40 – $7.60",
        ratio: 0.03,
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

      <Reveal delay={80} className="mt-10 sm:mt-12">
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} p-5 sm:p-8`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-[14px] text-ink-5">{current.caption}</p>
              <div role="tablist" aria-label="Compare by" className={SEGMENTS}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "cost"}
                  onClick={() => setMode("cost")}
                  className={`${SEGMENT} ${mode === "cost" ? SEGMENT_ON : SEGMENT_OFF}`}
                >
                  Cost (20 pages)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "time"}
                  onClick={() => setMode("time")}
                  className={`${SEGMENT} ${mode === "time" ? SEGMENT_ON : SEGMENT_OFF}`}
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

                  <div className="h-3 w-full overflow-clip rounded-full bg-surface-2">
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

            <p className="mt-7 border-t border-edge/[0.07] pt-5 text-[13.5px] leading-[1.55] text-ink-6">
              Enterprise suites like Equidox, CommonLook and DocAccess typically start at $2,000 to $15,000 a year and
              require sales demos and annual procurement. {SITE_NAME} starts at $19 with no contract.
            </p>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
