import {
  CircleCheckIcon,
  CircleXIcon,
  FileCodeIcon,
  FileIcon,
  LayersIcon,
  SquarePenIcon,
} from "@/components/icons";
import type { CoreVisualKind } from "@/data/seo/types";
import { PLATE, RAISED } from "@/components/app/ui";
import { SampleCheckerReport } from "./sample-checker-report";

const HTML_DELIVERABLES = [
  {
    icon: FileCodeIcon,
    file: "page.html",
    title: "Standalone HTML page",
    points: [
      "Skip link, semantic landmarks & strict H1–H6 headings",
      "320px responsive reflow and scrollable tables",
      "MathML for supported equations",
      "Zero third-party scripts or hosted viewer dependencies",
    ],
  },
  {
    icon: LayersIcon,
    file: "canvas.html",
    title: "CMS & LMS Paste-Ready Snippet",
    points: [
      "Clean semantic body markup for Canvas, Blackboard, WordPress & Drupal",
      "Inherits your own theme CSS with zero div-soup overrides",
      "Clean headings, lists, links, footnotes & scoped tables",
      "One-click Copy for Canvas directly from Review Studio",
    ],
  },
  {
    icon: FileIcon,
    file: "accessible.pdf",
    title: "PDF with automated validation",
    points: [
      "Verified to 0 failed ISO 14289-1 structural checks before download",
      "Embedded Unicode fonts, bookmarks & logical tag tree",
      "Interactive fillable <Form> widgets when source is a form",
      "Always paired alongside HTML for printing and public records",
    ],
  },
  {
    icon: SquarePenIcon,
    file: "web-form.html",
    title: "Script-Free HTML5 Web Form (Forms)",
    points: [
      "Native <input>, <select>, <textarea>, <fieldset> & <legend>",
      "Explicit <label for>, required states & format hints",
      ">= 7.2:1 control borders & 3px keyboard focus outlines",
      "Ready to wire to any municipal or university form handler",
    ],
  },
];

const ALLY_CHECKS = [
  {
    "check": "Scanned page",
    "whyQuickFixStalls": "Text recognition can miss words",
    "a11yFix": "Compare names and dates with the source"
  },
  {
    "check": "Untagged PDF",
    "whyQuickFixStalls": "Visual order can differ from speech",
    "a11yFix": "Navigate the heading list"
  },
  {
    "check": "Table headers",
    "whyQuickFixStalls": "Labels can lose their associations",
    "a11yFix": "Read a value with its header"
  },
  {
    "check": "Image description",
    "whyQuickFixStalls": "Text can omit the purpose",
    "a11yFix": "Compare the description with the lesson"
  },
  {
    "check": "Low contrast",
    "whyQuickFixStalls": "Images can retain faint text",
    "a11yFix": "Measure contrast in the final version"
  }
];

const FORM_TIERS = [
  {
    status: "good" as const,
    label: "Supported · Full Dual Output",
    title: "Internal, University, HR & Municipal Forms",
    detail:
      "Flat printed blanks (Name: ______) and untagged AcroForms may be rebuilt as a keyboard-fillable PDF/UA-1 (<Form>, /TU, /Tabs /S) and a standalone HTML5 web form.",
  },
  {
    status: "warn" as const,
    label: "Pre-Payment Disclosure",
    title: "Statutory Court, IRS & OMB Locked-Geometry Forms",
    detail:
      "Reflow changes exact (x, y) box positions. Publish our accessible web-form.html alongside the agency's official PDF rather than filing a reflowed PDF where rules lock box coordinates.",
  },
  {
    status: "bad" as const,
    label: "Check before conversion",
    title: "Dynamic Adobe LiveCycle XFA Forms",
    detail:
      "Deprecated proprietary XML scripts cannot open reliably outside Adobe Reader. Ask the issuer for a supported alternative.",
  },
];

export function CorePageVisual({ kind }: { kind: CoreVisualKind }) {
  if (kind === "checker-sample") {
    return <SampleCheckerReport />;
  }

  if (kind === "html-outputs") {
    return (
      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <div className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
          {HTML_DELIVERABLES.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.file} className={`${RAISED} flex flex-col p-5 sm:p-6`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-[15.5px] font-medium text-ink">
                    <Icon size={16} className="text-primary-text" />
                    {item.title}
                  </span>
                  <code className="rounded-md bg-surface-2 px-2 py-0.5 text-[12px] text-ink-5">
                    {item.file}
                  </code>
                </div>
                <ul className="mt-4 flex flex-col gap-2 text-[13.5px] leading-[1.5] text-ink-5">
                  {item.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CircleCheckIcon size={14} className="mt-0.5 shrink-0 text-good" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    );
  }

  if (kind === "ally-matrix") {
    return (
      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <div className={`${RAISED} overflow-hidden`}>
          <div className="border-b border-edge/[0.08] bg-surface-2 px-5 py-3.5">
            <p className="text-[14px] font-medium text-ink">
              Examples of course PDF checks
            </p>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Ally PDF errors comparison">
            <table className="w-full min-w-[600px] border-collapse text-left text-[13.5px] leading-[1.55]">
              <thead>
                <tr className="border-b border-edge/[0.08] bg-surface-2/50">
                  <th scope="col" className="px-5 py-3 font-medium text-ink">Ally gauge flag</th>
                  <th scope="col" className="px-5 py-3 font-medium text-ink">What can go wrong</th>
                  <th scope="col" className="px-5 py-3 font-medium text-ink">What to test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge/[0.06]">
                {ALLY_CHECKS.map((row) => (
                  <tr key={row.check} className="align-top">
                    <th scope="row" className="px-5 py-3.5 font-medium text-ink">{row.check}</th>
                    <td className="px-5 py-3.5 text-ink-6">{row.whyQuickFixStalls}</td>
                    <td className="px-5 py-3.5 text-ink-3">{row.a11yFix}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="grid gap-1.5 sm:gap-2 md:grid-cols-3">
        {FORM_TIERS.map((tier) => (
          <article key={tier.title} className={`${RAISED} flex flex-col p-5 sm:p-6`}>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[12px] font-medium text-ink-3">
              {tier.status === "bad" ? (
                <CircleXIcon size={14} className="text-bad" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${tier.status === "good" ? "bg-good" : "bg-warn"}`}
                />
              )}
              {tier.label}
            </span>
            <h3 className="mt-3.5 text-[16px] font-medium tracking-[-0.015em] text-ink">{tier.title}</h3>
            <p className="mt-2 text-[14px] leading-[1.55] text-ink-5">{tier.detail}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
