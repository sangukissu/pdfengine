"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Award, Check, ClipboardCopy, FileCode2, FileText, Image as ImageIcon, X } from "lucide-react";
import { BODY, H3, PLATE, RAISED, SITE_COLUMN } from "@/components/app/ui";
import { Reveal, SectionHead } from "./reveal";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const q = window.matchMedia(REDUCED_QUERY);
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED_QUERY).matches, () => false);
}

/** Ticks only while the stage is on screen and the browser tab is visible. */
function useStageTick(ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || reduced) return;
    let id = 0;
    const start = () => {
      if (document.hidden || id) return;
      id = window.setInterval(() => setTick((n) => n + 1), ms);
    };
    const stop = () => {
      if (!id) return;
      window.clearInterval(id);
      id = 0;
    };
    const onVis = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [visible, reduced, ms]);

  return [ref, tick] as const;
}

const STAGE_CLASS = `relative aspect-[5/4] overflow-clip ${RAISED} plate-dots`;

const CHECK_ITEMS = [
  { label: "Selectable text", ok: true },
  { label: "Headings in order", ok: false },
  { label: "Image descriptions", ok: false },
  { label: "Table headers", ok: false },
] as const;

function CheckScene() {
  const [ref, tick] = useStageTick(1500);
  const step = tick % 5; // 0..4 items scanned

  return (
    <div ref={ref} aria-hidden="true" className={STAGE_CLASS}>
      <div className="absolute inset-x-[9%] top-[12%] bottom-[12%] flex flex-col justify-between rounded-[14px] bg-surface p-3.5 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
        <div className="flex items-center justify-between gap-2 border-b border-edge/[0.06] pb-2.5">
          <span className="truncate text-[12px] font-medium text-ink">biology-syllabus.pdf</span>
          <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-ink-5 tabular-nums">
            {step >= 4 ? "3 issues" : "Checking"}
          </span>
        </div>
        <ul className="my-auto flex flex-col gap-2 py-2">
          {CHECK_ITEMS.map((item, idx) => {
            const revealed = step === 0 ? idx === 0 : idx < step;
            return (
              <li
                key={item.label}
                className="flex items-center justify-between gap-2 rounded-[9px] bg-surface-2 px-2.5 py-1.5 text-[12px] transition-opacity duration-300"
                style={{ opacity: revealed ? 1 : 0.42 }}
              >
                <span className="truncate text-ink-3">{item.label}</span>
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-surface">
                  {revealed ? (
                    item.ok ? (
                      <Check className="size-2.5 text-good" strokeWidth={2.6} />
                    ) : (
                      <X className="size-2.5 text-bad" strokeWidth={2.6} />
                    )
                  ) : (
                    <span className="size-1.5 rounded-full bg-ink-8" />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function ReviewScene() {
  const [ref, tick] = useStageTick(2200);
  const fixed = tick % 2 === 1;

  return (
    <div ref={ref} aria-hidden="true" className={STAGE_CLASS}>
      <div className="absolute inset-x-[8%] top-[13%] bottom-[13%] grid grid-cols-2 gap-2.5">
        {/* Left mini page */}
        <div className="flex flex-col gap-2 rounded-[12px] bg-surface p-3 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
          <div className="h-2 w-3/4 rounded-full bg-ink/80" />
          <div className="h-1.5 w-full rounded-full bg-surface-4" />
          <div className="h-1.5 w-5/6 rounded-full bg-surface-4" />
          <div
            className={`mt-1 flex flex-1 items-center justify-center rounded-[8px] bg-surface-2 transition-[box-shadow] duration-300 ${
              fixed ? "shadow-[0_0_0_1.5px_var(--good)]" : "shadow-[0_0_0_1.5px_var(--primary)]"
            }`}
          >
            <ImageIcon className="size-5 text-ink-6" />
          </div>
          <div className="h-1.5 w-2/3 rounded-full bg-surface-4" />
        </div>

        {/* Right mini editor card */}
        <div className="flex flex-col justify-between rounded-[12px] bg-surface p-3 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
          <div className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full transition-colors duration-300 ${fixed ? "bg-good" : "bg-warn"}`} />
            <span className="text-[11px] font-medium text-ink">{fixed ? "Ready" : "Check alt text"}</span>
          </div>
          <div className="rounded-[8px] bg-surface-2 p-2 text-[11px] leading-[1.45] text-ink-4">
            {fixed ? "Cell division stages diagram, steps 1 to 4." : "Chart of lab results for week 4."}
          </div>
          <div className="flex items-center justify-between text-[10.5px] text-ink-6">
            <span>Page 2</span>
            <span className="font-medium text-ink">{fixed ? "Saved" : "Editing"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const OUTPUTS = [
  { label: "Accessible PDF", Icon: FileText },
  { label: "Web page", Icon: FileCode2 },
  { label: "For Canvas", Icon: ClipboardCopy },
  { label: "Certificate", Icon: Award },
] as const;

function ExportScene() {
  const [ref, tick] = useStageTick(1400);
  const ready = (tick % 5) + 1;

  return (
    <div ref={ref} aria-hidden="true" className={STAGE_CLASS}>
      <div className="absolute inset-x-[9%] top-[12%] bottom-[12%] flex flex-col justify-center gap-2">
        {OUTPUTS.map(({ label, Icon }, idx) => {
          const done = idx < ready;
          return (
            <div
              key={label}
              className="flex items-center justify-between gap-2.5 rounded-[11px] bg-surface px-3 py-2 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)] transition-opacity duration-300"
              style={{ opacity: done ? 1 : 0.45 }}
            >
              <span className="flex items-center gap-2.5 text-[12.5px] font-medium text-ink">
                <Icon className="size-3.5 text-ink-5" />
                {label}
              </span>
              <span className="grid size-4 place-items-center rounded-full bg-surface-2">
                {done ? <Check className="size-2.5 text-good" strokeWidth={2.6} /> : <span className="size-1.5 rounded-full bg-ink-8" />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const STEPS = [
  {
    num: "01",
    title: "Check it free",
    body: "Drop any PDF with no account. We scan text, headings, tables, links and images and show every issue in plain words.",
    Scene: CheckScene,
  },
  {
    num: "02",
    title: "Review what matters",
    body: "Check cropped charts, edit image descriptions, or adjust headings side by side with the original page. Most files take under a minute.",
    Scene: ReviewScene,
  },
  {
    num: "03",
    title: "Download ready files",
    body: "Export an accessible PDF, a clean web page, a Canvas paste copy and a proof certificate. If a file can't be fixed, your pages come back.",
    Scene: ExportScene,
  },
] as const;

const WORKS_WITH = ["Canvas", "Blackboard", "WordPress", "Drupal", "CivicPlus", "NVDA · JAWS · VoiceOver"];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="how"
        title={["From broken PDF to ready files", "in minutes."]}
        lead="Check any document free, review only what needs your eyes, and download files screen readers handle cleanly."
      />

      <ol className="m-0 mt-12 grid list-none gap-3 p-0 sm:mt-14 sm:gap-4 md:grid-cols-3">
        {STEPS.map(({ num, title, body, Scene }, i) => (
          <Reveal as="li" key={title} delay={i * 75} className={`${PLATE} flex flex-col p-2`}>
            <Scene />
            <div className="px-3 pb-3 pt-5 sm:px-4 sm:pb-4">
              <h3 className={`flex items-baseline gap-2.5 ${H3}`}>
                <span className="font-mono text-[12px] tracking-normal text-ink-6">{num}</span>
                {title}
              </h3>
              <p className={`mt-2 ${BODY}`}>{body}</p>
            </div>
          </Reveal>
        ))}
      </ol>

      <div className="mt-10 flex flex-col items-center gap-3 sm:mt-12">
        <p className="text-[13px] text-ink-6">Ready for the tools you already publish to</p>
        <ul aria-label="Compatible platforms" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-ink-4">
          {WORKS_WITH.map((name, idx) => (
            <li key={name} className="flex items-center gap-5">
              {idx > 0 && (
                <span aria-hidden="true" className="text-ink-9">
                  ·
                </span>
              )}
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
