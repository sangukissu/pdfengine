"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { BODY, FOCUS, H2, H3, PLATE, RAISED } from "@/components/app/ui";
import type { GuideCategory } from "@/data/seo/types";

export interface GuideDirectoryItem {
  slug: string;
  path: string;
  category: GuideCategory;
  readingTime: string;
  standards: readonly string[];
  title: string;
  metaDescription: string;
}

const CATEGORY_ORDER: readonly { key: GuideCategory; intro: string }[] = [
  {
    key: "Compliance & Regulations",
    intro: "Exact deadlines, legal exemptions, and technical standards behind U.S., Canadian, and EU accessibility rules.",
  },
  {
    key: "State Laws & Verticals",
    intro: "State-specific statutes (Colorado HB21-1110, California AB 434, Texas 1 TAC 206/213) plus K-12, nonprofit, and court playbooks.",
  },
  {
    key: "Authoring Tools & Formats",
    intro: "Step-by-step export checklists for Word, Google Docs, InDesign, Excel, PowerPoint, and Canva—grounded in real 2026 audit data.",
  },
  {
    key: "Higher Ed & LMS",
    intro: "Practical workflows for faculty, instructional designers, and disability services teams fixing course PDFs.",
  },
  {
    key: "Local Government & CMS",
    intro: "Weekly board packets, CivicPlus portals, library districts, WordPress, and Drupal workflows without vendor lock-in.",
  },
];

export function GuidesDirectory({ items }: { items: readonly GuideDirectoryItem[] }) {
  const [selected, setSelected] = useState<"All" | GuideCategory>("All");

  const visibleCategories = useMemo(() => {
    const groups = selected === "All" ? CATEGORY_ORDER : CATEGORY_ORDER.filter((c) => c.key === selected);
    return groups
      .map((g) => ({
        ...g,
        guides: items.filter((item) => item.category === g.key),
      }))
      .filter((g) => g.guides.length > 0);
  }, [items, selected]);

  return (
    <div className="flex flex-col gap-12">
      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter guides by topic">
        <button
          type="button"
          onClick={() => setSelected("All")}
          aria-pressed={selected === "All"}
          className={`touch-target relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${FOCUS} ${
            selected === "All"
              ? "bg-primary text-primary-foreground"
              : "border border-edge/[0.1] bg-surface-2 text-ink-4 hover:text-ink"
          }`}
        >
          All {items.length} guides
        </button>
        {CATEGORY_ORDER.map(({ key }) => {
          const count = items.filter((i) => i.category === key).length;
          const active = selected === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={active}
              className={`touch-target relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${FOCUS} ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "border border-edge/[0.1] bg-surface-2 text-ink-4 hover:text-ink"
              }`}
            >
              {key} ({count})
            </button>
          );
        })}
      </div>

      {/* Grouped cards */}
      <div className="flex flex-col gap-14">
        {visibleCategories.map(({ key, intro, guides }) => (
          <section key={key} aria-labelledby={`cat-${key}`}>
            <h2 id={`cat-${key}`} className={H2}>
              {key}
            </h2>
            <p className={`mt-2 max-w-[44rem] ${BODY}`}>{intro}</p>
            <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
              <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-3">
                {guides.map((guide) => (
                  <li key={guide.slug} className="min-w-0">
                    <Link
                      href={guide.path}
                      className={`${RAISED} group flex h-full min-w-0 flex-col p-5 transition-colors hover:bg-surface-2 sm:p-6 [overflow-wrap:anywhere] ${FOCUS}`}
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
        ))}
      </div>
    </div>
  );
}
