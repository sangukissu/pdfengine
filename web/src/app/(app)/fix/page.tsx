import type { Metadata } from "next";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { freeCheckAvailable } from "@/lib/a11y/free-check";
import { COLUMN } from "@/components/app/ui";
import { FixFlow } from "@/components/check/fix-flow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fix a PDF" };

/** Where a checked file is paid for and its job starts. The file waits in the browser until then. */
export default async function FixPage() {
  const session = await requireSession("/fix");
  const bindings = await getBindings();
  const wallet = bindings ? await ensureWallet(bindings.db, session.user.id) : null;
  const freeCheck = bindings ? await freeCheckAvailable(bindings.db, session.user.id) : false;

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <FixFlow initialBalance={wallet?.pageCredits ?? 0} freeCheck={freeCheck} />
    </div>
  );
}
