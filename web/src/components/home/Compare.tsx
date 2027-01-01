"use client";

import { useEffect, useRef } from "react";
import { PACKS } from "@/data/plans";
import { site } from "./content";
import { Check, Head } from "./Mark";
import "./compare.css";

// Only hands-on estimates share the clock. Vendor delivery is shown separately.
const c = site.compare;
const END = Math.max(...c.lanes.map(lane => lane.hi));
const pos = (min: number) => Math.log(Math.max(1, min)) / Math.log(END);

function clock(min: number) {
  if (min < 59.5) return `${Math.max(1, Math.round(min))} min`;
  const h = Math.floor(Math.round(min) / 60);
  const remainder = Math.round(min) % 60;
  if (remainder) return h + "h " + remainder + "m";
  return `${h} ${h === 1 ? "hour" : "hours"}`;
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
      const t = q === 1 ? END : Math.exp(q * Math.log(END));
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
          </ol>
          <div className="cm-lane cm-vendor">
            <div className="cm-who">
              <h3>{c.vendor.name}</h3>
              <p>{c.vendor.price}</p>
            </div>
            <div>
              <strong>{c.vendor.delivery}</strong>
              <p>{c.vendor.note}</p>
            </div>
          </div>
          <p className="cm-note">
            Budget for page credits separately. The smallest pack costs ${PACKS[0].priceUsd} for {PACKS[0].pages} pages.
            {" "}<a href="#pricing">Compare page packs</a>
          </p>
        </div>
      </div>
    </section>
  );
}
