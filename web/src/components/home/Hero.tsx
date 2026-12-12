"use client";

import { useEffect, useRef } from "react";
import { site } from "./content";
import { asset } from "./lib/urls";
import { placeRing } from "./lib/ring";
import { Check, Cta } from "./Mark";
import { Paper, Web } from "./Report";
import "./hero.css";

/*
 * The first screen is the courtyard. The review window stands on the terrace behind the parapet: a second copy of the
 * photograph, clipped at the parapet's top edge, is drawn over the window, so the wall hides its lower edge.
 * Everything is placed in the photograph's own pixels (ART), so it stays in place at every width.
 */

const { hero, report } = site;

/** The two photographs: their size, how much sky was added above the scene (ext), and the parapet's top edge and face. */
const ART = {
  wide: { w: 1672, h: 1341, ext: 400, parapet: 683.5, face: 748 },
  tall: { w: 1024, h: 1836, ext: 300, parapet: 1151.5, face: 1248 },
};
/** The order a screen reader reads the report in, shown on both sides at once. */
const READ = ["title", "section", "body", "chart", "table"];

/** The lead with the words in hero.keep held together. */
function Lead() {
  const parts = hero.lead.split(new RegExp(`(${hero.keep.map((k) => k.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|")})`));
  return <p>{parts.map((p, i) => (hero.keep.includes(p) ? <span className="nw" key={i}>{p}</span> : p))}</p>;
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
    const copy = q<HTMLElement>(".hero-copy");
    const win = q<HTMLElement>(".hero-win");
    const body = q<HTMLElement>(".w-body");
    const phone = q<HTMLElement>(".hero-phone");
    const art = q<HTMLImageElement>(".hero-art.back");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let step = 0;
    function rings() {
      for (const side of el.querySelectorAll<HTMLElement>("[data-side]")) placeRing(side, [READ[step % READ.length]]);
      // on a phone the window shows one side at a time, and turns to the other after each read-through
      const showPdf = Math.floor(step / READ.length) % 2 === 1;
      q(".p-view.pdf").classList.toggle("off", !showPdf);
      q(".p-view.web").classList.toggle("off", showPdf);
      for (const t of el.querySelectorAll<HTMLElement>(".p-tabs span")) t.classList.toggle("on", (t.dataset.tab === "pdf") === showPdf);
    }

    function layout() {
      const W = el.clientWidth, H = window.innerHeight;
      const wide = W >= 960, a = wide ? ART.wide : ART.tall;
      const u = wide ? W / a.w : Math.max(W / a.w, Math.min(W / 784, 0.62));
      const artW = a.w * u;
      const s = el.style;
      s.setProperty("--copy-top", `${wide ? Math.round(Math.min(160, Math.max(134, H * 0.15))) : 86}px`);
      const copyBottom = copy.offsetTop + copy.offsetHeight;
      const winTop = copyBottom + (wide ? 50 : 32);
      const winW = wide ? Math.min(1120, W * 0.64) : Math.min(W - 40, 560);
      let winH = wide ? winW * 0.62 : 452;
      const minVis = wide ? 280 : 300, maxVis = Math.min(winH * 0.86, wide ? 560 : 400);
      let want = Math.max(winTop + minVis, Math.min(H * (wide ? 0.84 : 0.83), winTop + maxVis));
      if (wide) want = Math.max(winTop + 220, Math.min(want, H - 122)); // the proof on the parapet stays above the fold
      const parapetAt = (a.ext + a.parapet) * u;
      const crop = Math.min(Math.max(parapetAt - want, 0), (a.ext + (wide ? 120 : 380)) * u);
      const parapetY = parapetAt - crop;
      const faceY = (a.ext + a.face) * u - crop;
      const heroH = a.h * u - crop;
      winH = Math.max(winH, parapetY - winTop + 60);
      s.setProperty("--art-w", `${artW}px`);
      s.setProperty("--art-left", `${(W - artW) / 2}px`);
      s.setProperty("--art-top", `${-crop}px`);
      s.setProperty("--front-clip", `${((a.ext + a.parapet) / a.h) * 100}%`);
      s.setProperty("--hero-h", `${heroH}px`);
      s.setProperty("--win-top", `${winTop}px`);
      s.setProperty("--win-w", `${winW}px`);
      s.setProperty("--win-s", `${winW / 1000}`);
      body.style.height = wide && winH > winW * 0.62 ? `${winH / (winW / 1000) - 48}px` : "";
      s.setProperty("--proof-top", `${faceY + (wide ? 24 : 22)}px`);
      s.setProperty("--fade-h", `${Math.max(60, (heroH - faceY) * 0.38)}px`);
      phone.style.height = wide ? "" : `${Math.max(0, winH)}px`;
      rings();
    }

    let timer = 0, visible = true;
    const schedule = () => {
      clearTimeout(timer);
      if (!reduced && visible && !document.hidden)
        timer = window.setTimeout(() => {
          step++;
          rings();
          schedule();
        }, 2400);
    };

    let raf = 0;
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
    layout();
    document.fonts.ready.then(layout);
    window.addEventListener("resize", onResize);
    art.addEventListener("load", layout);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); });
    io.observe(q(".hero-stand"));
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      art.removeEventListener("load", layout);
      io.disconnect();
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  const wide = asset("/home/court-wide-tall.webp");
  const tall = asset("/home/court-phone-tall.webp");
  return (
    <section className="hero" id="top" ref={ref}>
      <picture>
        <source media="(min-width: 960px)" srcSet={wide} />
        <img className="hero-art back" src={tall} alt="" fetchPriority="high" />
      </picture>
      <picture>
        <source media="(min-width: 960px)" srcSet={wide} />
        <img className="hero-art front" src={tall} alt="" />
      </picture>

      <div className="hero-copy">
        <h1>{hero.title}</h1>
        <Lead />
        <div className="hero-actions">
          <Cta />
        </div>
      </div>

      <div className="hero-stand" role="img" aria-label={`Review Studio showing ${report.title}: the rebuilt PDF/UA-1 file beside its web page, ${report.passed}`}>
        <div className="hero-win">
          <div className="w-bar">
            <div className="w-file">
              {report.file} <span className="meta">{report.pages} pages</span>
            </div>
            <div className="w-pages">
              <i>‹</i>Page {report.page} of {report.pages}<i>›</i>
            </div>
            <div className="w-end">
              <span className="w-pass"><Check />{report.passed}</span>
              <span className="w-btn ghost">{report.download}</span>
              <span className="w-btn go">{report.publish}</span>
            </div>
          </div>
          <div className="w-body">
            <div className="w-rail">
              {[2, 3, 4, 5, 6].map((n) => (
                <span key={n} style={{ display: "contents" }}>
                  <span className={n === report.page ? "pg on" : "pg"} />
                  <span className="n">{n}</span>
                </span>
              ))}
            </div>
            <div className="w-pane">
              <div className="w-head">PDF/UA-1 <span className="sub">Rebuilt PDF</span></div>
              <div className="w-canvas"><Paper /></div>
            </div>
            <div className="w-pane">
              <div className="w-head">Web page <span className="sub">{report.url}</span></div>
              <div className="w-web"><Web /></div>
            </div>
          </div>
        </div>

        <div className="hero-phone">
          <div className="p-bar">
            <span className="w-pass"><Check />{report.passed}</span>
            <span className="w-btn go">{report.publish}</span>
          </div>
          <div className="p-tabs">
            <span data-tab="pdf">PDF/UA-1</span>
            <span data-tab="web" className="on">Web page</span>
          </div>
          <div className="p-views">
            <div className="p-view pdf off"><Paper /></div>
            <div className="p-view web"><Web /></div>
          </div>
        </div>
      </div>

      <div className="hero-proof">
        <p className="lead">{hero.proof.lead}</p>
        <div className="names">
          {hero.proof.names.map((n) => <span key={n}>{n}</span>)}
        </div>
      </div>
    </section>
  );
}
