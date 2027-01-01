"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/icons";
import {
  FOCUS,
  MoreLink,
  PLATE,
  RAISED,
  SEGMENT,
  SEGMENT_OFF,
  SEGMENT_ON,
  SEGMENTS,
  SITE_COLUMN,
} from "@/components/app/ui";
import { DitherPattern } from "./dither-pattern";
import { SectionHead } from "./reveal";

const SAMPLES = [
  {
    id: "scan",
    label: "Scanned PDF",
    kind: "Picture-only scan",
    origSrc: "/examples/nasa-scan/original.png",
    cleanSrc: "/examples/nasa-scan/accessible.png",
    origHeight: 851,
    cleanHeight: 829,
    sheetAspect: "aspect-[640/602]",
    beforeLabel: "Original scan",
    beforeShort: "Untagged",
    beforeBadge: "Picture-only · Untagged",
    afterLabel: "Accessible PDF",
    afterShort: "PDF/UA-1",
    afterBadge: "PDF/UA-1 · Searchable",
    heading: "Flat scans become real, searchable text.",
    detail:
      "Photocopied chapters, archived reports, and picture-only PDFs are rebuilt with selectable text, clean headings, natural reading order, and high contrast for screen readers.",
    points: [
      "Selectable, searchable text across scanned pages",
      "Clean headings and logical top-to-bottom reading order",
      "Passes PDF/UA-1 with a matching WCAG 2.1 AA web page",
    ],
  },
  {
    id: "form",
    label: "Fillable form PDF",
    kind: "Untagged form PDF",
    origSrc: "/examples/subpoena-form/original.png",
    cleanSrc: "/examples/subpoena-form/accessible.png",
    origHeight: 829,
    cleanHeight: 829,
    sheetAspect: "aspect-[640/562]",
    beforeLabel: "Original form PDF",
    beforeShort: "Untagged",
    beforeBadge: "Untagged · Unlabelled fields",
    afterLabel: "Accessible PDF",
    afterShort: "PDF/UA-1",
    afterBadge: "PDF/UA-1 · Fillable",
    heading: "Forms and outlines stay clear aloud.",
    detail:
      "Reflowable forms come out with high-contrast, keyboard-tabbable PDF/UA-1 fields, clean nested legal outlines, and a standalone accessible HTML5 web form.",
    points: [
      "Keyboard-tabbable PDF/UA-1 fields with spoken labels and tooltips",
      "Every word, date, and number matched against your original",
      "Includes a standalone, script-free WCAG 2.1 AA web form",
    ],
  },
] as const;

/**
 * Real before-and-after PDF showcase built in the site's native Plates system:
 * - Outer squircle PLATE tray with an integrated top rail (SEGMENTS tab switcher).
 * - Two inlaid RAISED bays holding physical document sheets rising cleanly from a dotted studio desk
 *   (aspect 640/492 aligns natural whitespace bands across both real samples with zero mid-line clips).
 * - Single bottom RAISED takeaway card + quiet MoreLink below the plate (matching PricingGrid).
 */
export function LiveShowcase() {
  const [active, setActive] = useState(0);
  const [mobileSide, setMobileSide] = useState<"before" | "after">("after");
  const sample = SAMPLES[active];

  // Preload alternate tab sheets so switching tabs never flashes the previous document over remote networks.
  useEffect(() => {
    for (const entry of SAMPLES) {
      const a = new window.Image();
      a.src = entry.origSrc;
      const b = new window.Image();
      b.src = entry.cleanSrc;
    }
  }, []);

  return (
    <section id="showcase" aria-labelledby="showcase-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="showcase"
        title={["See a real PDF,", "before and after."]}
        lead="Compare an actual scanned document or untagged form side by side with the accessible PDF and clean web page your readers receive."
      />

      <div data-ui="1" className={`${PLATE} mt-9 p-1.5 sm:mt-11 sm:p-2`}>
        {/* Integrated top rail inside the plate */}
        <div className="flex items-center justify-center gap-4 px-2 pb-2.5 pt-1.5 sm:justify-between sm:px-3 sm:pb-3 sm:pt-2">
          <div role="tablist" aria-label="Real PDF examples" className={SEGMENTS}>
            {SAMPLES.map((entry, idx) => {
              const on = active === idx;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(idx)}
                  className={`${SEGMENT} ${on ? SEGMENT_ON : SEGMENT_OFF}`}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>

          <span className="hidden text-[13px] text-ink-6 sm:inline">
            Unedited output · {sample.kind}
          </span>
        </div>

        {/* Two inlaid RAISED document bays (side-by-side on md+, clean single-bar toggle on phones) */}
        <div className="grid gap-1.5 sm:gap-2 md:grid-cols-2">
          {/* LEFT BAY: Original PDF */}
          <figure
            className={`${RAISED} flex-col overflow-hidden ${mobileSide === "before" ? "flex" : "hidden md:flex"}`}
          >
            <figcaption className="flex items-center justify-between gap-2 border-b border-edge/[0.06] px-3.5 py-2.5 sm:px-4 sm:py-3">
              {/* Mobile inline Original / Accessible toggle */}
              <div
                role="tablist"
                aria-label="Compare original or accessible view"
                className="inline-flex items-center gap-0.5 rounded-full bg-surface-3 p-[2px] md:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === "before"}
                  onClick={() => setMobileSide("before")}
                  className={`touch-target relative rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                    mobileSide === "before" ? SEGMENT_ON : SEGMENT_OFF
                  }`}
                >
                  Original
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === "after"}
                  onClick={() => setMobileSide("after")}
                  className={`touch-target relative rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                    mobileSide === "after" ? SEGMENT_ON : SEGMENT_OFF
                  }`}
                >
                  Accessible
                </button>
              </div>

              {/* Desktop label */}
              <span className="hidden items-center gap-2 text-[13.5px] font-medium text-ink-3 md:inline-flex">
                <span aria-hidden="true" className="size-2 rounded-full bg-bad" />
                {sample.beforeLabel}
              </span>

              <span className="whitespace-nowrap font-mono text-[11px] text-ink-6 sm:text-[11.5px]">
                <span className="min-[390px]:hidden">{sample.beforeShort}</span>
                <span className="hidden min-[390px]:inline">{sample.beforeBadge}</span>
              </span>
            </figcaption>

            <div className="plate-dots relative flex-1 overflow-hidden bg-surface-2/65 px-3.5 pt-3.5 sm:px-5 sm:pt-5">
              <div className={`relative ${sample.sheetAspect} w-full overflow-hidden rounded-t-[10px] border-x border-t border-edge/[0.11] bg-[#f8f7f4] shadow-[0_12px_28px_-16px_rgba(0,0,0,0.14)] dark:border-white/[0.12] dark:shadow-[0_12px_28px_-14px_rgba(0,0,0,0.45)]`}>
                <img
                  key={sample.origSrc}
                  src={sample.origSrc}
                  alt={`Original ${sample.label.toLowerCase()} before accessibility remediation`}
                  width={640}
                  height={sample.origHeight}
                  decoding="async"
                  className="block size-full object-cover object-top brightness-[0.985] contrast-[1.04] sepia-[0.06] dark:brightness-[0.91]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-[#f8f7f4] to-transparent dark:from-[#e2e1de]"
                />
              </div>
            </div>
          </figure>

          {/* RIGHT BAY: Accessible rebuilt PDF */}
          <figure
            className={`${RAISED} flex-col overflow-hidden ${mobileSide === "after" ? "flex" : "hidden md:flex"}`}
          >
            <figcaption className="flex items-center justify-between gap-2 border-b border-edge/[0.06] px-3.5 py-2.5 sm:px-4 sm:py-3">
              {/* Mobile inline Original / Accessible toggle */}
              <div
                role="tablist"
                aria-label="Compare original or accessible view"
                className="inline-flex items-center gap-0.5 rounded-full bg-surface-3 p-[2px] md:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === "before"}
                  onClick={() => setMobileSide("before")}
                  className={`touch-target relative rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                    mobileSide === "before" ? SEGMENT_ON : SEGMENT_OFF
                  }`}
                >
                  Original
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === "after"}
                  onClick={() => setMobileSide("after")}
                  className={`touch-target relative rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                    mobileSide === "after" ? SEGMENT_ON : SEGMENT_OFF
                  }`}
                >
                  Accessible
                </button>
              </div>

              {/* Desktop label */}
              <span className="hidden items-center gap-2 text-[13.5px] font-medium text-ink md:inline-flex">
                <span aria-hidden="true" className="size-2 rounded-full bg-good" />
                {sample.afterLabel}
              </span>

              <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] font-medium text-primary-text sm:text-[11.5px]">
                <CheckIcon size={12} className="size-3 shrink-0" />
                <span className="min-[390px]:hidden">{sample.afterShort}</span>
                <span className="hidden min-[390px]:inline">{sample.afterBadge}</span>
              </span>
            </figcaption>

            <div className="plate-dots relative flex-1 overflow-hidden bg-surface-2/65 px-3.5 pt-3.5 sm:px-5 sm:pt-5">
              {/* Whisper-subtle teal Bayer corner light echoing HowItWorks */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25 [mask-image:radial-gradient(90%_80%_at_100%_0%,#000_0%,#000_18%,transparent_68%)]"
              >
                <DitherPattern color="teal" direction="down" cell={3} opacity={0.65} />
              </span>

              <div className={`relative ${sample.sheetAspect} w-full overflow-hidden rounded-t-[10px] border-x border-t border-edge/[0.1] bg-white shadow-[0_12px_28px_-16px_rgba(0,0,0,0.14)] dark:border-white/[0.14] dark:shadow-[0_12px_28px_-14px_rgba(0,0,0,0.45)]`}>
                <img
                  key={sample.cleanSrc}
                  src={sample.cleanSrc}
                  alt={`Remediated accessible ${sample.label.toLowerCase()} ready for screen readers`}
                  width={640}
                  height={sample.cleanHeight}
                  decoding="async"
                  className="block size-full object-cover object-top dark:brightness-[0.94]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-white to-transparent dark:from-[#f0f0f0]"
                />
              </div>
            </div>
          </figure>
        </div>

        {/* Bottom inlaid RAISED editorial takeaway strip */}
        <div
          className={`${RAISED} mt-1.5 grid gap-5 p-5 sm:mt-2 sm:p-6 lg:grid-cols-12 lg:items-center lg:gap-10`}
        >
          <div className="lg:col-span-6">
            <h3 className="text-[17.5px] font-medium tracking-[-0.025em] text-ink sm:text-[19px]">
              {sample.heading}
            </h3>
            <p className="mt-1.5 text-[14px] leading-[1.6] text-ink-5">{sample.detail}</p>
          </div>

          <ul className="flex flex-col gap-2 text-[14px] leading-[1.55] text-ink-3 lg:col-span-6">
            {sample.points.map((pt) => (
              <li key={pt} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full border border-edge/[0.07] bg-surface-2"
                >
                  <CheckIcon size={12} className="size-3 text-good" />
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Quiet MoreLink below the plate — exact same cadence as PricingGrid */}
      <div className="mt-4 flex justify-center">
        <MoreLink href="/examples">Compare before and after previews</MoreLink>
      </div>
    </section>
  );
}
