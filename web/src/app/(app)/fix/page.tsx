import type { Metadata } from "next";
import { getBindings } from "@/lib/cf/bindings";
import { getCachedWallet, requireSession } from "@/lib/accounts/session";
import { freeTrialAvailable } from "@/lib/a11y/free-trial";
import { COLUMN } from "@/components/app/ui";
import { FixFlow } from "@/components/check/fix-flow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fix a PDF" };

/** Where a checked file is fixed (free for the first <=5p doc, or using page packs). */
export default async function FixPage() {
  const session = await requireSession("/fix");
  const bindings = await getBindings();
  const [wallet, freeTrial] = await Promise.all([
    getCachedWallet(session.user.id),
    bindings ? freeTrialAvailable(bindings.db, session.user.id) : Promise.resolve(false),
  ]);

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <FixFlow accountId={session.user.id} initialBalance={wallet?.pageCredits ?? 0} freeTrial={freeTrial} />
    </div>
  );
}
