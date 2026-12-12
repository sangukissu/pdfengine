import type { Metadata } from "next";
import { getBindings } from "@/lib/cf/bindings";
import { getCachedWallet, getSession } from "@/lib/accounts/session";
import { freeCheckAvailable } from "@/lib/a11y/free-check";
import { freeTrialAvailable } from "@/lib/a11y/free-trial";
import { COLUMN } from "@/components/app/ui";
import { GuestCheck } from "@/components/check/guest-check";
import { FixFlow } from "@/components/check/fix-flow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fix a PDF" };

/** Where a checked file is fixed (free for the first <=5p doc, or using page packs). */
export default async function FixPage() {
  const session = await getSession();
  if (!session) return <GuestCheck />;
  const bindings = await getBindings();
  const [wallet, freeCheck, freeTrial] = await Promise.all([
    getCachedWallet(session.user.id),
    bindings ? freeCheckAvailable(bindings.db, session.user.id) : Promise.resolve(false),
    bindings ? freeTrialAvailable(bindings.db, session.user.id) : Promise.resolve(false),
  ]);

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <FixFlow initialBalance={wallet?.pageCredits ?? 0} freeCheck={freeCheck} freeTrial={freeTrial} />
    </div>
  );
}
