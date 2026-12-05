"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Stops the seal's slow turn while the hero is off screen, by marking the hero `data-paused`. */
export function SealPause({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const hero = el?.closest(".hero-seal");
    if (!el || !hero) return;
    const io = new IntersectionObserver(([entry]) => hero.toggleAttribute("data-paused", !entry?.isIntersecting));
    io.observe(el.querySelector(".seal") ?? el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
