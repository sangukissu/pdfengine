import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  InfoIcon,
  WarningIcon,
} from "@/components/icons";
import type {
  ConversionBannerSpec,
  SeoCallout,
  SeoKeyFact,
  SeoLink,
  SeoSection,
  SeoStep,
  SeoTable,
} from "@/data/seo/types";
import { GET_STARTED_HREF } from "@/data/site";
import { serializeJsonLd, type BreadcrumbItem } from "@/lib/seo/schema";
import {
  ArrowChip,
  BODY,
  EYEBROW,
  FOCUS,
  H2,
  H2_DISPLAY,
  H3,
  INLINE_LINK,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}

export function Breadcrumbs({ items }: { items: readonly BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-6">
      {items.map((item, idx) => {
        const last = idx === items.length - 1;
        return (
          <span key={item.path} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRightIcon size={14} className="text-ink-8" />}
            {last ? (
              <span aria-current="page" className="font-medium text-ink-3">
                {item.name}
              </span>
            ) : (
              <Link href={item.path} className={`touch-target relative inline-flex items-center rounded py-0.5 transition-colors hover:text-ink ${FOCUS}`}>
                {item.name}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function KeyFactsStrip({ facts }: { facts: readonly SeoKeyFact[] }) {
  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <dl className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className={`${RAISED} flex flex-col p-4 sm:p-5`}>
            <dt className="text-[12.5px] text-ink-6">{fact.label}</dt>
            <dd className="mt-1.5 text-[17px] font-medium tracking-[-0.02em] text-ink">{fact.value}</dd>
            {fact.note && <p className="mt-1.5 text-[13px] leading-[1.45] text-ink-5">{fact.note}</p>}
          </div>
        ))}
      </dl>
    </div>
  );
}

export function SeoDataTable({ table }: { table: SeoTable }) {
  return (
    <div className="mt-5 w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-edge/[0.08] bg-surface">
      <div
        className="w-full overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label={table.caption ?? "Comparison table"}
      >
        <table className="w-full min-w-[540px] border-collapse text-left text-[14px] leading-[1.55]">
          {table.caption && (
            <caption className="border-b border-edge/[0.07] bg-surface-2 px-4 py-3 text-left text-[13px] font-medium text-ink-5 sm:px-5">
              {table.caption}
            </caption>
          )}
          <thead>
            <tr className="border-b border-edge/[0.08] bg-surface-2/60">
              {table.headers.map((header) => (
                <th
                  key={header}
                  scope="col"
                  className="px-4 py-3 text-[13px] font-medium text-ink sm:px-5"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-edge/[0.06]">
            {table.rows.map((row, rowIdx) => (
              <tr key={rowIdx} className="align-top transition-colors hover:bg-surface-2/40">
                {row.map((cell, cellIdx) =>
                  cellIdx === 0 ? (
                    <th
                      key={cellIdx}
                      scope="row"
                      className="px-4 py-3.5 font-medium text-ink sm:px-5"
                    >
                      {cell}
                    </th>
                  ) : (
                    <td key={cellIdx} className="px-4 py-3.5 text-ink-4 sm:px-5">
                      {cell}
                    </td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SeoCalloutBox({ callout }: { callout: SeoCallout }) {
  const Icon =
    callout.tone === "warn" ? WarningIcon : callout.tone === "good" ? CircleCheckIcon : InfoIcon;
  const iconColor =
    callout.tone === "warn" ? "text-warn" : callout.tone === "good" ? "text-good" : "text-primary-text";

  return (
    <aside className="mt-6 rounded-2xl border border-edge/[0.08] bg-surface-2 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <Icon size={16} className={`mt-0.5 shrink-0 ${iconColor}`} />
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-ink">{callout.title}</p>
          <p className={`mt-1.5 ${BODY}`}>{callout.body}</p>
        </div>
      </div>
    </aside>
  );
}

export function StepList({ steps }: { steps: readonly SeoStep[] }) {
  return (
    <ol className="mt-5 flex flex-col gap-3">
      {steps.map((step, i) => (
        <li
          key={step.title}
          className="flex items-start gap-3.5 rounded-2xl border border-edge/[0.07] bg-surface-2 p-4 sm:p-5"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-surface text-[12.5px] font-medium tabular-nums text-ink shadow-[var(--plate-ring)]"
          >
            {i + 1}
          </span>
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-medium tracking-[-0.015em] text-ink">{step.title}</h3>
            <p className={`mt-1.5 ${BODY}`}>{step.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function SeoSectionBlock({ section }: { section: SeoSection }) {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-h`} className="min-w-0 scroll-mt-24 [overflow-wrap:anywhere]">
      <h2 id={`${section.id}-h`} className={H2}>
        {section.heading}
      </h2>
      <p className="mt-3 text-pretty text-[15.5px] font-medium leading-[1.6] text-ink-3">
        {section.summary}
      </p>

      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className={`mt-3.5 ${BODY}`}>
          {paragraph}
        </p>
      ))}

      {section.bullets && section.bullets.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5 text-[14.5px] leading-[1.6] text-ink-4">
          {section.bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-[8px] size-1.5 shrink-0 rounded-full bg-primary"
              />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}

      {section.steps && section.steps.length > 0 && <StepList steps={section.steps} />}
      {section.table && <SeoDataTable table={section.table} />}
      {section.callout && <SeoCalloutBox callout={section.callout} />}
    </section>
  );
}

export function OnThisPageToc({
  items,
  ctaNote,
}: {
  items: readonly { id: string; label: string }[];
  ctaNote?: string;
}) {
  return (
    <aside className="lg:sticky lg:top-24">
      <div className="rounded-2xl border border-edge/[0.07] bg-surface-2 p-5">
        <p className={EYEBROW}>On this page</p>
        <nav aria-label="Table of contents" className="mt-3.5">
          <ul className="flex flex-col gap-2 border-l border-edge/[0.1] pl-3.5">
            {items.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`block py-0.5 text-[13.5px] leading-[1.45] text-ink-5 transition-colors hover:text-ink ${FOCUS}`}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-5 border-t border-edge/[0.08] pt-4">
          <p className="text-[13.5px] font-medium text-ink">Ready to check or fix a PDF?</p>
          <p className="mt-1 text-[13px] leading-[1.5] text-ink-6">
            {ctaNote ?? "Your first complete document (up to 5 pages) is free. Non-expiring packs start at $24."}
          </p>
          <div className="mt-3.5 flex flex-col gap-2">
            <Link href={GET_STARTED_HREF} className={`${PRIMARY} w-full justify-between!`}>
              Get started
              <ArrowChip />
            </Link>
            <Link href="/pricing" className={`text-center text-[13px] ${INLINE_LINK}`}>
              See page packs ($24–$899)
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}

export function ConversionBand({ spec }: { spec: ConversionBannerSpec }) {
  return (
    <section aria-label="Get started with PDFtoUA" className={SITE_COLUMN}>
      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <div className={`${RAISED} flex flex-col items-start justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-center`}>
          <div className="min-w-0 max-w-[38rem]">
            <p className={EYEBROW}>{spec.eyebrow}</p>
            <h2 className={`mt-2 ${H2_DISPLAY}`}>
              {spec.heading}
              {spec.headingAside && <span className="text-ink-6"> {spec.headingAside}</span>}
            </h2>
            <p className={`mt-3 ${BODY}`}>{spec.body}</p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              {spec.primaryLabel ?? "Get started"}
              <ArrowChip />
            </Link>
            {spec.secondaryHref && spec.secondaryLabel && (
              <Link href={spec.secondaryHref} className={SECONDARY}>
                {spec.secondaryLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function RelatedResourcesGrid({
  title = "Related guides & tools",
  links,
}: {
  title?: string;
  links: readonly SeoLink[];
}) {
  return (
    <section aria-labelledby="related-resources-heading" className={SITE_COLUMN}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="related-resources-heading" className={H2}>
          {title}
        </h2>
        <Link href="/guides" className={`touch-target relative shrink-0 text-[13.5px] ${INLINE_LINK}`}>
          All guides
        </Link>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((item) => (
          <li key={item.href} className="min-w-0">
            <Link
              href={item.href}
              className={`group flex h-full items-center justify-between gap-4 rounded-2xl border border-edge/[0.08] bg-surface-2 p-5 transition-colors hover:bg-surface-3 ${FOCUS}`}
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-ink">{item.label}</span>
                {item.note && <span className="mt-1 block text-[13.5px] leading-[1.45] text-ink-6">{item.note}</span>}
              </span>
              <ArrowRightIcon
                size={16}
                className="shrink-0 text-ink-6 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TwoColumnDecisionPlate({
  leftTitle,
  leftItems,
  rightTitle,
  rightItems,
  leftTone = "neutral",
  rightTone = "good",
}: {
  leftTitle: string;
  leftItems: readonly string[];
  rightTitle: string;
  rightItems: readonly string[];
  leftTone?: "neutral" | "warn";
  rightTone?: "good" | "neutral";
}) {
  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="grid gap-1.5 sm:gap-2 md:grid-cols-2">
        <article className={`${RAISED} min-w-0 p-5 sm:p-6`}>
          <h3 className={H3}>{leftTitle}</h3>
          <ul className="mt-4 flex flex-col gap-3 text-[14.5px] leading-[1.55] text-ink-4">
            {leftItems.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                {leftTone === "warn" ? (
                  <WarningIcon size={16} className="mt-1 shrink-0 text-warn" />
                ) : (
                  <span aria-hidden="true" className="mt-[8px] size-1.5 shrink-0 rounded-full bg-ink-6" />
                )}
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className={`${RAISED} min-w-0 p-5 sm:p-6`}>
          <h3 className={H3}>{rightTitle}</h3>
          <ul className="mt-4 flex flex-col gap-3 text-[14.5px] leading-[1.55] text-ink-3">
            {rightItems.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                {rightTone === "good" ? (
                  <CheckIcon size={16} className="mt-1 shrink-0 text-good" />
                ) : (
                  <span aria-hidden="true" className="mt-[8px] size-1.5 shrink-0 rounded-full bg-primary" />
                )}
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </div>
  );
}
