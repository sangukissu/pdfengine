import "@/components/home/home.css";
import { FooterPanel } from "@/components/home/Footer";
import { Island } from "@/components/home/Island";

/*
 * Every public page wears the home page's chrome: the island nav on top and the footer on its dark panel below, so
 * moving between the home, pricing and the guides feels like one site. Both are scoped to .hp parts, so the home's
 * tokens reach only them, never the page between. Public pages are always light (lib/ui/theme.ts).
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink-4">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="hp hp-part">
        <Island />
      </div>
      {/* room for the fixed island (16px from the top, 52px tall) */}
      <main id="main-content" tabIndex={-1} className="flex-1 pt-[76px] outline-none">
        {children}
      </main>
      <div className="hp hp-part">
        <FooterPanel />
      </div>
    </div>
  );
}
