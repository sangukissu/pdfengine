"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { H2_DISPLAY, LEAD, MoreLink } from "@/components/app/ui";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia(REDUCED_QUERY).matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.96) return;
    el.dataset.reveal = "wait";

    const show = () => {
      el.dataset.reveal = "in";
      io.disconnect();
      window.removeEventListener("scroll", check);
    };

    const check = () => {
      if (el.getBoundingClientRect().top <= window.innerHeight + 80) show();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 80) {
          show();
        }
      },
      { threshold: 0, rootMargin: "0px 0px 100px 0px" }
    );

    io.observe(el);
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", check);
    };
  }, []);
  return ref;
}

export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "p" | "ul" | "ol" | "li" | "article" | "section";
}) {
  const ref = useReveal<HTMLElement>();
  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={`plate-reveal ${className}`}
      style={{ "--delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

export function SectionTitle({
  id,
  title,
  className = "",
}: {
  id?: string;
  title: readonly [string, string];
  className?: string;
}) {
  const ref = useReveal<HTMLHeadingElement>();
  return (
    <h2 ref={ref} id={id} className={`plate-reveal ${H2_DISPLAY} ${className}`}>
      {title[0]} <span className="text-ink-6">{title[1]}</span>
    </h2>
  );
}

export function SectionHead({
  id,
  title,
  lead,
  action,
  align = "center",
}: {
  id: string;
  title: readonly [string, string];
  lead?: ReactNode;
  action?: { href: string; label: string };
  align?: "center" | "left";
}) {
  const centered = align === "center";
  return (
    <header
      className={
        centered
          ? "mx-auto flex max-w-[42rem] flex-col items-center text-center"
          : "flex max-w-[42rem] flex-col items-start text-left"
      }
    >
      <SectionTitle id={`${id}-title`} title={title} />
      {lead && (
        <Reveal as="p" delay={70} className={`mt-4 max-w-[36rem] ${LEAD}`}>
          {lead}
        </Reveal>
      )}
      {action && (
        <Reveal delay={130} className="mt-4">
          <MoreLink href={action.href}>{action.label}</MoreLink>
        </Reveal>
      )}
    </header>
  );
}
