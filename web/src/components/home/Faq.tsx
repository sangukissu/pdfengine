"use client";

import { useState } from "react";
import { site } from "./content";
import { Chip, Cta } from "./Mark";
import "./faq.css";

/*
 * Questions: the heading and the main action stay on the left while the list scrolls; one answer open at a time,
 * the first one open to start. Each answer starts with its short answer in ink.
 */
const f = site.faq;

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="sec faq" id="faq" aria-labelledby="faq-h">
      <div className="wrap faq-grid">
        <div className="faq-side">
          <Chip n={5}>{f.chip}</Chip>
          <h2 className="h2" id="faq-h">{f.title}</h2>
          <Cta />
        </div>
        <ul className="faq-list">
          {f.items.map((it, i) => (
            <li key={it.q} className={open === i ? "on" : undefined}>
              <h3>
                <button type="button" id={`faq-q${i}`} aria-expanded={open === i} aria-controls={`faq-a${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  {it.q}
                  <span className="faq-pm" aria-hidden="true" />
                </button>
              </h3>
              <div className="faq-a" id={`faq-a${i}`} role="region" aria-labelledby={`faq-q${i}`}>
                <div>
                  <p>
                    <b>{it.lead}</b> {it.a}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
