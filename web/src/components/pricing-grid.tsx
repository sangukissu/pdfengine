import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { GET_STARTED_HREF, SUPPORT_EMAIL } from "@/data/site";
import {
  AGENCY_SUBSCRIPTION,
  FREE_TRIAL_PAGES,
  INSTITUTION_PACKS,
  PERSONAL_PACKS,
  formatUsd,
  type PagePack,
} from "@/data/plans";
import { ArrowChip, INLINE_LINK, MoreLink, PLATE, PRIMARY, RAISED, SECONDARY_SM } from "@/components/app/ui";

const YOU_GET = [
  "A PDF/UA-1 file that passes all 87 automated checks",
  "A web page that reads well on a phone (WCAG 2.1 AA)",
  "A Canvas snippet, and a web form for form PDFs",
  "Your file and ours side by side before you publish",
];

/** Pages in the size buyers think in: a 20-page agenda packet, syllabus or care guide. */
function asDocuments(pages: number) {
  return `About ${Math.round(pages / 20).toLocaleString("en-US")} twenty-page documents`;
}

/** A pack on a public page. Buying happens in the account, behind sign-in. */
function PackLink({ pack, as: Tag = "li" }: { pack: PagePack; as?: "li" | "div" }) {
  return (
    <Tag className={`${RAISED} flex flex-col p-5`}>
      <h3 className="text-[14px] font-medium text-ink-5">{pack.name}</h3>
      <p className="mt-2 text-[30px] font-medium leading-none tracking-[-0.04em] text-ink tabular-nums">
        {formatUsd(pack.priceUsd)}
      </p>
      <p className="mt-3 text-[15px] font-medium text-ink tabular-nums">
        {pack.pages.toLocaleString("en-US")} pages{" "}
        <span className="font-normal text-ink-6">· {formatUsd(pack.perPageUsd)} a page</span>
      </p>
      <p className="mt-1 text-[13.5px] text-ink-6">{asDocuments(pack.pages)}</p>
      <p className="mt-3 flex-1 text-[14px] leading-[1.5] text-ink-5">{pack.audience.split(" — ")[0]}</p>
      <Link href={`/credits?pack=${pack.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
        Buy {pack.pages.toLocaleString("en-US")} pages
      </Link>
    </Tag>
  );
}

/**
 * 1 free complete document (<=5 pages) first, then 4 one-time packs under $1,000 P-card caps
 * plus the $49/month Agency / Team plan. Every CTA routes cleanly into the account.
 */
export function PricingGrid({ full = false }: { full?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className={`${PLATE} grid gap-1.5 p-1.5 sm:gap-2 sm:p-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]`}>
        <div className={`${RAISED} flex flex-col p-5 sm:p-6`}>
          <h3 className="text-[14px] font-medium text-ink-5">First document</h3>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">$0</span>
            <span className="text-[13.5px] text-ink-6">up to {FREE_TRIAL_PAGES} pages, no card</span>
          </p>
          <p className="mt-3 text-[14px] leading-[1.55] text-ink-5">
            <span className="text-ink">Fix one of your own PDFs before you pay.</span> You get every file a paid
            document gets:
          </p>
          <ul className="mt-5 flex flex-1 flex-col gap-2 text-[14px] leading-[1.5] text-ink-3">
            {YOU_GET.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <CheckIcon size={16} className="mt-[3px] size-4 shrink-0 text-ink-6" />
                {line}
              </li>
            ))}
          </ul>
          <Link href={GET_STARTED_HREF} className={`${PRIMARY} mt-6 w-full justify-between!`}>
            Fix your first PDF
            <ArrowChip />
          </Link>
        </div>

        <ul className="grid gap-1.5 sm:grid-cols-3 sm:gap-2">
          {PERSONAL_PACKS.map((pack) => (
            <PackLink key={pack.code} pack={pack} />
          ))}
        </ul>
      </div>

      {full ? (
        <div className={`${PLATE} grid gap-1.5 p-1.5 sm:gap-2 sm:p-2 lg:grid-cols-3`}>
          {INSTITUTION_PACKS.map((pack) => (
            <PackLink key={pack.code} pack={pack} as="div" />
          ))}

          <div className={`${RAISED} flex flex-col p-5`}>
            <h3 className="text-[14px] font-medium text-ink-5">{AGENCY_SUBSCRIPTION.name}</h3>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="text-[30px] font-medium leading-none tracking-[-0.04em] text-ink tabular-nums">
                {formatUsd(AGENCY_SUBSCRIPTION.priceUsd)}
              </span>
              <span className="text-[14px] text-ink-6">a month</span>
            </p>
            <p className="mt-3 text-[15px] font-medium text-ink tabular-nums">
              {AGENCY_SUBSCRIPTION.pagesPerMonth} pages a month{" "}
              <span className="font-normal text-ink-6">· {formatUsd(AGENCY_SUBSCRIPTION.perPageUsd)} a page</span>
            </p>
            <p className="mt-1 text-[13.5px] text-ink-6">Unused pages roll over, cancel anytime</p>
            <p className="mt-3 flex-1 text-[14px] leading-[1.5] text-ink-5">For agencies with client PDFs every month</p>
            <Link href={`/credits?plan=${AGENCY_SUBSCRIPTION.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
              Start {AGENCY_SUBSCRIPTION.name}
            </Link>
          </div>

          <div className={`${RAISED} flex flex-col p-5`}>
            <h3 className="text-[14px] font-medium text-ink-5">More than 5,000 pages</h3>
            <p className="mt-2 text-[30px] font-medium leading-none tracking-[-0.04em] text-ink">Invoice or PO</p>
            <p className="mt-3 flex-1 text-[14px] leading-[1.5] text-ink-5">
              A whole college, district, or municipal backlog with vendor forms and direct invoicing.
            </p>
            <Link href="/procurement#invoice" className={`${SECONDARY_SM} mt-5 w-full`}>
              Request invoice or PO
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <MoreLink href="/pricing">Department pack, Agency plan and invoices</MoreLink>
        </div>
      )}

      <div className="flex flex-col gap-1.5 px-1 text-center text-[13px] leading-[1.55] text-ink-6">
        <p>One page is one credit, scanned or not. Packs never expire, and every pack is under $1,000.</p>
        <p>
          Tax-exempt school, town or nonprofit? Email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
            {SUPPORT_EMAIL}
          </a>{" "}
          your exemption certificate and we remove the tax, or{" "}
          <Link href="/procurement#invoice" className={INLINE_LINK}>
            request a direct invoice
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
