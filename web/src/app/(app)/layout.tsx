import type { Metadata } from "next";
import { AppShell, type AppUser } from "@/components/app/app-shell";
import { getCachedWallet, getSession } from "@/lib/accounts/session";
import { isOwner } from "@/lib/accounts/owner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  let user: AppUser | null = null;
  if (session) {
    const wallet = await getCachedWallet(session.user.id);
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
