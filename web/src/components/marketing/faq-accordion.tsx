"use client";

import { useState, type ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons";
import { FOCUS, PLATE } from "@/components/app/ui";

export interface FaqItem {
  q: string;
  /** The short answer, in ink, before the detail. */
  lead?: string;
  a: ReactNode;
}

export function FaqAccordion({ items, idPrefix = "faq" }: { items: readonly FaqItem[]; idPrefix?: string }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div
            key={item.q}
            className={`plate-corners-sm transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none ${
              isOpen ? "bg-surface shadow-[var(--plate-ring)]" : ""
            }`}
          >
            <h3>
              <button
                type="button"
                id={`${idPrefix}-q-${i}`}
                aria-expanded={isOpen}
                aria-controls={`${idPrefix}-a-${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
                className={`plate-corners-sm group flex w-full items-center justify-between gap-5 px-4 py-4 text-left text-[15.5px] font-medium tracking-[-0.01em] text-ink transition-colors duration-150 sm:px-5 ${FOCUS} ${
                  isOpen ? "" : "hover:bg-edge/[0.035]"
                }`}
              >
                <span>{item.q}</span>
                <ChevronDownIcon
                  size={16}
                  className={`size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
                    isOpen ? "rotate-180 text-ink" : "text-ink-7 group-hover:text-ink-4"
                  }`}
                />
              </button>
            </h3>
            <div
              id={`${idPrefix}-a-${i}`}
              role="region"
              aria-labelledby={`${idPrefix}-q-${i}`}
              inert={!isOpen}
              className={`grid overflow-clip transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="min-h-0 overflow-clip">
                <div
                  className={`px-4 pb-5 pr-10 text-[14.5px] leading-[1.65] text-ink-5 transition-opacity duration-200 motion-reduce:transition-none sm:px-5 sm:pr-12 ${
                    isOpen ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {item.lead ? <span className="text-ink">{item.lead} </span> : null}
                  {item.a}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

