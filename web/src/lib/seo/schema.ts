import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, SUPPORT_EMAIL, absoluteUrl } from "@/data/site";
import { AGENCY_SUBSCRIPTION, PACKS } from "@/data/plans";
import { ogImageUrl } from "./metadata";

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqSchemaItem {
  q: string;
  a: string;
}

export interface HowToSchemaStep {
  name: string;
  text: string;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/icons/icon-512.png"),
      width: 512,
      height: 512,
    },
    description: SITE_DESCRIPTION,
    email: SUPPORT_EMAIL,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SUPPORT_EMAIL,
        availableLanguage: ["English"],
      },
    ],
  };
}

export function buildWebsiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/icons/icon-512.png"),
      width: 512,
      height: 512,
    },
    description: SITE_DESCRIPTION,
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function buildSoftwareApplicationSchema(options?: {
  name?: string;
  description?: string;
  path?: string;
  freeChecker?: boolean;
  freeCalculator?: boolean;
  featureList?: readonly string[];
}) {
  if (options?.freeChecker || options?.freeCalculator) {
    return {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: options.name,
      url: absoluteUrl(options.path ?? "/"),
      description: options.description,
      provider: { "@id": `${SITE_URL}/#organization` },
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: options.freeCalculator
        ? ["Page pack cost per page", "Staff time estimates", "Vendor quote comparison"]
        : ["Local PDF accessibility screening", "Batch checks", "CSV inventory export"],
    };
  }
  const lowestPack = PACKS[0];
  const highestPack = PACKS[PACKS.length - 1];
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: options?.name ?? SITE_NAME,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "PDF Accessibility Remediation Software",
    operatingSystem: "Web (Chrome, Safari, Firefox, Edge on macOS, Linux, Windows, Chromebook)",
    url: absoluteUrl(options?.path ?? "/"),
    description: options?.description ?? SITE_DESCRIPTION,
    provider: { "@id": `${SITE_URL}/#organization` },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: "0",
      highPrice: String(highestPack?.priceUsd ?? 899),
      offerCount: PACKS.length + 2,
      offers: [
        {
          "@type": "Offer",
          name: "First document free (up to 5 pages, signed-in account)",
          price: "0",
          priceCurrency: "USD",
          url: absoluteUrl("/pricing"),
        },
        ...(lowestPack
          ? [
              {
                "@type": "Offer",
                name: `${lowestPack.name} — ${lowestPack.pages}-page pack (never expires)`,
                price: String(lowestPack.priceUsd),
                priceCurrency: "USD",
                url: absoluteUrl("/pricing"),
              },
            ]
          : []),
        {
          "@type": "Offer",
          name: `${AGENCY_SUBSCRIPTION.name} (${AGENCY_SUBSCRIPTION.pagesPerMonth} pages/month with rollover)`,
          price: String(AGENCY_SUBSCRIPTION.priceUsd),
          priceCurrency: "USD",
          url: absoluteUrl("/pricing"),
        },
      ],
    },
    ...(options?.featureList && options.featureList.length > 0
      ? { featureList: [...options.featureList] }
      : {
          featureList: [
            "ISO 14289-1 (PDF/UA-1) automated structural rebuild and automated validation",
            "Standalone WCAG 2.1 AA responsive HTML5 web page export",
            "Canvas, Blackboard, WordPress, Drupal, and CivicPlus paste-ready HTML",
            "Fillable PDF/UA-1 form fields and script-free WCAG 2.1 AA HTML5 web forms",
            "Vision OCR for scanned PDFs with two-page spread splitting and deskewing",
            "Side-by-side Review Studio for alt text, headings, tables, and reading order",
          ],
        }),
  };
}

export function buildBreadcrumbSchema(items: readonly BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildFaqSchema(faqs: readonly FaqSchemaItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.a,
      },
    })),
  };
}

export function buildArticleSchema(input: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  articleSection?: string;
  about?: readonly string[];
  kind?: "Article" | "TechArticle";
}) {
  return {
    "@context": "https://schema.org",
    "@type": input.kind ?? "TechArticle",
    headline: input.headline,
    description: input.description,
    image: absoluteUrl(ogImageUrl(input.path)),
    url: absoluteUrl(input.path),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl(input.path),
    },
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: {
      "@type": "Organization",
      name: `${SITE_NAME} Accessibility Engineering`,
      url: SITE_URL,
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
    ...(input.articleSection ? { articleSection: input.articleSection } : {}),
    ...(input.about && input.about.length > 0
      ? {
          about: input.about.map((topic) => ({
            "@type": "Thing",
            name: topic,
          })),
        }
      : {}),
  };
}

export function buildHowToSchema(input: {
  name: string;
  description: string;
  steps: readonly HowToSchemaStep[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    description: input.description,
    step: input.steps.map((step, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function buildDatasetSchema(input: {
  path: string;
  name: string;
  description: string;
  datePublished: string;
  dateModified: string;
  csvPath: string;
  keywords: readonly string[];
  variableMeasured: readonly string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    license: "https://creativecommons.org/licenses/by/4.0/",
    isAccessibleForFree: true,
    creator: { "@id": `${SITE_URL}/#organization` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    keywords: [...input.keywords],
    variableMeasured: [...input.variableMeasured],
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: absoluteUrl(input.csvPath),
        name: "2026 Public PDF Accessibility Study (100-Document Audit CSV)",
      },
    ],
  };
}
