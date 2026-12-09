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
  "Passes all 87 automated PDF/UA-1 checks",
  "Side-by-side Review Studio (verify alt text, tables & order in 2 min)",
  "Clean WCAG 2.1 AA web page & Canvas LMS HTML snippet",
  "Keyboard-fillable PDF/UA-1 + standalone HTML web form",
];

/** A pack on a public page. Buying happens in the account, behind sign-in. */
function PackLink({ pack }: { pack: PagePack }) {
  return (
    <li className={`${RAISED} flex flex-col p-5`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[15.5px] font-medium text-ink">{pack.name}</h3>
        <span className="text-[13px] text-ink-6 tabular-nums">{pack.pages.toLocaleString("en-US")} pages</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">
          {formatUsd(pack.priceUsd)}
        </span>
        <span className="text-[14px] text-ink-6">{formatUsd(pack.perPageUsd)}/page</span>
      </p>
      <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">{pack.audience}</p>
      <Link href={`/credits?pack=${pack.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
        Buy {pack.name} ({pack.pages.toLocaleString("en-US")}p)
      </Link>
    </li>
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
          <h3 className="text-[15.5px] font-medium tracking-[-0.015em] text-ink">First document free</h3>
          <p className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">$0</span>
            <span className="text-[13.5px] text-ink-6">up to {FREE_TRIAL_PAGES} pages · signed-in account</span>
          </p>
          <p className="mt-2 text-[14px] leading-[1.55] text-ink-5">
            Convert one real document end-to-end before paying. Test Review Studio, rebuilt PDF/UA-1, and Canvas HTML
            with no card required.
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
            Try 1 document free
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
            <div key={pack.code} className={`${RAISED} flex flex-col p-5`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[15.5px] font-medium text-ink">{pack.name}</h3>
                <span className="text-[13px] text-ink-6 tabular-nums">
                  {pack.pages.toLocaleString("en-US")} pages
                </span>
              </div>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">
                  {formatUsd(pack.priceUsd)}
                </span>
                <span className="text-[14px] text-ink-6">{formatUsd(pack.perPageUsd)}/page · one-time</span>
              </p>
              <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">{pack.audience}</p>
              <Link href={`/credits?pack=${pack.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
                Buy {pack.name} ({pack.pages.toLocaleString("en-US")}p)
              </Link>
            </div>
          ))}

          <div className={`${RAISED} flex flex-col p-5`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[15.5px] font-medium text-ink">{AGENCY_SUBSCRIPTION.name}</h3>
              <span className="text-[13px] text-ink-6 tabular-nums">
                {AGENCY_SUBSCRIPTION.pagesPerMonth} pages/mo
              </span>
            </div>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">
                {formatUsd(AGENCY_SUBSCRIPTION.priceUsd)}
              </span>
              <span className="text-[14px] text-ink-6">
                / month ({formatUsd(AGENCY_SUBSCRIPTION.perPageUsd)}/page)
              </span>
            </p>
            <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">
              {AGENCY_SUBSCRIPTION.audience}. Unused pages roll over forever; cancel anytime.
            </p>
            <Link href={`/credits?plan=${AGENCY_SUBSCRIPTION.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
              Start {AGENCY_SUBSCRIPTION.name}
            </Link>
          </div>

          <div className={`${RAISED} flex flex-col p-5`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[15.5px] font-medium text-ink">Need 5,000+ pages?</h3>
              <span className="text-[13px] text-ink-6">Custom</span>
            </div>
            <p className="mt-3 flex items-baseline gap-1.5">
              <span className="text-[30px] font-medium tracking-[-0.04em] text-ink">Invoice / PO</span>
            </p>
            <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">
              A whole college, district, or municipal backlog with vendor forms and direct invoicing.
            </p>
            <Link href="/procurement#invoice" className={`${SECONDARY_SM} mt-5 w-full`}>
              Request invoice or PO
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <MoreLink href="/pricing">Department pack ($899), Agency ($49/mo), and invoices</MoreLink>
        </div>
      )}

      <div className="flex flex-col gap-1.5 px-1 text-center text-[13px] leading-[1.55] text-ink-6">
        <p>1 page = 1 credit, scanned or not. One-time packs never expire and fit under $1,000 P-card limits.</p>
        <p>
          Tax-exempt U.S. school, municipality, or nonprofit? Checkout runs through Dodo Payments (Merchant of Record) —
          email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
            {SUPPORT_EMAIL}
          </a>{" "}
          with your exemption certificate for tax removal or refund, or{" "}
          <Link href="/procurement#invoice" className={INLINE_LINK}>
            request a direct invoice
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
