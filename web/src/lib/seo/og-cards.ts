import { CALCULATOR_TITLE } from "@/data/seo/calculator";
import { site } from "@/components/home/content";
import {
  ALTERNATIVE_LIST,
  CORE_TOOL_LIST,
  GUIDE_LIST,
  PDF_ERROR_LIST,
} from "@/data/seo-pages";
import { ogSectionForPath, type OgSection } from "./metadata";

export interface OgCardSpec {
  path: string;
  title: string;
  section: OgSection;
}

const STATIC_TITLES: ReadonlyArray<readonly [string, string]> = [
  ["/", `${site.hero.title} ${site.hero.outcome}`],
  ["/pricing", "Pricing: 1 free document, packs from $24, Agency $49/mo"],
  ["/examples", "Before & After PDF Examples: Forms, Scans, Syllabi & Agendas"],
  ["/trust", "Trust, Privacy, Security & Subprocessors"],
  ["/vpat", "VPAT 2.5Rev Accessibility Conformance Report (WCAG 2.1 AA)"],
  ["/terms", "Terms of Service — Acceptable Use, Billing & Boundaries"],
  ["/privacy", "Privacy Policy & Data Processing Terms (DPA)"],
  ["/procurement", "Procurement: P-cards, invoices, POs & data retention"],
  ["/pdf-remediation-cost-calculator", CALCULATOR_TITLE],
  ["/research/2026-public-pdf-accessibility-study", "2026 State of Public PDF Accessibility: 100 Real PDFs Audited"],
  ["/alternatives", "PDF Accessibility Remediation Software Compared (2026)"],
  ["/guides", "25 PDF Accessibility Guides: Agencies, Towns, Canvas & HHS 504"],
  ["/pdf-accessibility-errors", "30 Common PDF Accessibility Errors & Fixes (PAC 2026 & Acrobat)"],
];

const OG_CARD_MAP: ReadonlyMap<string, OgCardSpec> = (() => {
  const map = new Map<string, OgCardSpec>();
  const register = (path: string, title: string) => {
    map.set(path, { path, title, section: ogSectionForPath(path) });
  };

  for (const [path, title] of STATIC_TITLES) register(path, title);
  for (const p of CORE_TOOL_LIST) register(p.path, p.metaTitle);
  for (const p of ALTERNATIVE_LIST) register(p.path, p.metaTitle);
  for (const p of GUIDE_LIST) register(p.path, p.metaTitle);
  for (const p of PDF_ERROR_LIST) register(p.path, p.metaTitle);
  return map;
})();

/**
 * Strict route allowlist for /og: only real published routes render cards.
 * Rejects arbitrary query text (prevents brand spoofing and cache-busting CPU DoS).
 */
export function lookupOgCard(rawPath: string | null): OgCardSpec | null {
  if (rawPath === null || rawPath === "" || rawPath === "/") {
    return OG_CARD_MAP.get("/") ?? null;
  }
  const clean = rawPath.trim().replace(/\/+$/, "");
  return OG_CARD_MAP.get(clean) ?? null;
}
