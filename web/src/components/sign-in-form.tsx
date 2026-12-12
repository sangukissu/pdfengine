"use client";

import { useState } from "react";
import { LoaderIcon } from "@/components/icons";
import { authClient, authErrorMessage } from "@/lib/accounts/client";
import type { SignInMethod } from "@/lib/accounts/auth";
import { ArrowChip, FIELD, GHOST_SM, LABEL, PRIMARY, SECONDARY } from "@/components/app/ui";

/** The auth library's errors, said plainly. */
function plainError(err: unknown, step: "email" | "otp"): string {
  const raw = authErrorMessage(err, "");
  if (/too many|rate/i.test(raw)) return "Too many tries. Wait a minute, then try again.";
  if (/expire/i.test(raw)) return "That code has expired. Send a new one.";
  if (/origin/i.test(raw)) return "This page needs a secure HTTPS connection. Open it over https:// and try again.";
  if (step === "otp" && /invalid|incorrect|wrong/i.test(raw)) return "That code isn't right. Check it and try again.";
  if (step === "email" && /email/i.test(raw)) return "Check the email address and try again.";
  return step === "email" ? "Couldn't send the code. Try again." : "Couldn't sign you in. Try again.";
}

type SignInProps = {
  methods: SignInMethod[];
  nextPath: string;
  title: string;
  intro: string;
};

export function SignInForm({ methods, nextPath, title, intro }: SignInProps) {
  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
      if (err) throw err;
      setStep("otp");
    } catch (err) {
      setError(plainError(err, "email"));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await authClient.signIn.emailOtp({ email: email.trim(), otp: otp.trim() });
      if (err) throw err;
      window.location.assign(nextPath);
    } catch (err) {
      setError(plainError(err, "otp"));
      setBusy(false);
    }
  }

  async function signInSocial(provider: "google" | "github") {
    setError(null);
    setBusy(true);
    try {
      await authClient.signIn.social({ provider, callbackURL: nextPath });
    } catch {
      setError("Couldn't sign you in. Try again.");
      setBusy(false);
    }
  }

  const social = methods.includes("google") || methods.includes("github");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1>{step === "email" ? title : "Check your email."}</h1>
        <p className="entry-intro mb-2! [overflow-wrap:anywhere]">
          {step === "email" ? intro : `Enter the 6-digit code we sent to ${email.trim()}.`}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-[14px] leading-[1.5] text-bad">
          {error}
        </p>
      )}

      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-4">
          <label className={LABEL}>
            Email
            <input
              type="email"
              disabled={busy}
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={`${FIELD} mt-1.5`}
            />
          </label>
          <button type="submit" disabled={busy} className={`${PRIMARY} w-full justify-between!`}>
            {busy ? "Sending…" : "Email me a code"}
            {busy ? (
              <span className="grid size-[33px] place-items-center">
                <LoaderIcon size={16} className="size-4 animate-spin" />
              </span>
            ) : (
              <ArrowChip />
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-4">
          <label className={LABEL}>
            Code
            <input
              type="text"
              inputMode="numeric"
              disabled={busy}
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className={`${FIELD} mt-1.5 h-12! text-center tabular-nums text-[20px]! tracking-[0.3em]`}
            />
          </label>
          <button type="submit" disabled={busy || otp.length !== 6} className={`${PRIMARY} w-full justify-between!`}>
            {busy ? "Signing in…" : "Sign in"}
            {busy ? (
              <span className="grid size-[33px] place-items-center">
                <LoaderIcon size={16} className="size-4 animate-spin" />
              </span>
            ) : (
              <ArrowChip />
            )}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setStep("email");
              setOtp("");
              setError(null);
            }}
            className={`${GHOST_SM} self-center`}
          >
            Use a different email
          </button>
        </form>
      )}

      {social && step === "email" && (
        <>
          <div className="flex items-center gap-3 text-[13px] text-ink-6" aria-hidden="true">
            <span className="h-px flex-1 bg-ink-10" />
            or
            <span className="h-px flex-1 bg-ink-10" />
          </div>
          <div className="flex flex-col gap-2">
            {methods.includes("google") && (
              <button type="button" disabled={busy} onClick={() => void signInSocial("google")} className={`${SECONDARY} w-full`}>
                Continue with Google
              </button>
            )}
            {methods.includes("github") && (
              <button type="button" disabled={busy} onClick={() => void signInSocial("github")} className={`${SECONDARY} w-full`}>
                Continue with GitHub
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
