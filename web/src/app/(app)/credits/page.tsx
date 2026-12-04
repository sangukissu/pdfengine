import type { Metadata } from "next";
import Link from "next/link";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { listCreditHistory, type CreditHistoryRow } from "@/lib/accounts/credit-history";
import { getPlan } from "@/data/plans";
import { COLUMN, FOCUS, PageHeader, PLATE, RAISED } from "@/components/app/ui";
import { CreditPacks } from "@/components/app/credit-packs";
import { PaidNotice } from "@/components/app/paid-notice";
import { plural, shortDate } from "@/components/app/doc-status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pages" };

function describe(row: CreditHistoryRow): string {
  const plan = getPlan(row.planCode);
  switch (row.reason) {
    case "purchase":
      return plan ? `Bought ${plan.name}` : "Bought pages";
    case "subscription_grant":
      return plan ? `${plan.name}, this month's pages` : "This month's pages";
    case "remediation_debit":
      return "Fixed";
    case "remediation_refund":
      return "Returned, couldn't fix";
    case "payment_refunded":
      return "Payment refunded";
    default:
      return row.delta >= 0 ? "Added" : "Used";
  }
}

export default async function CreditsPage() {
  const session = await requireSession("/credits");
  const bindings = await getBindings();
  const wallet = bindings
    ? await ensureWallet(bindings.db, session.user.id)
    : { pageCredits: 0, planTier: "free" as string };
  const history = bindings ? await listCreditHistory(bindings.db, session.user.id, 50) : [];
  const monthly = getPlan(wallet.planTier);

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <PageHeader
        heading="Pages."
        aside={`You have ${wallet.pageCredits}.`}
      />
      <PaidNotice startBalance={wallet.pageCredits} />

      <p className="-mt-2 max-w-[60ch] text-[15.5px] leading-[1.6] text-ink-5 sm:-mt-4">
        <span className="text-ink">Each page of a PDF you fix uses one page.</span> If we can&apos;t fix a document,
        its pages come back to you.
        {monthly && monthly.billing === "monthly" ? ` You're on ${monthly.name}: ${monthly.pages} new pages arrive each month.` : ""}
      </p>

      <CreditPacks returnTo="credits" />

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
