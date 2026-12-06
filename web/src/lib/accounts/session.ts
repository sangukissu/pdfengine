import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBindings } from "@/lib/cf/bindings";
import { getAccounts } from "./auth";
import { ensureWallet, type UserWallet } from "./credits";

export const getSession = cache(async () => {
  const reqHeaders = await headers();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const accounts = await getAccounts();
      if (!accounts) return null;
      return await accounts.auth.api.getSession({ headers: reqHeaders });
    } catch (err) {
      console.error(`[session] getSession attempt ${attempt + 1} failed:`, err);
      if (attempt === 1) return null;
    }
  }
  return null;
});

/** Request-scoped wallet read shared across AppLayout and page Server Components. */
export const getCachedWallet = cache(async (userId: string): Promise<UserWallet | null> => {
  const bindings = await getBindings();
  if (!bindings) return null;
  try {
    return await ensureWallet(bindings.db, userId);
  } catch (err) {
    console.error("[session] getCachedWallet failed:", err);
    return null;
  }
});

export type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export async function requireSession(path: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(path)}`);
  return session;
}

export function safeNext(next: string | string[] | undefined, fallback = "/dashboard"): string {
  const value = Array.isArray(next) ? next[0] : next;
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : fallback;
}
