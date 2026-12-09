export const SEO_LAST_UPDATED = "2026-12-07";
export const SEO_UPDATED_LABEL = "Updated December 2026";

export interface SeoFaq {
  q: string;
  a: string;
}

export interface SeoLink {
  href: string;
  label: string;
  note?: string;
}

export interface SeoTable {
  caption?: string;
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface SeoStep {
  title: string;
  detail: string;
}

export interface SeoCallout {
  tone: "neutral" | "warn" | "good";
  title: string;
  body: string;
}

export interface SeoSection {
  id: string;
  heading: string;
  /** First 1-2 sentences directly answering the heading (BLUF for humans & AI search). */
  summary: string;
  paragraphs?: readonly string[];
  bullets?: readonly string[];
  steps?: readonly SeoStep[];
  table?: SeoTable;
  callout?: SeoCallout;
}

export interface SeoKeyFact {
  label: string;
  value: string;
  note?: string;
}

export interface ConversionBannerSpec {
  eyebrow: string;
  heading: string;
  headingAside?: string;
  body: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

export type CoreVisualKind =
  | "checker-sample"
  | "html-outputs"
  | "ally-matrix"
  | "form-triage";

export interface CorePageSpec {
  slug: string;
  path: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: readonly string[];
  eyebrow: string;
  h1: string;
  h1Aside?: string;
  intro: string;
  updatedAt: string;
  keyFacts: readonly SeoKeyFact[];
  visualKind: CoreVisualKind;
  sections: readonly SeoSection[];
  scopeDisclosure: {
    handlesWell: readonly string[];
    upfrontLimits: readonly string[];
  };
  howToTitle?: string;
  howToSteps?: readonly SeoStep[];
  faqs: readonly SeoFaq[];
  relatedLinks: readonly SeoLink[];
}

export interface ComparisonRow {
  criterion: string;
  competitor: string;
  pdftoua: string;
}

export interface CostScenario {
  scenario: string;
  competitorCost: string;
  pdftouaCost: string;
  note: string;
}

export interface AlternativePageSpec {
  slug: string;
  path: string;
  competitorName: string;
  competitorCategory: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: readonly string[];
  eyebrow: string;
  h1: string;
  h1Aside?: string;
  intro: string;
  updatedAt: string;
  verdictSummary: string;
  comparisonRows: readonly ComparisonRow[];
  costScenarios: readonly CostScenario[];
  chooseCompetitorWhen: readonly string[];
  choosePdftouaWhen: readonly string[];
  sections: readonly SeoSection[];
  faqs: readonly SeoFaq[];
  relatedLinks: readonly SeoLink[];
}

export type GuideCategory =
  | "Compliance & Regulations"
  | "State Laws & Verticals"
  | "Higher Ed & LMS"
  | "Local Government & CMS"
  | "Authoring Tools & Formats"
  | "Document Formats";

export interface GuidePageSpec {
  slug: string;
  path: string;
  category: GuideCategory;
  readingTime: string;
  standards: readonly string[];
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: readonly string[];
  eyebrow: string;
  h1: string;
  h1Aside?: string;
  intro: string;
  updatedAt: string;
  takeaways: readonly string[];
  sections: readonly SeoSection[];
  howToTitle?: string;
  howToSteps?: readonly SeoStep[];
  conversion: ConversionBannerSpec;
  faqs: readonly SeoFaq[];
  relatedLinks: readonly SeoLink[];
}

export type ErrorCategory =
  | "Structure & Metadata"
  | "Headings & Reading Order"
  | "Tables & Figures"
  | "Fonts, Links & Forms";

export interface PdfErrorPageSpec {
  slug: string;
  path: string;
  category: ErrorCategory;
  errorLabel: string;
  /** Exact verbatim error strings users copy-paste from PAC 2026, veraPDF, Acrobat, or Ally. */
  exactMessages?: readonly string[];
  metaTitle: string;
  metaDescription: string;
  keywords: readonly string[];
  h1: string;
  h1Aside?: string;
  bluf: string;
  updatedAt: string;
  isoClause: string;
  matterhornCheckpoint: string;
  wcagCriterion: string;
  flaggedBy: readonly string[];
  screenReaderImpact: string;
  /** Plain-English example of what NVDA/JAWS/VoiceOver announces before vs. after fixing. */
  screenReaderBefore?: string;
  screenReaderAfter?: string;
  rootCauses: readonly string[];
  manualFixSourceSteps: readonly SeoStep[];
  manualFixAcrobatSteps: readonly SeoStep[];
  automatedRebuildDetail: string;
  verificationChecklist: readonly string[];
  conversion: ConversionBannerSpec;
  faqs: readonly SeoFaq[];
  relatedLinks: readonly SeoLink[];
}
