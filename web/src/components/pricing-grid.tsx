import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { GET_STARTED_HREF } from "@/data/site";
import {
  INSTITUTION_PACKS,
  MIN_PAGES_PER_PURCHASE,
  PAGE_PRICE_USD,
  PERSONAL_PACKS,
  formatUsd,
  type PagePack,
} from "@/data/plans";
import { ArrowChip, INLINE_LINK, MoreLink, PLATE, PRIMARY, RAISED, SECONDARY_SM } from "@/components/app/ui";

const YOU_GET = [
  "A PDF that passes PDF/UA-1 with zero failed checks",
  "An accessible WCAG 2.1 AA web page and Canvas HTML",
  "Fillable PDF fields and a web form for form PDFs",
  "Side-by-side Studio editor for alt text, headings, and tables",
];

/** A pack on a public page. Buying happens in the account, behind sign-in. */
function PackLink({ pack }: { pack: PagePack }) {
  return (
    <li className={`${RAISED} flex flex-col p-5`}>
      <h3 className="text-[15.5px] font-medium text-ink">{pack.pages.toLocaleString("en-US")} pages</h3>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">{formatUsd(pack.priceUsd)}</span>
        <span className="text-[14px] text-ink-6">{formatUsd(pack.perPageUsd)} a page</span>
      </p>
      <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">{pack.audience}</p>
      <Link href={`/credits?pack=${pack.code}`} className={`${SECONDARY_SM} mt-5 w-full`}>
        Buy {pack.pages.toLocaleString("en-US")} pages
      </Link>
    </li>
  );
}

/**
 * Pay per document first (the first purchase for most people), then packs that never expire.
 * `full` adds the institution packs and the invoice route (the pricing page); elsewhere a link
 * leads there. Nothing is bought on a public page: every button leads into the account.
 */
export function PricingGrid({ full = false }: { full?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className={`${PLATE} grid gap-1.5 p-1.5 sm:gap-2 sm:p-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]`}>
        <div className={`${RAISED} flex flex-col p-5 sm:p-6`}>
          <h3 className="text-[15.5px] font-medium tracking-[-0.015em] text-ink">Pay per document</h3>
          <p className="mt-4 flex items-baseline gap-1.5">
            <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
              {formatUsd(PAGE_PRICE_USD)}
            </span>
            <span className="text-[13.5px] text-ink-6">a page</span>
          </p>
          <p className="mt-2 text-[14px] leading-[1.55] text-ink-5">
            Pay for exactly a document&apos;s pages: a 12-page PDF is $6. The smallest purchase is{" "}
            {MIN_PAGES_PER_PURCHASE} pages ({formatUsd(MIN_PAGES_PER_PURCHASE * PAGE_PRICE_USD)}).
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
            Get started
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
        <div className={`${PLATE} grid gap-1.5 p-1.5 sm:gap-2 sm:p-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)]`}>
          <div className="flex flex-col justify-center px-4 py-5 sm:px-5">
            <h3 className="text-[19px] font-medium tracking-[-0.025em] text-ink">
              For departments and institutions.
              <span className="text-ink-6"> Fits a purchasing card.</span>
            </h3>
            <p className="mt-2 text-[14px] leading-[1.55] text-ink-5">
              Pay by card at checkout, no sales call.{" "}
              <Link href="/procurement#invoice" className={INLINE_LINK}>
                Need an invoice or a PO?
              </Link>{" "}
              More than 6,000 pages: ask for a quote.
            </p>
          </div>
          <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
            {INSTITUTION_PACKS.map((pack) => (
              <PackLink key={pack.code} pack={pack} />
            ))}
            <li className={`${RAISED} flex flex-col p-5`}>
              <h3 className="text-[15.5px] font-medium text-ink">6,000+ pages</h3>
              <p className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[30px] font-medium tracking-[-0.04em] text-ink">Custom</span>
                <span className="text-[14px] text-ink-6">invoice or PO</span>
              </p>
              <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">
                A whole college, district, or city backlog
              </p>
              <Link href="/procurement#invoice" className={`${SECONDARY_SM} mt-5 w-full`}>
                Ask for a quote
              </Link>
            </li>
          </ul>
        </div>
      ) : (
        <div className="flex justify-center">
          <MoreLink href="/pricing">Packs for departments, and invoices</MoreLink>
        </div>
      )}

      <p className="px-1 text-center text-[13.5px] leading-[1.55] text-ink-6">
        Every page costs the same, scanned or not. No subscription; pages never expire.
      </p>
    </div>
  );
}
