import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "./brand";
import { INLINE_LINK } from "./ui";
import "./entry.css";

export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="entry">
      <div className="entry-left">
        <header>
          <BrandLogo />
        </header>
        <div className="entry-body">{children}</div>
        <footer>
          <Link href="/trust" className={INLINE_LINK}>Trust &amp; privacy</Link>
        </footer>
      </div>
      <div className="entry-art" aria-hidden="true" />
    </div>
  );
}
