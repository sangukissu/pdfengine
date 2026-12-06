"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { FOCUS, INLINE_LINK, SITE_COLUMN } from "@/components/app/ui";
import { SectionHead } from "./reveal";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const q = window.matchMedia(REDUCED_QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED_QUERY).matches, () => false);
}

type ViewMode = "split" | "original" | "accessible";

const SAMPLES = [
  {
    id: "scan",
    label: "Scanned PDF",
    meta: "Picture-only scan · 4 pages",
    origSrc: "/examples/archives-memo/original.png",
    cleanSrc: "/examples/archives-memo/accessible.png",
    beforeTag: "Original scan",
    afterTag: "Accessible PDF",
    heading: "Flat scans become real, searchable text.",
    detail:
      "Photocopied chapters, archived memos, and picture-only PDFs are rebuilt with selectable text, proper headings, natural reading order, and high contrast for screen readers.",
    points: [
      "Selectable, searchable text across scanned pages",
      "Clean headings and logical top-to-bottom reading order",
      "Passes PDF/UA-1 with a matching WCAG 2.1 AA web page",
    ],
  },
  {
    id: "form",
    label: "Form & table PDF",
    meta: "Untagged form & table · 3 pages",
    origSrc: "/examples/subpoena-form/original.png",
    cleanSrc: "/examples/subpoena-form/accessible.png",
    beforeTag: "Untagged original",
    afterTag: "Accessible PDF",
    heading: "Tables and forms stay clear aloud.",
    detail:
      "Complex tables keep every column header linked to its cells, and forms come out with real keyboard-tabbable PDF fields alongside a standalone online web form.",
    points: [
      "Table column headers spoken before every data cell",
      "Every word, date, and number matched against your original",
      "Interactive fillable PDF fields plus a standalone accessible web form",
    ],
  },
] as const;

/**
 * Real visual before-and-after PDF comparison with 100% on-topic product copy.
 * Zero off-topic dummy PDF quotes in DOM text; zero repetitive validator counter spam.
 */
export function LiveShowcase() {
  const hostRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<ViewMode>("split");
  const [sweepStep, setSweepStep] = useState(1);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible || view !== "split") return;
    const id = window.setInterval(() => setSweepStep((s) => (s + 1) % 3), 2800);
    return () => window.clearInterval(id);
  }, [reduced, visible, view]);

  const sample = SAMPLES[active];
  const sweepPct =
    view === "accessible"
      ? 100
      : view === "original"
        ? 0
        : reduced
          ? 56
          : [38, 62, 78][sweepStep];

  return (
    <section id="showcase" aria-labelledby="showcase-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="showcase"
        title={["See a real PDF,", "before and after."]}
        lead="Compare an actual scanned document or untagged form side by side with the accessible PDF and clean web page your readers receive."
      />

      <div
        ref={hostRef}
        data-ui="1"
        className="mt-10 overflow-hidden rounded-2xl border border-edge/[0.07] bg-surface-2 sm:mt-12"
      >
        <div className="grid divide-y divide-edge/[0.06] lg:grid-cols-[296px_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
          {/* Left document type switcher + on-topic summary */}
          <div className="flex flex-col divide-y divide-edge/[0.06]" role="tablist" aria-label="Real PDF examples">
            {SAMPLES.map((entry, idx) => {
              const on = active === idx;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    setActive(idx);
                    setView("split");
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors sm:py-5 ${FOCUS} ${
                    on ? "bg-surface" : "bg-transparent hover:bg-surface/60"
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-[15px] font-medium tracking-[-0.015em] ${on ? "text-ink" : "text-ink-4"}`}>
                      {entry.label}
                    </div>
                    <div className="mt-0.5 text-[13px] text-ink-6">{entry.meta}</div>
                  </div>
                  <span
                    className={`size-2 shrink-0 rounded-full ${on ? "bg-primary" : "bg-edge/15"}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}

            <div className="hidden flex-1 flex-col justify-between px-5 py-5 lg:flex">
              <ul className="flex flex-col gap-3 text-[13px] leading-[1.5] text-ink-4">
                {sample.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-good" strokeWidth={2.6} aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-6 border-t border-edge/[0.06] pt-4 text-[12px] leading-[1.55] text-ink-5">
                <span className="block font-medium text-ink">Unedited real documents</span>
                Inspect the full original and remediated downloads on our examples page.
              </p>
            </div>
          </div>

          {/* Right before/after image stage */}
          <div className="flex flex-col bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge/[0.06] px-5 py-3.5 sm:px-6">
              <span className="text-[14px] font-medium text-ink">{sample.label}</span>

              <div
                role="tablist"
                aria-label="Comparison view"
                className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-edge/[0.07] bg-surface-2 p-0.5"
              >
                {(
                  [
                    ["original", "Original"],
                    ["split", "Split view"],
                    ["accessible", "Accessible"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={view === k}
                    onClick={() => setView(k)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${FOCUS} ${
                      view === k
                        ? "border border-edge/[0.08] bg-surface text-ink"
                        : "border border-transparent text-ink-5 hover:text-ink"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-b border-edge/[0.06] bg-surface-2/50 p-4 sm:p-6">
              <div
                aria-hidden="true"
                className="relative h-[220px] overflow-hidden rounded-xl border border-edge/[0.09] bg-white sm:h-[272px]"
              >
                <div className="absolute inset-0 bg-white">
                  <img
                    src={sample.origSrc}
                    alt=""
                    width={640}
                    height={829}
                    decoding="async"
                    className="block size-full object-cover object-[50%_4%] brightness-[0.985] contrast-[1.04] sepia-[0.14]"
                  />
                </div>

                <div
                  className="absolute inset-0 bg-white transition-[clip-path] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                  style={{ clipPath: `inset(0 ${100 - sweepPct}% 0 0)` }}
                >
                  <img
                    src={sample.cleanSrc}
                    alt=""
                    width={640}
                    height={829}
                    decoding="async"
                    className="block size-full object-cover object-[50%_4%]"
                  />
                </div>

                {view === "split" ? (
                  <div
                    className="absolute inset-y-0 z-[4] w-[2px] bg-primary transition-[left] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style={{ left: `${sweepPct}%` }}
                  >
                    <span className="absolute -left-[5px] top-3 size-3 rounded-full border-2 border-white bg-primary" />
                  </div>
                ) : null}

                {view !== "original" ? (
                  <span className="absolute bottom-2.5 left-2.5 z-[5] rounded-full border border-[#0b6f80]/25 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#075f6e]">
                    {sample.afterTag}
                  </span>
                ) : null}
                {view !== "accessible" ? (
                  <span className="absolute bottom-2.5 right-2.5 z-[5] rounded-full border border-black/15 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#444]">
                    {sample.beforeTag}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Clean on-topic explanation instead of off-topic dummy PDF quotes */}
            <div className="px-5 py-5 sm:px-6">
              <h3 className="text-[17px] font-medium tracking-[-0.02em] text-ink sm:text-[18px]">{sample.heading}</h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.6] text-ink-5">{sample.detail}</p>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-edge/[0.06] px-5 py-3.5 text-[13px] text-ink-5 sm:px-6">
              <span>Verified against PDF/UA-1 (ISO 14289-1) and WCAG 2.1 AA</span>
              <Link href="/examples" className={`inline-flex items-center gap-1 ${INLINE_LINK}`}>
                See real before and after files
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
