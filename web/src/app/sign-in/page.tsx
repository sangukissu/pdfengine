import { redirect } from "next/navigation";
import { signInMethods } from "@/lib/accounts/auth";
import { getSession, safeNext } from "@/lib/accounts/session";
import { SITE_NAME } from "@/data/site";
import { SignInForm } from "@/components/sign-in-form";

export const dynamic = "force-dynamic";

export default async function SignInPage(context: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await context.searchParams;
  const nextPath = safeNext(sp.next, "/dashboard");
  const session = await getSession();
  if (session) redirect(nextPath);

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
          Sign in to {SITE_NAME}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          No password required. Any page credits purchased with your email are automatically
          linked to your account.
        </p>
        <div className="mt-6">
          <SignInForm methods={signInMethods()} nextPath={nextPath} />
        </div>
      </div>
    </div>
  );
}
