import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { ensureWallet } from "@/lib/accounts/credits";
import { SiteHeaderClient } from "./site-header-client";

export async function SiteHeader() {
  const session = await getSession();
  let credits: number | null = null;

  if (session) {
    const bindings = await getBindings();
    if (bindings) {
      const wallet = await ensureWallet(bindings.db, session.user.id);
      credits = wallet.pageCredits;
    }
  }

  return <SiteHeaderClient signedIn={Boolean(session)} credits={credits} />;
}
