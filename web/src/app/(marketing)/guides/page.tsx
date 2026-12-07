import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import {
  CORE_TOOL_LIST,
  GUIDE_LIST,
  SEO_UPDATED_LABEL,
  type GuideCategory,
} from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, ConversionBand, JsonLd } from "@/components/seo/seo-primitives";
import {
  BODY,
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H2,
  H3,
  INLINE_LINK,
  LEAD,
  PLATE,
  RAISED,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/guides";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "PDF Accessibility Guides: ADA Title II, Section 508, Canvas & CMS",
  description:
    "In-depth PDF accessibility playbooks covering ADA Title II (2027/2028), Section 508, EAA, AODA, PDF/UA-1 vs. WCAG, Canvas Ally, Blackboard, WordPress, Drupal, CivicPlus, and Canva.",
  keywords: [
    "pdf accessibility guides",
    "ada title ii pdf guide",
    "section 508 pdf guide",
    "canvas pdf accessibility",
    "wcag pdf workflows",
  ],
});

const CATEGORY_ORDER: readonly { key: GuideCategory; intro: string }[] = [
  {
    key: "Compliance & Regulations",
    intro: "Exact deadlines, legal exemptions, and technical standards behind U.S., Canadian, and EU accessibility rules.",
  },
  {
    key: "Higher Ed & LMS",
    intro: "Practical workflows for faculty, instructional designers, and disability services teams fixing course PDFs.",
  },
  {
    key: "Local Government & CMS",
    intro: "Weekly board packets, CivicPlus portals, library districts, WordPress, and Drupal workflows without vendor lock-in.",
  },
  {
    key: "Document Formats",
    intro: "Fixing tricky exports from PowerPoint Print-to-PDF and Canva outlined vector flyers.",
  },
];

export default function GuidesHubPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      {/* Header */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Accessibility resource library · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF accessibility guides.
            <span className="text-ink-6"> Built for real workflows and real deadlines.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            Sixteen practical playbooks covering ADA Title II, Section 508, the European Accessibility Act, AODA, LMS
            platforms, municipal CMS portals, and challenging document formats—plus our{" "}
            <Link href="/errors" className={INLINE_LINK}>
              10-error PDF/UA troubleshooting encyclopedia
            </Link>{" "}
            and{" "}
            <Link href="/pdf-remediation-cost-calculator" className={INLINE_LINK}>
              cost calculator
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Core Tools Strip */}
      <section aria-labelledby="core-tools-h" className={SITE_COLUMN}>
        <h2 id="core-tools-h" className={H2}>
          Core tools &amp; calculators
        </h2>
        <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
          <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-5">
            {CORE_TOOL_LIST.map((tool) => (
              <li key={tool.slug}>
                <Link
                  href={tool.path}
                  className={`${RAISED} group flex h-full flex-col justify-between p-4 transition-colors hover:bg-surface-2 ${FOCUS}`}
                >
                  <div>
                    <p className="text-[12px] font-medium text-primary-text">{tool.eyebrow}</p>
                    <h3 className="mt-1.5 text-[15px] font-medium leading-[1.35] text-ink">{tool.title}</h3>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13px] text-ink-5 group-hover:text-ink">
                    Open
                    <ArrowRightIcon size={14} />
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/pdf-remediation-cost-calculator"
                className={`${RAISED} group flex h-full flex-col justify-between p-4 transition-colors hover:bg-surface-2 ${FOCUS}`}
              >
                <div>
                  <p className="text-[12px] font-medium text-primary-text">Budgeting tool</p>
                  <h3 className="mt-1.5 text-[15px] font-medium leading-[1.35] text-ink">
                    PDF Remediation Cost Calculator
                  </h3>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-[13px] text-ink-5 group-hover:text-ink">
                  Calculate
                  <ArrowRightIcon size={14} />
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* Guides grouped by category */}
      <div className={`${SITE_COLUMN} flex flex-col gap-14`}>
        {CATEGORY_ORDER.map(({ key, intro }) => {
          const items = GUIDE_LIST.filter((g) => g.category === key);
          return (
            <section key={key} aria-labelledby={`cat-${key}`}>
              <h2 id={`cat-${key}`} className={H2}>
                {key}
              </h2>
              <p className={`mt-2 max-w-[44rem] ${BODY}`}>{intro}</p>
              <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
                <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-3">
                  {items.map((guide) => (
                    <li key={guide.slug}>
                      <Link
                        href={guide.path}
                        className={`${RAISED} group flex h-full flex-col p-5 transition-colors hover:bg-surface-2 sm:p-6 ${FOCUS}`}
                      >
                        <p className="text-[12px] text-ink-6">
                          {guide.readingTime} · {guide.standards.slice(0, 2).join(" · ")}
                        </p>
                        <h3 className={`mt-2 ${H3}`}>{guide.title}</h3>
                        <p className="mt-2 flex-1 text-[14px] leading-[1.55] text-ink-5">{guide.metaDescription}</p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                          Read guide
                          <ArrowRightIcon
                            size={14}
                            className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>

      <ConversionBand
        spec={{
          eyebrow: "Turn guidance into finished files",
          heading: "Start with one PDF—first full audit included.",
          headingAside: "$0.50 a page to fix.",
          body: "Rebuild scanned and failing PDFs into zero-error PDF/UA-1 documents and WCAG 2.1 AA web pages with side-by-side Review Studio.",
          primaryLabel: "Get started",
          secondaryHref: "/errors",
          secondaryLabel: "Browse PDF/UA error fixes",
        }}
      />
    </div>
  );
}
