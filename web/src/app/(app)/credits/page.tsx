import type { Metadata } from "next";
import Link from "next/link";
import { getBindings } from "@/lib/cf/bindings";
import { getCachedWallet, requireSession } from "@/lib/accounts/session";
import { listCreditHistory, type CreditHistoryRow } from "@/lib/accounts/credit-history";
import { AGENCY_SUBSCRIPTION, getPack, purchaseLabel } from "@/data/plans";
import { SUPPORT_EMAIL } from "@/data/site";
import { COLUMN, FOCUS, INLINE_LINK, PageHeader, PLATE, RAISED } from "@/components/app/ui";
import { AgencySubscriptionCard, BillingPortalButton, CreditPacks } from "@/components/app/credit-packs";
import { PaidNotice } from "@/components/app/paid-notice";
import { plural, shortDate } from "@/components/app/doc-status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pages" };

function describe(row: CreditHistoryRow): string {
  switch (row.reason) {
    case "purchase":
      return `Bought ${purchaseLabel(row.planCode, row.delta)}`;
    case "subscription_grant":
      return `Monthly allowance — ${purchaseLabel(row.planCode, row.delta)}`;
    case "remediation_debit":
      return "Fixed";
    case "remediation_refund":
      return "Returned";
    case "payment_refunded":
      return "Payment refunded";
    default:
      return row.delta >= 0 ? "Added" : "Used";
  }
}

export default async function CreditsPage(context: {
  searchParams: Promise<{ pack?: string; plan?: string }>;
}) {
  const sp = await context.searchParams;
  const chosen = getPack(sp.pack);
  const choseAgency = sp.plan === AGENCY_SUBSCRIPTION.code;
  const nextPath = chosen
    ? `/credits?pack=${chosen.code}`
    : choseAgency
      ? `/credits?plan=${AGENCY_SUBSCRIPTION.code}`
      : "/credits";
  const session = await requireSession(nextPath);
  const bindings = await getBindings();
  const [wallet, history] = await Promise.all([
    getCachedWallet(session.user.id),
    bindings ? listCreditHistory(bindings.db, session.user.id, 50) : Promise.resolve([]),
  ]);
  const pageCredits = wallet?.pageCredits ?? 0;
  const isAgencyActive = wallet?.planTier === AGENCY_SUBSCRIPTION.code;
  const isAgencyPastDue = wallet?.planTier === "past_due";
  const hasCustomer = Boolean(wallet?.dodoCustomerId);

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <PageHeader
        heading="Pages."
        aside={`You have ${pageCredits.toLocaleString("en-US")}.`}
        action={hasCustomer && !isAgencyActive && !isAgencyPastDue ? <BillingPortalButton /> : undefined}
      />
      <PaidNotice startBalance={pageCredits} />

      <p className="-mt-2 max-w-[64ch] text-[15.5px] leading-[1.6] text-ink-5 sm:-mt-4">
        <span className="text-ink">1 page = 1 credit, scanned or not.</span> One-time packs never expire, and every
        pack fits under $1,000 P-card limits.
      </p>

      <section aria-labelledby="packs-heading">
        <h2 id="packs-heading" className="sr-only">
          One-time page packs
        </h2>
        <CreditPacks returnTo="credits" featured={chosen?.code} />
      </section>

      <section aria-labelledby="agency-plan-heading" className="flex flex-col gap-2">
        <h2 id="agency-plan-heading" className="sr-only">
          Monthly Agency and Team plan
        </h2>
        <div className={`${PLATE} p-1.5`}>
          <AgencySubscriptionCard
            active={isAgencyActive}
            pastDue={isAgencyPastDue}
            hasCustomer={hasCustomer}
            featured={choseAgency}
            returnTo="credits"
          />
        </div>
        <p className="px-1 text-[13px] leading-[1.55] text-ink-6">
          Tax-exempt U.S. school, municipality, or nonprofit? Checkout runs through Dodo Payments (Merchant of Record) —
          email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
            {SUPPORT_EMAIL}
          </a>{" "}
          with your exemption certificate for tax removal or refund, or{" "}
          <Link href="/procurement#invoice" className={INLINE_LINK}>
            request a direct invoice or PO
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="history-heading" className="flex flex-col gap-3 pt-2">
        <h2 id="history-heading" className="px-1 text-[17px] font-medium tracking-[-0.02em] text-ink">
          History.
        </h2>
        {history.length === 0 ? (
          <p className={`${PLATE} px-5 py-8 text-center text-[14px] text-ink-6`}>Nothing yet.</p>
        ) : (
          <div className={`${PLATE} p-1.5`}>
            <ul className={`${RAISED} divide-y divide-edge/[0.07]`}>
              {history.map((row) => (
                <li key={row.id} className="flex items-center gap-4 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] text-ink">
                      {describe(row)}
                      {row.documentId && row.filename && (
                        <>
                          {" "}
                          <Link
                            href={`/documents/${row.documentId}`}
                            className={`rounded text-ink-5 underline decoration-edge/30 decoration-dashed underline-offset-4 hover:text-ink ${FOCUS}`}
                          >
                            {row.filename}
                          </Link>
                        </>
                      )}
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-6">{shortDate(row.createdAt)}</p>
                  </div>
                  <span
                    className={`shrink-0 text-[14.5px] font-medium tabular-nums ${row.delta > 0 ? "text-ink" : "text-ink-5"}`}
                  >
                    {row.delta > 0 ? "+" : row.delta < 0 ? "−" : ""}
                    {row.delta === 0 ? "—" : plural(Math.abs(row.delta), "page")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
