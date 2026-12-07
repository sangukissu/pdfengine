"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightIcon } from "@/components/icons";
import { BrandLogo, ThemeSwitch } from "@/components/app/brand";
import { FOCUS, PRIMARY_PLAIN_SM, SECONDARY_SM } from "@/components/app/ui";
import { GET_STARTED_HREF } from "@/data/site";

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const GLIDE = "cubic-bezier(0.34,1.36,0.64,1)";

/** How far the page scrolls before the bar squeezes into the pill. */
const COMPACT_AT = 12;
/** Room the desktop pill adds around its own content: its side padding plus air between the links and the actions. */
const PILL_ROOM = 64;

const NAV_LINKS = [
  { href: "/canvas-ally-pdf-fixer", label: "Canvas", match: (p: string) => p.startsWith("/canvas-ally-pdf-fixer") },
  { href: "/pdf-to-accessible-html", label: "PDF to HTML", match: (p: string) => p.startsWith("/pdf-to-accessible-html") },
  {
    href: "/guides",
    label: "Guides",
    match: (p: string) =>
      p.startsWith("/guides") ||
      p.startsWith("/pdf-accessibility-errors") ||
      p.startsWith("/alternatives") ||
      p.startsWith("/research"),
  },
  { href: "/examples", label: "Examples", match: (p: string) => p.startsWith("/examples") },
  { href: "/pricing", label: "Pricing", match: (p: string) => p.startsWith("/pricing") || p.startsWith("/pdf-remediation-cost-calculator") },
  { href: "/procurement", label: "Procurement", match: (p: string) => p.startsWith("/procurement") },
];

/** Stagger slot for one row of the phone menu (see .nav-sheet-item in globals.css). */
const slot = (i: number) => ({ "--i": i }) as CSSProperties;

export function SiteHeaderClient({ signedIn, credits }: { signedIn: boolean; credits: number | null }) {
  const pathname = usePathname() ?? "/";
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Holds the bar in its pill while the phone menu plays its exit, so the card closes back into
  // the same shape it opened from before the bar widens again.
  const [held, setHeld] = useState(false);
  const [sizes, setSizes] = useState<{ rest: number; pill: number } | null>(null);
  const [hover, setHover] = useState({ left: 0, width: 0, on: false, glide: false });
  const [trackedPath, setTrackedPath] = useState(pathname);
  const headerRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  if (trackedPath !== pathname) {
    setTrackedPath(pathname);
    setMenu(false);
  }

  // The menu opens from the pill, so opening it squeezes the bar even at the top of the page.
  const compact = scrolled || menu || held;

  useEffect(() => {
    if (menu) return;
    const release = window.setTimeout(() => setHeld(false), 480);
    return () => window.clearTimeout(release);
  }, [menu]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > COMPACT_AT);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Widths in px, so the squeeze animates the same in every browser: full width at rest; on phones
  // the screen less 8px a side; on desktop the bar's own content plus a little air.
  useEffect(() => {
    const header = headerRef.current;
    const row = rowRef.current;
    if (!header || !row) return;
    const measure = () => {
      const width = header.clientWidth;
      const kids = Array.from(row.children) as HTMLElement[];
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const content = kids.reduce((sum, el) => sum + el.offsetWidth, 0) + gap * (kids.length - 1);
      const pill = width < 1024 ? width - 16 : Math.min(Math.ceil(content) + PILL_ROOM, width - 32);
      setSizes({ rest: Math.min(1280, width), pill });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [signedIn, credits]);

  // While the phone menu is open: Escape closes it, the page behind holds still, and widening
  // the window past the phone layout closes it instead of leaving the page locked.
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => {
      if (wide.matches) setMenu(false);
    };
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      root.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [menu]);

  const close = () => setMenu(false);
  // The bar's action folds away while the phone menu is open: the menu carries it at its foot.
  const foldWhileOpen = menu ? { tabIndex: -1, "aria-hidden": true } : {};
  const foldClass = menu ? "max-lg:pointer-events-none max-lg:scale-90 max-lg:opacity-0" : "";
  const lastSlot = NAV_LINKS.length + 2;

  return (
    <header
      ref={headerRef}
      data-compact={compact || undefined}
      data-open={menu || undefined}
      className="pointer-events-none sticky top-0 z-50 h-14 w-full"
      style={sizes ? ({ "--nav-rest": `${sizes.rest}px`, "--nav-pill": `${sizes.pill}px` } as CSSProperties) : undefined}
    >
      {/* Phone menu: a dim over the page, then the card the pill grows into. */}
      <div aria-hidden="true" onClick={close} className="nav-scrim pointer-events-auto fixed inset-0 bg-black/20 lg:hidden dark:bg-black/60" />
      <div
        id="site-mobile-menu"
        inert={!menu}
        className="nav-sheet pointer-events-auto fixed inset-x-2 top-2 max-h-[calc(100dvh-16px)] overflow-y-auto overscroll-contain rounded-[24px] bg-surface shadow-[inset_0_0_0_1px_rgb(var(--edge-rgb)/0.08)] lg:hidden"
        style={{ "--n": lastSlot } as CSSProperties}
      >
        <div aria-hidden="true" className="h-12" />
        <nav aria-label="Mobile" className="px-2 pb-2 pt-2">
          <ul>
            {NAV_LINKS.map((item, i) => {
              const active = item.match(pathname);
              return (
                <li key={item.href} className="nav-sheet-item" style={slot(i)}>
                  <Link
                    href={item.href}
                    onClick={close}
                    aria-current={active ? "page" : undefined}
                    className={`group flex h-[54px] items-center justify-between rounded-[16px] px-3 text-[22px] font-medium tracking-[-0.035em] text-ink [font-variation-settings:'ROND'_80] transition-colors duration-150 ${FOCUS} ${
                      active ? "bg-surface-2" : "active:bg-surface-2"
                    }`}
                  >
                    {item.label}
                    <ArrowRightIcon
                      size={18}
                      className="size-[18px] text-ink-8 transition-transform duration-200 group-active:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="nav-sheet-item mx-3 my-2 h-px bg-edge/[0.07]" style={slot(NAV_LINKS.length)} />
          <div className="nav-sheet-item flex h-12 items-center justify-between px-3" style={slot(NAV_LINKS.length + 1)}>
            <span className="text-[15px] text-ink-5">Theme</span>
            <ThemeSwitch />
          </div>
          <div className="nav-sheet-item mt-2 grid grid-cols-2 gap-2 p-1" style={slot(lastSlot)}>
            {signedIn ? (
              <>
                <Link href="/credits" onClick={close} className={`${SECONDARY_SM} h-11! w-full text-[15px]!`}>
                  {credits ?? 0} {credits === 1 ? "page" : "pages"} left
                </Link>
                <Link href="/dashboard" onClick={close} className={`${PRIMARY_PLAIN_SM} h-11! w-full text-[15px]!`}>
                  Documents
                </Link>
              </>
            ) : (
              <>
                <Link href="/sign-in" onClick={close} className={`${SECONDARY_SM} h-11! w-full text-[15px]!`}>
                  Sign in
                </Link>
                <Link href={GET_STARTED_HREF} onClick={close} className={`${PRIMARY_PLAIN_SM} h-11! w-full text-[15px]!`}>
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>

      {/* The bar: full width at rest, a floating pill once the page scrolls. */}
      <div className="nav-bar pointer-events-auto relative mx-auto">
        <div aria-hidden="true" className="nav-glass absolute inset-0 rounded-[inherit]" />
        <div ref={rowRef} className="nav-row relative flex h-full items-center gap-3 sm:gap-6">
          <BrandLogo href="/" />

          <nav
            aria-label="Main"
            className="relative hidden items-center lg:flex"
            onPointerLeave={() => setHover((h) => ({ ...h, on: false, glide: false }))}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-1/2 h-8 -translate-y-1/2 rounded-full bg-edge/[0.055]"
              style={{
                width: hover.width,
                transform: `translateX(${hover.left}px)`,
                opacity: hover.on ? 1 : 0,
                transition: `opacity 200ms ${EASE}${hover.glide ? `, transform 360ms ${GLIDE}, width 280ms ${EASE}` : ""}`,
              }}
            />
            {NAV_LINKS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onPointerEnter={(e) => {
                    const el = e.currentTarget;
                    setHover((h) => ({ left: el.offsetLeft, width: el.offsetWidth, on: true, glide: h.on }));
                  }}
                  className={`relative flex h-8 items-center whitespace-nowrap rounded-full px-3 text-[14px] transition-colors duration-150 ${FOCUS} ${
                    active ? "font-medium text-ink" : "text-ink-5 hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden lg:block">
              <ThemeSwitch compact />
            </div>

            {signedIn ? (
              <>
                <Link
                  href="/credits"
                  className={`hidden h-9 items-center rounded-full bg-surface-2 px-3.5 text-[13.5px] font-medium text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink sm:inline-flex ${FOCUS}`}
                >
                  {credits ?? 0} {credits === 1 ? "page" : "pages"}
                </Link>
                <Link href="/dashboard" {...foldWhileOpen} className={`${PRIMARY_PLAIN_SM} px-4! ${foldClass}`}>
                  Documents
                </Link>
              </>
            ) : (
              <>
                {/* On phones Sign in lives in the menu; the bar keeps the one action. */}
                <Link
                  href="/sign-in"
                  className={`${SECONDARY_SM} bg-transparent! text-ink-4! hover:bg-surface-2! hover:text-ink! max-sm:hidden`}
                >
                  Sign in
                </Link>
                <Link href={GET_STARTED_HREF} {...foldWhileOpen} className={`${PRIMARY_PLAIN_SM} ${foldClass}`}>
                  Get started
                </Link>
              </>
            )}

            <button
              type="button"
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
              aria-controls="site-mobile-menu"
              onClick={() => {
                setHeld(true);
                setMenu((m) => !m);
              }}
              className={`relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2 lg:hidden ${FOCUS}`}
            >
              {[-1, 1].map((side) => (
                <span
                  key={side}
                  aria-hidden="true"
                  className="absolute h-[1.5px] w-[17px] rounded-full bg-current motion-reduce:transition-none"
                  style={{
                    transform: menu ? `rotate(${side * 45}deg)` : `translateY(${side * 3.5}px)`,
                    transition: `transform 420ms ${EASE}`,
                  }}
                />
              ))}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
