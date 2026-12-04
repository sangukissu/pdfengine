import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAccounts } from "./auth";

export const getSession = cache(async () => {
  const accounts = await getAccounts();
  if (!accounts) return null;
  return accounts.auth.api.getSession({ headers: await headers() });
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
