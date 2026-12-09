import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signInMethods } from "@/lib/accounts/auth";
import { getSession, safeNext } from "@/lib/accounts/session";
import { SignInForm } from "@/components/sign-in-form";
import { INLINE_LINK, PLATE, RAISED } from "@/components/app/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage(context: { searchParams: Promise<{ next?: string }> }) {
  const sp = await context.searchParams;
  const nextPath = safeNext(sp.next, "/dashboard");
  const session = await getSession();
  if (session) redirect(nextPath);

  return (
    <div className="mx-auto w-full max-w-[440px] px-4 pt-8 sm:pt-16">
      <div className={`${PLATE} p-1.5`}>
        <div className={`${RAISED} p-6 sm:p-7`}>
          <h1 className="text-[26px] font-medium leading-[1.15] tracking-[-0.035em] text-ink">
            Sign in or sign up.
            <span className="text-ink-6"> We&apos;ll email you a code.</span>
          </h1>
          <div className="mt-6">
            <SignInForm methods={signInMethods()} nextPath={nextPath} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5 px-4 pb-2.5 pt-3 text-center text-[13px] leading-[1.5] text-ink-6">
          <p>
            By signing in, you agree to our{" "}
            <Link href="/terms" className={INLINE_LINK}>
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className={INLINE_LINK}>
              Privacy Policy
            </Link>{" "}
            (public &amp; instructional files only — no FERPA or HIPAA/PHI).
          </p>
          <p>Bought pages before signing in? Use the same email and they&apos;ll be here.</p>
        </div>
      </div>
    </div>
  );
}
