import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { SITE_NAME } from "@/data/site";
import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { ensureWallet } from "@/lib/accounts/credits";

export async function SiteHeader() {
  const session = await getSession();
  let credits: number | null = null;

  if (session) {
    const bindings = await getBindings();
    if (bindings) {
      const wallet = await ensureWallet(bindings.db, session.user.id);
      credits = wallet.pageCredits;
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-950"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>{SITE_NAME}</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 text-sm font-medium text-slate-700 md:flex">
          <Link href="/free-pdf-accessibility-checker" className="hover:text-slate-950">
            Free Checker
          </Link>
          <Link href="/canvas-ally-pdf-fixer" className="hover:text-slate-950">
            Canvas Ally Fixer
          </Link>
          <Link href="/pdf-to-accessible-html" className="hover:text-slate-950">
            PDF to HTML
          </Link>
          <Link href="/pricing" className="hover:text-slate-950">
            Pricing
          </Link>
          <Link href="/guides/ada-title-ii-april-2027-checklist" className="hover:text-slate-950">
            ADA 2027 Guide
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          {session ? (
            <>
              <Link
                href="/pricing"
                className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                {credits ?? 0} page credits
              </Link>
              <Link
                href="/dashboard"
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="text-sm font-semibold text-slate-700 hover:text-slate-950"
              >
                Sign in
              </Link>
              <Link
                href="/pricing"
                className="rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Get Page Credits
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
