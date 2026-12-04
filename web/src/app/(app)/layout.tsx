import type { Metadata } from "next";
import { AppShell, type AppUser } from "@/components/app/app-shell";
import { getSession } from "@/lib/accounts/session";
import { getBindings } from "@/lib/cf/bindings";
import { ensureWallet } from "@/lib/accounts/credits";
import { isOwner } from "@/lib/accounts/owner";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  let user: AppUser | null = null;
  if (session) {
    const bindings = await getBindings();
    const wallet = bindings ? await ensureWallet(bindings.db, session.user.id) : null;
    user = {
      email: session.user.email,
      name: session.user.name || "",
      image: session.user.image ?? null,
      credits: wallet?.pageCredits ?? 0,
      owner: isOwner(session.user.id),
    };
  }

  return <AppShell user={user}>{children}</AppShell>;
}
