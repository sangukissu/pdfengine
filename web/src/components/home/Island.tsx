"use client";

import { useEffect, useRef } from "react";
import { site, type MenuCard } from "./content";
import { asset } from "./lib/urls";
import { Arrow, Go, Mark } from "./Mark";
import "./island.css";

/*
 * The island: one black capsule at the top of the page that changes shape for whatever the visitor does.
 * On a desktop it grows into each menu, on a phone into the whole menu, and while the page is being read aloud it
 * becomes the player. It never moves on its own.
 * Its width, height and corner radius come from the layer it shows (sizeIsland), and CSS springs carry it between them.
 */

const { nav } = site;
const menus = nav.menus;
const ORDER = menus.map((m) => m.id);
type State = string;

function Caret() {
  return (
    <svg className="isl-car" viewBox="0 0 10 10" aria-hidden="true">
      <path d="m2.5 3.8 2.5 2.5 2.5-2.5" />
    </svg>
  );
}

function Brand({ home }: { home: boolean }) {
  return (
    <a className="isl-brand" href={home ? "#top" : "/"} aria-label={`${site.brand} home`}>
      <Mark className="isl-mark" />
      {site.brand}
    </a>
  );
}

function Card({ card }: { card?: MenuCard }) {
  if (!card) return null;
  if (card.kind === "stat")
    return (
      <a className="isl-card stat" href={card.href}>
        <span className="isl-n">{card.title}</span>
        <span>
          <span className="isl-d">{card.text}</span>
          <span className="isl-cgo">
            {card.cta}
            <Arrow />
          </span>
        </span>
      </a>
    );
  return (
    <a className="isl-card photo" href={card.href} style={{ backgroundImage: `url(${asset("/home/court-wide-tall.webp")})` }}>
      <span className="isl-sheets" aria-hidden="true">
        <span className="isl-sheet-pdf">
          <i /><i /><i /><i style={{ width: "80%" }} /><i /><i style={{ width: "60%" }} />
        </span>
        <span className="isl-sheet-web">
          <span className="bar" />
          <span className="in"><i /><i /><i style={{ width: "85%" }} /><i className="c" /><i className="c" style={{ width: "55%" }} /></span>
        </span>
      </span>
      <span className="isl-t">{card.title}</span>
      <span className="isl-d">{card.text}</span>
      <span className="isl-cgo">
        {card.cta}
        <Arrow />
      </span>
    </a>
  );
}

/** home: on the home page the brand scrolls to the top; elsewhere it links home. */
export function Island({ home = false }: { home?: boolean }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const isl = ref.current!;
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = <T extends Element>(s: string) => isl.querySelector<T>(s)!;
    const navWide = q<HTMLElement>(".isl-nav.wide");
    const navCompact = q<HTMLElement>(".isl-nav.compact");
    const menuEl = q<HTMLElement>(".isl-menu");
    const menuBtn = q<HTMLButtonElement>(".isl-open");
    const scrim = document.querySelector<HTMLElement>(".isl-scrim")!;
    const playEl = q<HTMLElement>(".isl-play");
    const playLabel = q<HTMLElement>(".isl-ptext span");
    const playText = q<HTMLElement>(".isl-ptext b");
    const panels = Object.fromEntries(ORDER.map((k) => [k, q<HTMLElement>(`[data-panel="${k}"]`)]));
    const triggers = [...navWide.querySelectorAll<HTMLButtonElement>(".isl-trig")];
    const groups = [...menuEl.querySelectorAll<HTMLElement>(".isl-g")];
    const state = () => isl.dataset.state as State;
    const isPanel = () => ORDER.includes(state());

    function sizeIsland() {
      const W = window.innerWidth;
      const wide = W >= 960;
      const s = state();
      const rowH = wide ? 52 : 46;
      const navW = wide ? navWide.offsetWidth : navCompact.querySelector<HTMLElement>(".isl-brand")!.offsetWidth + menuBtn.offsetWidth + 15 + 6 + 18;
      const lw = wide ? navW : Math.min(W - 20, 380);
      let w = navW, h = rowH, r = rowH / 2;
      if (s === "player") { w = Math.min(W - 16, 660); h = playEl.offsetHeight; r = Math.min(h / 2, 28); }
      if (panels[s] && wide) { const p = panels[s]; w = Math.max(navW, p.offsetWidth); h = rowH + p.offsetHeight; r = 26; }
      if (s === "menu") {
        // the menu's height without its groups' lists, plus the one list that is open
        const subs = groups.reduce((n, g) => n + g.querySelector<HTMLElement>(".isl-sub")!.offsetHeight, 0);
        const open = groups.find((g) => g.classList.contains("open"));
        w = W - 16;
        h = menuEl.offsetHeight - subs + (open ? open.querySelector<HTMLElement>(".isl-list")!.offsetHeight : 0);
        r = 30;
      }
      const st = isl.style;
      st.setProperty("--row-h", `${rowH}px`);
      st.setProperty("--navw", `${navW}px`);
      st.setProperty("--lw", `${lw}px`);
      st.setProperty("--mw", `${W - 16}px`);
      st.setProperty("--plw", `${Math.min(W - 16, 660)}px`);
      st.setProperty("--iw", `${w}px`);
      st.setProperty("--ih", `${h}px`);
      st.setProperty("--ir", `${r}px`);
    }

    let openedAt = 0;
    function setState(next: State) {
      const prev = state();
      isl.dataset.state = next;
      const ni = ORDER.indexOf(next);
      ORDER.forEach((k, i) => {
        const el = panels[k];
        el.inert = k !== next;
        // a menu you move to slides in from the side of its link; opening from closed does not slide
        el.style.setProperty("--off", ni < 0 || k === next ? "0px" : i < ni ? "-32px" : "32px");
      });
      for (const t of triggers) t.setAttribute("aria-expanded", String(t.dataset.mm === next));
      if (ni >= 0 && next !== prev) openedAt = performance.now();
      sizeIsland();
    }

    const off: (() => void)[] = [];
    const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, type: K | string, fn: (e: never) => void) => {
      el.addEventListener(type, fn as EventListener);
      off.push(() => el.removeEventListener(type, fn as EventListener));
    };

    /* desktop menus: open on hover with a little intent, or on click / Enter */
    let openT = 0, closeT = 0;
    const later = (fn: () => void, ms: number) => window.setTimeout(fn, ms);
    for (const t of triggers) {
      on(t, "pointerenter", (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        clearTimeout(closeT);
        clearTimeout(openT);
        if (isPanel()) setState(t.dataset.mm as State);
        else openT = later(() => setState(t.dataset.mm as State), 90);
      });
      on(t, "pointerleave", () => clearTimeout(openT));
      on(t, "click", () => {
        clearTimeout(openT);
        const same = state() === t.dataset.mm;
        if (same && performance.now() - openedAt < 450) return; // a click right after a hover opened it keeps it open
        setState(same ? "nav" : (t.dataset.mm as State));
      });
    }
    for (const a of navWide.querySelectorAll<HTMLElement>(".isl-brand, .isl-links > a, .isl-link, .isl-go")) {
      on(a, "pointerenter", (e: PointerEvent) => {
        if (e.pointerType === "mouse" && isPanel()) {
          clearTimeout(openT);
          closeT = later(() => setState("nav"), 140);
        }
      });
    }
    on(isl, "pointerenter", () => clearTimeout(closeT));
    on(isl, "pointerleave", (e: PointerEvent) => {
      if (e.pointerType === "mouse" && isPanel()) {
        clearTimeout(openT);
        closeT = later(() => setState("nav"), 260);
      }
    });
    on(isl, "focusout", (e: FocusEvent) => {
      if (isPanel() && !isl.contains(e.relatedTarget as Node | null)) setState("nav");
    });
    for (const p of Object.values(panels)) on(p, "click", (e: MouseEvent) => { if ((e.target as Element).closest("a")) setState("nav"); });

    /* the phone menu grows out of the island; each group opens in place */
    function openGroup(g: HTMLElement | null) {
      for (const o of groups) {
        const yes = o === g;
        o.classList.toggle("open", yes);
        o.querySelector(".isl-h")!.setAttribute("aria-expanded", String(yes));
        o.querySelector<HTMLElement>(".isl-sub")!.inert = !yes;
      }
    }
    function setMenu(open: boolean) {
      if (open === (state() === "menu")) return;
      root.classList.toggle("menu-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuEl.inert = !open;
      if (open) openGroup(null);
      setState(open ? "menu" : "nav");
      if (open) later(() => menuEl.querySelector<HTMLElement>(".isl-h")!.focus({ preventScroll: true }), reduced ? 0 : 260);
      else menuBtn.focus({ preventScroll: true });
    }
    for (const g of groups) on(g.querySelector<HTMLElement>(".isl-h")!, "click", () => { openGroup(g.classList.contains("open") ? null : g); sizeIsland(); });
    on(menuBtn, "click", () => setMenu(true));
    on(q<HTMLElement>(".isl-close"), "click", () => setMenu(false));
    on(scrim, "click", () => setMenu(false));
    on(menuEl, "click", (e: MouseEvent) => { if ((e.target as Element).closest("a")) setMenu(false); });
    on(window, "keydown", (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (state() === "menu") setMenu(false);
      else if (isPanel()) {
        const t = triggers.find((x) => x.dataset.mm === state());
        setState("nav");
        t?.focus();
      }
    });
    const mq = matchMedia("(min-width: 960px)");
    const onMq = (e: MediaQueryListEvent) => { if (e.matches) setMenu(false); else if (isPanel()) setState("nav"); };
    mq.addEventListener("change", onMq);
    off.push(() => mq.removeEventListener("change", onMq));

    /* read aloud: a section sends what is being said (see Tour.tsx); the island shows it, with a way to stop */
    on(window, "level:player", (e: CustomEvent<{ label: string; text: string } | null>) => {
      const d = e.detail;
      if (!d) {
        if (state() === "player") setState("nav");
        return;
      }
      if (state() === "menu") setMenu(false);
      playLabel.textContent = d.label;
      playText.textContent = d.text;
      if (state() !== "player") setState("player");
      else sizeIsland();
    });
    on(q<HTMLElement>(".isl-pstop"), "click", () => window.dispatchEvent(new CustomEvent("level:stop")));

    /* start */
    let raf = 0;
    on(window, "resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sizeIsland); });
    sizeIsland();
    document.fonts.ready.then(() => {
      sizeIsland();
      requestAnimationFrame(() => isl.classList.add("ready"));
    });

    return () => {
      off.forEach((f) => f());
      clearTimeout(openT);
      clearTimeout(closeT);
      cancelAnimationFrame(raf);
      root.classList.remove("menu-open");
    };
  }, []);

  return (
    <>
      <div className="isl-scrim" />
      <header className="isl" ref={ref} data-state="nav">
        <div className="isl-layer isl-nav wide">
          <Brand home={home} />
          <nav className="isl-links" aria-label="Main">
            {menus.map((m) => (
              <button className="isl-trig" data-mm={m.id} aria-expanded="false" aria-controls={`isl-${m.id}`} key={m.id}>
                {m.label}
                <Caret />
              </button>
            ))}
            {nav.links.map((l) => (
              <a href={l.href} key={l.label}>{l.label}</a>
            ))}
          </nav>
          <a className="isl-link" href={site.links.signin}>{nav.signin}</a>
          <Go small className="isl-go" href={site.links.upload}>{nav.upload}</Go>
        </div>
        <div className="isl-layer isl-nav compact">
          <Brand home={home} />
          <button className="isl-open" aria-expanded="false" aria-controls="isl-menu">{nav.menu}</button>
        </div>

        {menus.map((m) => (
          <div className={`isl-layer isl-mm${!m.card ? " bare" : m.items.length <= 4 ? " one" : ""}`} id={`isl-${m.id}`} data-panel={m.id} inert key={m.id}>
            <div className="isl-grid">
              {m.items.map((it) => (
                <a className="isl-mi" href={it.href} key={it.title}>
                  <b>{it.title}</b>
                  <span>{it.text}</span>
                </a>
              ))}
            </div>
            <Card card={m.card} />
          </div>
        ))}

        <div className="isl-layer isl-play" aria-live="polite">
          <span className="isl-pdot" aria-hidden="true" />
          <div className="isl-ptext">
            <span />
            <b />
          </div>
          <button className="isl-open isl-pstop">{nav.stop}</button>
        </div>

        <div className="isl-layer isl-menu" id="isl-menu" inert>
          <div className="isl-mtop">
            <Brand home={home} />
            <button className="isl-open isl-close">{nav.close}</button>
          </div>
          <nav className="isl-groups" aria-label="Main">
            {menus.map((m) => (
              <div className="isl-g" key={m.id}>
                <button className="isl-h" aria-expanded="false">
                  {m.label}
                  <Caret />
                </button>
                <div className="isl-sub" inert>
                  <div className="isl-in">
                    <div className="isl-list">
                      {m.items.map((it, k) => (
                        <a href={it.href} style={{ "--k": k } as React.CSSProperties} key={it.title}>{it.title}</a>
                      ))}
                      {m.card?.kind === "sample" && (
                        <a href={m.card.href} className="hi" style={{ "--k": m.items.length } as React.CSSProperties}>{m.card.cta}</a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {nav.links.map((l) => (
              <a className="isl-h" href={l.href} key={l.label}>{l.label}</a>
            ))}
          </nav>
          <div className="isl-foot">
            <a className="isl-btn quiet" href={site.links.signin}>{nav.signin}</a>
            <Go className="isl-btn" href={site.links.upload}>{nav.upload}</Go>
          </div>
        </div>
      </header>
    </>
  );
}
