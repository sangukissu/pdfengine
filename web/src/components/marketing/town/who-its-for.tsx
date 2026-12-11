"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import { FileCheckIcon, FileCodeIcon, GlobeIcon, SquarePenIcon, type IconProps } from "@/components/icons";
import {
  INLINE_LINK,
  MoreLink,
  PLATE,
  RAISED,
  SEGMENT,
  SEGMENT_OFF,
  SEGMENT_ON,
  SEGMENTS,
  SITE_COLUMN,
} from "@/components/app/ui";
import { SectionHead } from "../reveal";
type TownView = "hall" | "school" | "clinic" | "town";

/** Where each place sits in the painting: [centre x, centre y, part of the painting's width shown]. */
const FOCUS: Record<TownView, readonly [number, number, number]> = {
  hall: [0.53, 0.56, 0.32],
  school: [0.8, 0.57, 0.39],
  clinic: [0.31, 0.63, 0.34],
  town: [0.5, 0.5, 0.94],
};

/**
 * The painting, framed on one place: day in light, dusk in dark. The picture is sized by the part of the
 * width to show, or by the bay's height when that is larger, and centred on the place.
 */
function Painting({ view }: { view: TownView }) {
  const [x, y, w] = FOCUS[view];
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden [container-type:size]">
      <div
        className="absolute left-1/2 top-1/2 aspect-[1664/943] bg-[url(/town/town-day-1664.webp)] bg-cover dark:bg-[url(/town/town-dusk-1664.webp)]"
        style={{
          width: `max(${100 / w}cqw, ${(1664 / 943) * 100}cqh)`,
          transform: `translate(-${x * 100}%, -${y * 100}%)`,
        }}
      />
    </div>
  );
}

type Output = { file: string; what: string; icon: ComponentType<IconProps> };

const PDF: Output = { file: "accessible.pdf", what: "PDF/UA-1, passes all 87 automated checks", icon: FileCheckIcon };
const PAGE: Output = { file: "accessible.html", what: "WCAG 2.1 AA web page that reflows on a phone", icon: GlobeIcon };

const PLACES: {
  id: TownView;
  tab: string;
  heading: string;
  body: string;
  outputs: Output[];
  guide: { href: string; label: string };
}[] = [
  {
    id: "hall",
    tab: "Town hall",
    heading: "Agendas, minutes and public notices.",
    body: "Post the council packet as a web page residents can read on a phone, with an accessible PDF beside it.",
    outputs: [PAGE, PDF],
    guide: { href: "/guides/municipal-board-agendas", label: "Guide for agendas and minutes" },
  },
  {
    id: "school",
    tab: "College",
    heading: "Syllabi, handouts and scanned chapters.",
    body: "Scanned pages come back as real, searchable text, with a course page you paste straight into Canvas.",
    outputs: [
      { file: "canvas-snippet.html", what: "Pastes into a Canvas page and takes its styles", icon: FileCodeIcon },
      PDF,
      PAGE,
    ],
    guide: { href: "/canvas-ally-pdf-fixer", label: "Fix red Canvas Ally scores" },
  },
  {
    id: "clinic",
    tab: "Clinic",
    heading: "Care guides and blank intake forms.",
    body: "Forms come back fillable by keyboard, plus a web form patients can fill in on a phone. Blank templates only, never patient records.",
    outputs: [
      { file: "web-form.html", what: "Script-free web form with spoken labels", icon: SquarePenIcon },
      { file: "accessible.pdf", what: "PDF/UA-1 with keyboard-fillable fields", icon: FileCheckIcon },
      PAGE,
    ],
    guide: { href: "/accessible-pdf-forms", label: "Accessible PDF forms" },
  },
  {
    id: "town",
    tab: "Agencies",
    heading: "Every client's PDFs, on their own site.",
    body: "Clean HTML that takes on the site's own styles in WordPress, Drupal or CivicPlus. 200 pages a month on the $49 Agency plan.",
    outputs: [
      { file: "canvas-snippet.html", what: "Body HTML for any CMS, no style overrides", icon: FileCodeIcon },
      PAGE,
      PDF,
    ],
    guide: { href: "/guides/web-agency-pdf-remediation", label: "Guide for web agencies" },
  },
];

/**
 * Who it's for, as one object: the town from the hero, close up on the building that publishes each kind of
 * PDF, written in that document and fixing itself again on every switch. Beside it, the files that come back.
 */
export function WhoItsFor() {
  const [active, setActive] = useState(0);
  const place = PLACES[active];

  return (
    <section id="who" aria-labelledby="who-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="who"
        title={["Built for the documents", "you post every week."]}
        lead="Town agendas, course syllabi, clinic forms and client PDFs. Pick yours to see what comes back."
      />

      <div className={`${PLATE} mt-9 p-1.5 sm:mt-11 sm:p-2`}>
        <div className="flex justify-center px-2 pb-2.5 pt-1.5 sm:justify-start sm:px-3 sm:pb-3 sm:pt-2">
          <div role="tablist" aria-label="Who publishes it" className={`${SEGMENTS} max-w-full overflow-x-auto`}>
            {PLACES.map((p, i) => (
              <button
                key={p.id}
                id={`who-tab-${p.id}`}
                type="button"
                role="tab"
                aria-selected={active === i}
                aria-controls="who-panel"
                onClick={() => setActive(i)}
                className={`${SEGMENT} ${active === i ? SEGMENT_ON : SEGMENT_OFF}`}
              >
                {p.tab}
              </button>
            ))}
          </div>
        </div>

        <div
          id="who-panel"
          role="tabpanel"
          aria-labelledby={`who-tab-${place.id}`}
          className="grid gap-1.5 sm:gap-2 lg:grid-cols-[1.3fr_1fr]"
        >
          <div className={`${RAISED} relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-[440px]`}>
            <Painting view={place.id} />
          </div>

          <div className="flex flex-col p-4 sm:p-6">
            <h3 className="text-balance text-[22px] font-medium leading-[1.2] tracking-[-0.025em] text-ink sm:text-[26px]">
              {place.heading}
            </h3>
            <p className="mt-3 text-pretty text-[15px] leading-[1.6] text-ink-5">{place.body}</p>

            <p className="mt-6 text-[13px] font-medium text-ink-6">What comes back</p>
            <ul className={`${RAISED} mt-2.5 divide-y divide-edge/[0.07]`}>
              {place.outputs.map(({ file, what, icon: Icon }) => (
                <li key={file + what} className="flex items-start gap-3 px-4 py-3">
                  <Icon size={16} className="mt-[3px] size-4 shrink-0 text-primary-text" />
                  <span className="min-w-0">
                    <span className="block font-mono text-[13px] text-ink">{file}</span>
                    <span className="mt-0.5 block text-[13.5px] leading-[1.45] text-ink-6">{what}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-auto pt-5">
              <MoreLink href={place.guide.href} className="-ml-3">
                {place.guide.label}
              </MoreLink>
            </div>
          </div>
        </div>
      </div>

      <p className="mx-auto mt-5 max-w-[46rem] text-pretty text-center text-[13.5px] leading-[1.55] text-ink-6">
        Not a fit for signed contracts, court and tax forms, or print brochures whose exact layout can&apos;t change. You
        see that when you add the file, before you spend a page.{" "}
        <Link href="/examples" className={INLINE_LINK}>
          See real before and after files
        </Link>
        .
      </p>
    </section>
  );
}
