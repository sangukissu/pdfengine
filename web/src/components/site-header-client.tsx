"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { BrandLogo, ThemeSwitch } from "@/components/app/brand";
import { FOCUS, PRIMARY_PLAIN_SM, SECONDARY_SM } from "@/components/app/ui";

const EASE = "cubic-bezier(0.16,1,0.3,1)";
const GLIDE = "cubic-bezier(0.34,1.36,0.64,1)";

const NAV_LINKS = [
  { href: "/free-pdf-accessibility-checker", label: "Free checker", match: (p: string) => p.startsWith("/free-pdf-accessibility-checker") },
  { href: "/canvas-ally-pdf-fixer", label: "Canvas", match: (p: string) => p.startsWith("/canvas-ally-pdf-fixer") },
  { href: "/pdf-to-accessible-html", label: "PDF to web page", match: (p: string) => p.startsWith("/pdf-to-accessible-html") },
  { href: "/pricing", label: "Pricing", match: (p: string) => p.startsWith("/pricing") },
  { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA 2027 guide", match: (p: string) => p.startsWith("/guides") },
];

export function SiteHeaderClient({ signedIn, credits }: { signedIn: boolean; credits: number | null }) {
  const pathname = usePathname() ?? "/";
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hover, setHover] = useState({ left: 0, width: 0, on: false, glide: false });
  const [trackedPath, setTrackedPath] = useState(pathname);

  if (trackedPath !== pathname) {
    setTrackedPath(pathname);
    setMenu(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 2);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <header
      // See-through at the top so the room's light runs under it; solid once the page scrolls beneath.
      className={`sticky top-0 z-50 w-full transition-[background-color,box-shadow] duration-300 ${
        scrolled || menu ? "bg-surface" : "bg-transparent"
      }`}
      style={{
        boxShadow: scrolled || menu ? "0 1px 0 rgb(var(--edge-rgb) / 0.08)" : "0 1px 0 rgb(var(--edge-rgb) / 0)",
      }}
    >
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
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
              <Link href="/dashboard" className={`${PRIMARY_PLAIN_SM} px-4!`}>
                Documents
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className={`${SECONDARY_SM} hidden bg-transparent! text-ink-4! hover:bg-surface-2! hover:text-ink! sm:inline-flex`}
              >
                Sign in
              </Link>
              <Link href="/pricing" className={`${PRIMARY_PLAIN_SM} hidden sm:inline-flex`}>
                Buy pages
              </Link>
            </>
          )}

          <button
            type="button"
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="site-mobile-menu"
            onClick={() => setMenu((m) => !m)}
            className={`relative flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2 lg:hidden ${FOCUS}`}
          >
            {[-1, 1].map((side) => (
              <span
                key={side}
                aria-hidden="true"
                className="absolute h-[1.5px] w-[17px] rounded-full bg-current motion-reduce:transition-none"
                style={{
                  transform: menu ? `rotate(${side * 45}deg)` : `translateY(${side * 3.5}px)`,
                  transition: `transform 320ms ${EASE}`,
                }}
              />
            ))}
          </button>
        </div>
      </div>

      {/* Overlay mobile drawer — never pushes page content down. */}
      {menu && (
        <div
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 top-14 z-40 bg-black/25 lg:hidden"
          onClick={() => setMenu(false)}
        />
      )}
      <div
        id="site-mobile-menu"
        inert={!menu}
        className={`absolute inset-x-0 top-14 z-50 overflow-clip border-b border-edge/[0.08] bg-surface transition-[opacity,transform] duration-200 motion-reduce:transition-none lg:hidden ${
          menu ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none -translate-y-1.5 opacity-0"
        }`}
      >
        <nav aria-label="Mobile" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain px-4 pb-6 pt-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenu(false)}
              aria-current={item.match(pathname) ? "page" : undefined}
              className={`flex h-12 items-center justify-between border-b border-edge/[0.06] text-[16px] text-ink ${FOCUS}`}
            >
              {item.label}
              <ArrowRight className="size-4 text-ink-8" aria-hidden="true" />
            </Link>
          ))}
          <div className="flex h-14 items-center justify-between border-b border-edge/[0.06]">
            <span className="text-[15px] text-ink-4">Theme</span>
            <ThemeSwitch />
          </div>
          <div className="mt-5 flex flex-col gap-2">
            {signedIn ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMenu(false)}
                  className={`${PRIMARY_PLAIN_SM} h-11! w-full text-[15px]!`}
                >
                  Open documents
                </Link>
                <Link
                  href="/credits"
                  onClick={() => setMenu(false)}
                  className={`${SECONDARY_SM} h-11! w-full text-[15px]!`}
                >
                  Pages · {credits ?? 0} left
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/pricing"
                  onClick={() => setMenu(false)}
                  className={`${PRIMARY_PLAIN_SM} h-11! w-full text-[15px]!`}
                >
                  Buy pages
                </Link>
                <Link
                  href="/sign-in"
                  onClick={() => setMenu(false)}
                  className={`${SECONDARY_SM} h-11! w-full text-[15px]!`}
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
