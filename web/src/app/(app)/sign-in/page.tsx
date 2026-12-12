import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signInMethods } from "@/lib/accounts/auth";
import { getSession, safeNext } from "@/lib/accounts/session";
import { SignInForm } from "@/components/sign-in-form";
import { EntryLayout } from "@/components/app/entry-layout";
import { INLINE_LINK } from "@/components/app/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage(context: { searchParams: Promise<{ next?: string }> }) {
  const sp = await context.searchParams;
  const nextPath = safeNext(sp.next, "/dashboard");
  const session = await getSession();
  if (session) redirect(nextPath);

  const fixing = nextPath === "/fix";
  return (
    <EntryLayout>
      <SignInForm
        methods={signInMethods()}
        nextPath={nextPath}
        title={fixing ? "Fix your first PDF for free." : "Sign in to PDFtoUA."}
        intro="Enter your email to sign in or create an account. We’ll send you a code."
      />
      <p className="entry-note">
        By signing in, you agree to our <Link href="/terms" className={INLINE_LINK}>Terms of Service</Link>
        {" "}and <Link href="/privacy" className={INLINE_LINK}>Privacy Policy</Link>.
      </p>
      <p className="entry-note">
        {fixing ? "Your files stay private (deleted after 14 days, never used for AI training). Never upload patient health info (HIPAA/PHI), private student records (FERPA), or SSNs." :
          "Already bought pages? Use the email you paid with."}
      </p>
    </EntryLayout>
  );
}
