"use client";

import { useEffect, useRef } from "react";
import { site } from "./content";
import { Check, Head } from "./Mark";
import "./compare.css";

/*
 * Why switch: one 20-page document, fixed three ways, against one clock. Time runs on a log scale from a minute to two
 * weeks, and the scroll drives it: a hairline sweeps the axis with the time passed, each lane's bar runs until its
 * job is done, and a lane's range (Acrobat's 5 to 15 hours, a vendor's 3 to 10 business days) shows as a lighter
 * stretch. Every figure comes from each option's public pricing; PDFtoUA's lane is the time you spend reviewing.
 * Reduced motion shows the clock at two weeks.
 */
const c = site.compare;
const END = 20160;
const pos = (min: number) => Math.log(Math.max(1, min)) / Math.log(END);

function clock(min: number) {
  if (min < 59.5) return `${Math.max(1, Math.round(min))} min`;
  if (min < 1440) {
    const h = Math.round(min / 60);
    return `${h} ${h === 1 ? "hour" : "hours"}`;
  }
  const d = Math.round(min / 1440);
  return `${d} ${d === 1 ? "day" : "days"}`;
}

export function Compare() {
  const root = useRef<HTMLDivElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const lanes = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const el = root.current!;
    let last = -1;
    const show = (q: number) => {
      if (Math.abs(q - last) < 0.0005) return;
      last = q;
      const t = Math.exp(q * Math.log(END));
      el.style.setProperty("--now", q.toFixed(4));
      now.current!.textContent = clock(t);
      c.lanes.forEach((lane, i) => {
        const li = lanes.current[i]!;
        li.style.setProperty("--run", Math.min(q, pos(lane.hi)).toFixed(4));
        li.toggleAttribute("data-done", t >= lane.hi);
      });
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      show(1);
      return;
    }
    let raf = 0;
    const frame = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // the clock runs while the chart rises from low on the screen to near its top
      show(Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.6))));
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) window.addEventListener("scroll", kick, { passive: true });
      else window.removeEventListener("scroll", kick);
      kick();
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", kick);
    };
  }, []);

  return (
    <section className="panel ink cm" id="compare" aria-labelledby="cm-h">
      <div className="wrap">
        <Head n={3} chip={c.chip} title={c.title} lead={c.lead} id="cm-h" />
        <div className="cm-race" ref={root}>
          <div className="cm-axis" aria-hidden="true">
            <p className="cm-clock">
              {c.clock} <span ref={now}>1 min</span>
            </p>
            <div className="cm-ticks">
              {c.ticks.map(([m, label]) => (
                <span key={m} style={{ "--at": pos(m) } as React.CSSProperties}>{label}</span>
              ))}
            </div>
          </div>
          <ol className="cm-lanes">
            {c.lanes.map((lane, i) => (
              <li className={`cm-lane${i === 0 ? " us" : ""}`} key={lane.name} ref={(el) => { lanes.current[i] = el; }} style={{ "--lo": pos(lane.lo), "--hi": pos(lane.hi) } as React.CSSProperties}>
                <div className="cm-who">
                  <h3>{lane.name}</h3>
                  <p>{lane.price}</p>
                </div>
                <div className="cm-track">
                  <span className="cm-bar" aria-hidden="true" />
                  <span className="cm-range" aria-hidden="true" />
                  <p className="cm-done">
                    {i === 0 && <Check />}
                    <b>{lane.done}</b> {lane.what}
                  </p>
                </div>
              </li>
            ))}
            <span className="cm-now" aria-hidden="true" />
          </ol>
        </div>
      </div>
    </section>
  );
}
