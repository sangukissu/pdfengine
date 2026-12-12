"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "./content";
import { Head } from "./Mark";
import { placeRing } from "./lib/ring";
import { canSpeak, piecesOf, tell, voice, type Which } from "./lib/thread";
import { Studio } from "./Studio";
import "./tour.css";

/*
 * How it works: four steps, and beside them one Review Studio window, standing in the hero's evening light, that
 * shows each step's real screen as the reader reaches it (the window copies the app's own: the Fix / Check /
 * Download steps, the tabs, the downloads). Every step's words are always on the page; the window follows the
 * scroll and nothing plays on a timer. In the Review step both versions can be heard in the browser's own voice,
 * with the ring on the part of the page being read.
 * On phones each step carries its own still of the window.
 */
const t = site.tour;
const l = site.listen;
const NAMES: Record<Which, { button: string; label: string }> = { original: l.original, fixed: l.level };
const BOTH: Which[] = ["original", "fixed"];

export function Tour() {
  const list = useRef<HTMLOListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState<Which | null>(null);
  const [silent, setSilent] = useState(false);
  const run = useRef(0);
  const timer = useRef(0);

  // the window shows the step that has come up to the middle of the screen
  useEffect(() => {
    const steps = Array.from(list.current!.children) as HTMLElement[];
    let raf = 0;
    const frame = () => {
      raf = 0;
      const line = window.innerHeight * 0.55;
      let k = 0;
      steps.forEach((s, i) => {
        if (s.getBoundingClientRect().top < line) k = i;
      });
      setActive(k);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) window.addEventListener("scroll", kick, { passive: true });
      else window.removeEventListener("scroll", kick);
      kick();
    });
    io.observe(list.current!);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", kick);
    };
  }, []);

  const paper = () => stage.current?.querySelector<HTMLElement>("[data-side]") ?? null;

  // the ring sits on the chart while the window is at Review, unless a version is being read
  useEffect(() => {
    const p = paper();
    if (p && !playing) placeRing(p, active === 1 ? ["chart"] : []);
  }, [active, playing]);

  useEffect(() => {
    setSilent(!canSpeak());
    if (canSpeak()) window.speechSynthesis.getVoices(); // voices load late in some browsers; this starts them loading
    const onStop = () => stop();
    window.addEventListener("level:stop", onStop);
    return () => {
      window.removeEventListener("level:stop", onStop);
      run.current++;
      clearTimeout(timer.current);
      if (canSpeak()) window.speechSynthesis.cancel();
      tell(null);
    };
    // stop() reads only refs and calls state setters, so the copy from the first render stays correct
  }, []);

  function stop() {
    run.current++;
    clearTimeout(timer.current);
    if (canSpeak()) window.speechSynthesis.cancel();
    setPlaying(null);
    tell(null);
  }

  function play(which: Which) {
    if (playing === which) return stop();
    run.current++;
    clearTimeout(timer.current);
    if (canSpeak()) window.speechSynthesis.cancel();
    const id = run.current;
    const pieces = piecesOf(which);
    let speak = canSpeak();
    let i = 0;
    setPlaying(which);

    const next = () => {
      if (id !== run.current) return;
      if (i >= pieces.length) {
        setPlaying(null);
        tell(null);
        return;
      }
      const piece = pieces[i++];
      tell({ label: NAMES[which].label, text: piece.say });
      const p = paper();
      if (p) placeRing(p, piece.el);
      let done = false;
      const finish = () => {
        if (done || id !== run.current) return;
        done = true;
        clearTimeout(timer.current);
        timer.current = window.setTimeout(next, 260);
      };
      // A guard in case the browser never reports the end: while it is still speaking, keep waiting, up to twice as
      // long as the words need; a voice that stalls past that is dropped and the rest is shown as words only.
      const words = piece.say.split(/\s+/).length;
      const started = performance.now();
      const guard = () => {
        if (speak && window.speechSynthesis.speaking && performance.now() - started < words * 700 + 2500) timer.current = window.setTimeout(guard, 400);
        else {
          if (speak && window.speechSynthesis.speaking) {
            speak = false;
            window.speechSynthesis.cancel();
          }
          finish();
        }
      };
      timer.current = window.setTimeout(guard, words * 400 + 900);
      if (speak) {
        window.speechSynthesis.resume();
        const u = new SpeechSynthesisUtterance(piece.say);
        const v = voice();
        if (v) u.voice = v;
        u.lang = v?.lang || "en-GB";
        u.onend = finish;
        u.onerror = finish;
        window.speechSynthesis.speak(u);
      }
    };
    next();
  }

  const shown = playing ? 1 : active;

  return (
    <section className="sec hw" id="product" aria-labelledby="hw-h">
      <div className="wrap">
        <Head n={1} chip={t.chip} title={t.title} lead={t.lead} id="hw-h" />
        <div className="hw-grid">
          <ol className="hw-steps" ref={list}>
            {t.steps.map((s, k) => (
              <li className="hw-step" key={s.name} data-on={k === shown || undefined}>
                <p className="hw-n">0{k + 1}</p>
                <h3>{s.name}</h3>
                <p className="hw-text">{s.text}</p>
                {k === 1 && (
                  <div className="hw-hear">
                    {BOTH.map((v) => (
                      <button key={v} type="button" className={`pill ${v === "fixed" ? "ink" : "grey"}`} onClick={() => play(v)} aria-pressed={playing === v}>
                        {playing === v ? (
                          <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.6" fill="currentColor" /></svg>
                        ) : (
                          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6c0 .5.5.8.9.6l7.6-4.8a.7.7 0 0 0 0-1.2L5.9 2.6c-.4-.2-.9.1-.9.6Z" fill="currentColor" /></svg>
                        )}
                        {playing === v ? l.stop : NAMES[v].button}
                      </button>
                    ))}
                    {silent && <p className="hw-silent">{l.silent}</p>}
                  </div>
                )}
                <div className="hw-still dusk" aria-hidden="true">
                  <Studio state={k} still />
                </div>
              </li>
            ))}
          </ol>
          <div className="hw-stage" ref={stage} aria-hidden="true">
            <div className="hw-plate dusk">
              <Studio state={shown} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
