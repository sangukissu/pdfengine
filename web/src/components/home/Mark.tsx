import type { ReactNode } from "react";
import { ArrowRightIcon, ChevronRightIcon } from "@/components/icons";
import { site } from "./content";

/** The product's logo mark (public/brand). */
export function Mark({ className }: { className?: string }) {
  return (
    <picture className={className} aria-hidden="true">
      <source srcSet="/brand/logo-mark-96.webp" type="image/webp" />
      <img src="/brand/logo-mark-96.png" alt="" width={96} height={96} decoding="async" />
    </picture>
  );
}

/** The main action: one link into the app, a quieter second link, and the free first document in small type. */
export function Cta({ dark = false }: { dark?: boolean }) {
  const h = site.hero;
  return (
    <div className={`cta${dark ? " onink" : ""}`}>
      <Go className="cta-go" href={site.links.upload}>
        {h.cta}
      </Go>
      <a className="cta-more" href={h.more.href}>{h.more.label}</a>
      <p className="cta-note">{h.free}</p>
    </div>
  );
}

/** The site's main button: the orange pill with the round chevron chip (see .go in home.css). */
export function Go({ href, small = false, className = "", children }: { href: string; small?: boolean; className?: string; children: ReactNode }) {
  return (
    <a className={`go${small ? " sm" : ""}${className ? ` ${className}` : ""}`} href={href}>
      {children}
      <span className="go-chip" aria-hidden="true">
        <ChevronRightIcon size={small ? 18 : 20} />
      </span>
    </a>
  );
}

/** The Hairline arrow, for links that go somewhere. */
export function Arrow() {
  return <ArrowRightIcon size={16} aria-hidden="true" />;
}

export function Check({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="currentColor" />
      <path d="m4.7 8.2 2.2 2.2 4.4-4.6" fill="none" stroke="var(--check-tick, #fff)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A section's place in the page: its number in the reading order, set like a stop on the thread, and its name. */
export function Chip({ n, children }: { n: number; children: ReactNode }) {
  return (
    <p className="chip">
      <b aria-hidden="true">{n}</b>
      {children}
    </p>
  );
}

/** Every section opens the same way: the chip, the statement, and an aside that says what's in it. */
export function Head({ n, chip, title, lead, id, children }: { n: number; chip: string; title: string; lead: string; id: string; children?: ReactNode }) {
  return (
    <div className="sh">
      <div>
        <Chip n={n}>{chip}</Chip>
        <h2 className="h2" id={id}>{title}</h2>
      </div>
      <div className="sh-aside">
        <p>{lead}</p>
        {children}
      </div>
    </div>
  );
}
