import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "./brand";
import { INLINE_LINK } from "./ui";
import "./entry.css";

export function EntryLayout({ children, guest = false }: { children: ReactNode; guest?: boolean }) {
  return (
    <div className="entry">
      <div className="entry-left">
        <header>
          <BrandLogo />
        </header>
        <div className="entry-body">{children}</div>
        <footer>
          {guest ? (
            <Link href="/sign-in?next=%2Ffix" className={INLINE_LINK}>Sign in to your account</Link>
          ) : (
            <Link href="/fix" className={INLINE_LINK}>Check a PDF without signing in</Link>
          )}
          <Link href="/trust" className={INLINE_LINK}>Trust &amp; privacy</Link>
        </footer>
      </div>
      <div className="entry-art" aria-hidden="true" />
    </div>
  );
}
