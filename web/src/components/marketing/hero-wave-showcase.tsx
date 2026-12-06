"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Full-bleed responsive hero showcase:
 * - Renders ONE unified horizontal 2-column side-by-side stage (920×422 canonical design frame)
 *   showing the real 200-DPI rasterized Long Beach FY27 Budget PDF (/hero-original-pdf.webp)
 *   on the left and its exact 1-for-1 Accessible PDF + HTML rebuild (H1 / P / Table / Note / H2)
 *   on the right.
 * - Below 920px (tablets & phones), scales proportionally via CSS transform so the horizontal
 *   side-by-side composition stays 100% intact, balanced, and flush into the waves with zero
 *   vertical stacking, zero truncated table cells, and zero empty voids beneath the PDF sheet.
 * - Foreground sculpted waves stay full-aspect (h-auto w-full on mobile — zero clipped crests)
 *   and full-bleed edge-to-edge (0% to 100vw on 1920px+ screens).
 */

const DESIGN_W = 920;
const DESIGN_H_DESKTOP = 422;
const DESIGN_H_MOBILE = 492;

const TOTAL_BUDGET_ROWS = [
  { fund: "General Fund - Recurring", fy26: "$760.0", fy27: "$737.2", share: "18%", chg: "-3%" },
  { fund: "General Fund - One-Time*", fy26: "$12.9", fy27: "$1.4", share: "0.0%", chg: "-89%" },
  { fund: "Enterprise Funds", fy26: "$1,454.6", fy27: "$1,709.4", share: "42%", chg: "18%" },
  { fund: "All Others", fy26: "$1,502.8", fy27: "$1,596.0", share: "39%", chg: "6%" },
] as const;

export function HeroWaveShowcase() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(Math.min(1, w / DESIGN_W));
        setIsMobile(window.innerWidth < 640);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const designH = isMobile ? DESIGN_H_MOBILE : DESIGN_H_DESKTOP;
  const scaledH = Math.round(designH * scale);

  return (
    <div
      role="img"
      aria-label="Side-by-side comparison showing an untagged municipal budget PDF with nested layout boxes rebuilt into a clean accessible PDF and HTML page with an H1 heading, semantic paragraph, structured data table, linked footnote, and H2 section heading"
      className="relative z-[1] mt-4 w-full overflow-hidden select-none sm:mt-5 lg:mt-6"
    >
      {/* LAYER 1 (z-10): Proportionally scaled horizontal side-by-side card */}
      <div
        aria-hidden="true"
        data-nosnippet=""
        className="relative z-10 mx-auto w-full max-w-[968px] px-3.5 pb-[58px] sm:px-6 sm:pb-6 lg:pb-7"
      >
        <div
          ref={frameRef}
          className="relative mx-auto w-full max-w-[920px]"
          style={{ height: scaledH }}
        >
          <div
            className="grid origin-top-left grid-cols-2 overflow-hidden rounded-[22px] border border-edge/[0.1] bg-surface"
            style={{
              width: DESIGN_W,
              height: designH,
              transform: `scale(${scale})`,
              boxShadow:
                "0 26px 64px -30px rgb(var(--edge-rgb) / 0.16), 0 4px 18px -6px rgb(var(--edge-rgb) / 0.06)",
              maskImage:
                "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.55) 93%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(180deg, #000 0%, #000 82%, rgba(0,0,0,0.55) 93%, transparent 100%)",
            }}
          >
            {/* LEFT PANE: Real 200-DPI rasterized PDF page (/hero-original-pdf.webp) */}
            <div className="relative flex flex-col overflow-hidden border-r border-edge/[0.08] bg-surface-2/45 px-6 pt-5">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <p className="text-[13px] font-medium tracking-[-0.01em] text-ink-5">
                  Original PDF
                </p>
                <span className="rounded bg-bad/10 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-bad">
                  Untagged
                </span>
              </div>

              <div className="mt-3 flex-1 overflow-hidden">
                <div
                  className="w-full overflow-hidden rounded-t-[4px] border border-b-0 border-edge/[0.14] bg-[#f7f6f3] dark:border-white/[0.12]"
                  style={{
                    boxShadow: "0 8px 22px -10px rgba(0, 0, 0, 0.24)",
                  }}
                >
                  <img
                    src="/hero-original-pdf.webp"
                    alt=""
                    width={1100}
                    height={1030}
                    fetchPriority="high"
                    loading="eager"
                    decoding="async"
                    className="block h-auto w-full dark:brightness-[0.9] dark:contrast-[1.03]"
                  />
                </div>
              </div>
            </div>

            {/* RIGHT PANE: Exact 1-for-1 semantic Accessible PDF + HTML rebuild */}
            <div className="relative flex flex-col overflow-hidden bg-surface px-6 pt-5">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <p className="text-[13px] font-medium tracking-[-0.01em] text-ink-4">
                  Accessible PDF + HTML
                </p>
                <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-primary-text">
                  PDF/UA-1
                </span>
              </div>

              <div className="mt-3 flex-1 space-y-2.5 overflow-hidden">
                {/* H1: semantic heading replacing underlined ALL-CAPS fake heading */}
                <div className="grid grid-cols-[40px_1fr] items-baseline gap-2">
                  <span className="font-mono text-[10.5px] font-semibold text-primary-text">
                    H1
                  </span>
                  <div>
                    <div className="font-mono text-[8px] font-semibold uppercase tracking-[0.06em] text-ink-6">
                      Executive Summary
                    </div>
                    <div className="text-[16px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
                      Overall Budget Financial Summary
                    </div>
                  </div>
                </div>

                {/* P: readable structured paragraph matching the exact left-page intro */}
                <div className="grid grid-cols-[40px_1fr] items-start gap-2">
                  <span className="pt-0.5 font-mono text-[10.5px] font-semibold text-primary-text">
                    P
                  </span>
                  <p className="text-[9.5px] leading-[1.44] text-ink-4">
                    The Fiscal Year 2027 (October 1, 2026 through September 30, 2027) all funds budget for the City of Long Beach totals $4.0 billion, including $299.6 million for all funds Capital Improvement Plan.
                  </p>
                </div>

                {/* Table: exact 1-for-1 Table 1 figures with proper column headers & alignment */}
                <div className="grid grid-cols-[40px_1fr] items-start gap-2">
                  <span className="pt-1 font-mono text-[10.5px] font-semibold text-primary-text">
                    Table
                  </span>
                  <div>
                    <div className="mb-1 text-[10px] font-semibold text-ink-2">
                      Table 1. Total Budget ($ in millions)
                    </div>
                    <div className="overflow-hidden rounded-[6px] border border-edge/[0.12] bg-surface text-[9px]">
                      <div className="grid grid-cols-[1.95fr_0.82fr_0.82fr_0.64fr_0.58fr] border-b border-edge/[0.1] bg-surface-2 font-semibold text-ink">
                        <div className="border-r border-edge/[0.08] px-2 py-1">Fund Group</div>
                        <div className="border-r border-edge/[0.08] px-1.5 py-1 text-right">
                          FY 26 Adopted
                        </div>
                        <div className="border-r border-edge/[0.08] px-1.5 py-1 text-right">
                          FY 27 Proposed
                        </div>
                        <div className="border-r border-edge/[0.08] px-1.5 py-1 text-right">
                          % Total
                        </div>
                        <div className="px-1.5 py-1 text-right">% Chg</div>
                      </div>

                      {TOTAL_BUDGET_ROWS.map((row, idx) => (
                        <div
                          key={row.fund}
                          className="grid grid-cols-[1.95fr_0.82fr_0.82fr_0.64fr_0.58fr] tabular-nums text-ink-2"
                          style={{
                            borderTop: idx > 0 ? "1px solid rgb(var(--edge-rgb) / 0.08)" : undefined,
                          }}
                        >
                          <div className="truncate border-r border-edge/[0.07] px-2 py-1 font-medium text-ink">
                            {row.fund}
                          </div>
                          <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                            {row.fy26}
                          </div>
                          <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                            {row.fy27}
                          </div>
                          <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                            {row.share}
                          </div>
                          <div className="px-1.5 py-1 text-right">{row.chg}</div>
                        </div>
                      ))}

                      {/* Total summary row */}
                      <div className="grid grid-cols-[1.95fr_0.82fr_0.82fr_0.64fr_0.58fr] border-t border-edge/[0.14] bg-surface-2/70 font-semibold tabular-nums text-ink">
                        <div className="border-r border-edge/[0.07] px-2 py-1">Total</div>
                        <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                          $3,730.3
                        </div>
                        <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                          $4,044.0
                        </div>
                        <div className="border-r border-edge/[0.07] px-1.5 py-1 text-right">
                          100%
                        </div>
                        <div className="px-1.5 py-1 text-right text-primary-text">8%</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Note: exact linked Measure A footnote from the cropped page */}
                <div className="grid grid-cols-[40px_1fr] items-start gap-2">
                  <span className="pt-0.5 font-mono text-[10px] font-semibold text-primary-text">
                    Note
                  </span>
                  <p className="text-[8.6px] leading-[1.4] text-ink-5">
                    *Does not include Measure A One-Times. Measure A One-Times are captured as part of the General Fund-Recurring line item.
                  </p>
                </div>

                {/* H2: General Fund Group section matching the lower portion flowing behind waves */}
                <div className="grid grid-cols-[40px_1fr] items-baseline gap-2 pt-0.5">
                  <span className="font-mono text-[10px] font-semibold text-primary-text">
                    H2
                  </span>
                  <div>
                    <div className="text-[12px] font-semibold text-ink">General Fund Group</div>
                    <p className="mt-0.5 text-[9.2px] leading-[1.4] text-ink-4">
                      The General Fund Group accounts for approximately 18 percent of the FY 27 total budget, down from 21 percent in FY 26.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LAYER 2 (z-20): Full-aspect uncropped Sculpted Paper Waves with silky long-curve alpha dissolve */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 w-full overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(180deg, #000 0%, #000 72%, rgba(0,0,0,0.82) 82%, rgba(0,0,0,0.45) 90%, rgba(0,0,0,0.12) 96%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(180deg, #000 0%, #000 72%, rgba(0,0,0,0.82) 82%, rgba(0,0,0,0.45) 90%, rgba(0,0,0,0.12) 96%, transparent 100%)",
        }}
      >
        <img
          src="/images/hero-waves-light.webp"
          alt=""
          width={1376}
          height={476}
          fetchPriority="high"
          loading="eager"
          decoding="async"
          className="block h-auto w-full dark:hidden sm:h-[164px] sm:object-fill lg:h-[192px] xl:h-[216px]"
        />
        <img
          src="/images/hero-waves-dark.webp"
          alt=""
          width={1376}
          height={476}
          loading="eager"
          decoding="async"
          className="hidden h-auto w-full dark:block sm:h-[164px] sm:object-fill lg:h-[192px] xl:h-[216px]"
        />
      </div>
    </div>
  );
}
