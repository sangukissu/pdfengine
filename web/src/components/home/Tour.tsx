"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "./content";
import { Chip } from "./Mark";
import { Studio } from "./Studio";
import "./tour.css";

const t = site.tour;

export function Tour() {
  const grid = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const root = grid.current!;
    const steps = Array.from(root.querySelectorAll<HTMLElement>(".hw-story"));
    const wide = matchMedia("(min-width: 960px) and (min-height: 690px)");
    let frame = 0;

    function measure() {
      frame = 0;
      if (!wide.matches) return;
      const line = Math.min(window.innerHeight * .56, 590);
      let current = 0;
      for (let i = 1; i < steps.length; i++) {
        if (steps[i].getBoundingClientRect().top > line) break;
        current = i;
      }
      setActive(current);
    }

    function schedule() {
      if (!frame && wide.matches) frame = requestAnimationFrame(measure);
    }

    function layout() {
      if (wide.matches) {
        setActive(0);
        schedule();
      } else {
        setActive(null);
      }
    }

    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener("scroll", schedule, { passive: true });
        schedule();
      } else {
        window.removeEventListener("scroll", schedule);
      }
    });
    const resize = new ResizeObserver(schedule);
    visibility.observe(root);
    resize.observe(root);
    wide.addEventListener("change", layout);
    layout();
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      wide.removeEventListener("change", layout);
      window.removeEventListener("scroll", schedule);
    };
  }, []);

  return (
    <section className="panel ink hw" id="product" aria-labelledby="hw-h">
      <div className="wrap hw-grid" ref={grid} data-pinned={active !== null || undefined}>
        <div className="hw-guide">
          <Chip n={1}>{t.chip}</Chip>
          <h2 id="hw-h">{t.title} <span>{t.outcome}</span></h2>
        </div>
        {t.steps.map((step, i) => (
          <div className="hw-step" key={step.name} data-current={active === i || undefined}>
            <div className="hw-story">
              <span className="hw-n" aria-hidden="true">0{i + 1}</span>
              <h3>{step.name} {step.detail}</h3>
              <p>{step.text}</p>
            </div>
            <div className="hw-preview">
              <Studio state={i} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
