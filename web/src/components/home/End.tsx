"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "./content";
import { Cta } from "./Mark";
import { Footer } from "./Footer";
import { canSpeak, tell, voice } from "./lib/thread";
import "./end.css";

/*
 * The last call, on a dark panel. Beside the words, the same words as a screen reader reads them: what each part is,
 * and what it says, ending on the link to fix a PDF. "Hear it" reads them in the browser's own voice, and while it
 * reads, a ring marks the part being read on the left and its line lights up. At rest there is no ring.
 * Below, the site footer (Footer.tsx), on the same panel.
 */
const { end } = site;
const r = end.read;

export function End() {
  const call = useRef<HTMLElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const run = useRef(0);
  const timer = useRef(0);
  const [at, setAt] = useState(-1);

  // the ring follows the part being read, and keeps its place if the panel resizes
  useEffect(() => {
    const el = call.current!;
    const place = () => {
      const rg = ring.current!;
      if (at < 0) {
        rg.style.opacity = "0";
        return;
      }
      const box = el.getBoundingClientRect();
      const t = el.querySelector<HTMLElement>(r.lines[at].target)!.getBoundingClientRect();
      const pad = at === 2 ? 6 : 12;
      rg.style.opacity = "1";
      rg.style.transform = `translate(${t.left - box.left - pad}px, ${t.top - box.top - pad}px)`;
      rg.style.width = `${t.width + pad * 2}px`;
      rg.style.height = `${t.height + pad * 2}px`;
      rg.style.borderRadius = at === 2 ? "28px" : "16px";
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [at]);

  useEffect(() => {
    const onStop = () => stop();
    window.addEventListener("level:stop", onStop);
    return () => {
      window.removeEventListener("level:stop", onStop);
      run.current++;
      clearTimeout(timer.current);
    };
    // stop() reads only refs and calls state setters, so the copy from the first render stays correct
  }, []);

  function stop() {
    run.current++;
    clearTimeout(timer.current);
    if (canSpeak()) window.speechSynthesis.cancel();
    setAt(-1);
    tell(null);
  }

  function hear() {
    if (at >= 0) return stop();
    run.current++;
    if (canSpeak()) window.speechSynthesis.cancel();
    const id = run.current;
    let speak = canSpeak();
    const say = (k: number) => {
      if (id !== run.current) return;
      if (k >= r.lines.length) return stop();
      const line = r.lines[k];
      setAt(k);
      tell({ label: r.label, text: line.say });
      let done = false;
      const next = () => {
        if (done || id !== run.current) return;
        done = true;
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => say(k + 1), 300);
      };
      // if the browser never reports the end, move on after about as long as the words take
      const words = line.say.split(/\s+/).length;
      timer.current = window.setTimeout(() => {
        if (speak && window.speechSynthesis.speaking) {
          speak = false;
          window.speechSynthesis.cancel();
        }
        next();
      }, words * 520 + 1400);
      if (speak) {
        window.speechSynthesis.resume();
        const u = new SpeechSynthesisUtterance(line.say);
        const v = voice();
        if (v) u.voice = v;
        u.lang = v?.lang || "en-GB";
        u.onend = next;
        u.onerror = next;
        window.speechSynthesis.speak(u);
      }
    };
    say(0);
  }

  return (
    <div className="panel ink end">
      <section className="wrap end-call" id="start" aria-labelledby="end-h" ref={call}>
        <div className="end-main">
          <h2 id="end-h">{end.title}</h2>
          <p className="end-lead">{end.lead}</p>
          <div className="end-actions">
            <Cta dark />
          </div>
        </div>
        <div className="end-read" data-playing={at >= 0 || undefined}>
          <div className="end-read-head">
            <p>{r.title}</p>
            <button type="button" className="pill glass" onClick={hear} aria-pressed={at >= 0}>
              {at >= 0 ? (
                <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.6" fill="currentColor" /></svg>
              ) : (
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6c0 .5.5.8.9.6l7.6-4.8a.7.7 0 0 0 0-1.2L5.9 2.6c-.4-.2-.9.1-.9.6Z" fill="currentColor" /></svg>
              )}
              {at >= 0 ? site.listen.stop : r.hear}
            </button>
          </div>
          <ol className="end-lines" aria-hidden="true">
            {r.lines.map((line, k) => (
              <li key={k} data-now={k === at || undefined}>
                <b>{line.kind}</b>
                <span>{line.say}</span>
              </li>
            ))}
          </ol>
        </div>
        <span className="end-ring" ref={ring} aria-hidden="true" />
      </section>
      <Footer home />
    </div>
  );
}
