"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { authClient, authErrorMessage } from "@/lib/accounts/client";
import type { SignInMethod } from "@/lib/accounts/auth";

export function SignInForm({
  methods,
  nextPath,
}: {
  methods: SignInMethod[];
  nextPath: string;
}) {
  const router = useRouter();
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
      const { error: err } = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "sign-in",
      });
      if (err) throw new Error(authErrorMessage(err));
      setStep("otp");
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await authClient.signIn.emailOtp({
        email: email.trim(),
        otp: otp.trim(),
      });
      if (err) throw new Error(authErrorMessage(err));
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function signInSocial(provider: "google" | "github") {
    setError(null);
    setBusy(true);
    try {
      await authClient.signIn.social({ provider, callbackURL: nextPath });
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800">
          {error}
        </div>
      )}

      {(methods.includes("google") || methods.includes("github")) && (
        <div className="space-y-2.5">
          {methods.includes("google") && (
            <button
              type="button"
              disabled={busy}
              onClick={() => signInSocial("google")}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              Continue with Google
            </button>
          )}
          {methods.includes("github") && (
            <button
              type="button"
              disabled={busy}
              onClick={() => signInSocial("github")}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              Continue with GitHub
            </button>
          )}
          <div className="relative py-2 text-center text-xs text-slate-500">
            <span className="bg-white px-2">or sign in with a 6-digit email code</span>
          </div>
        </div>
      )}

      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-4">
          <div>
            <label htmlFor="signin-email" className="block text-sm font-semibold text-slate-800">
              Work, university, or personal email
            </label>
            <input
              id="signin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            Send 6-Digit Sign-In Code
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="space-y-4">
          <p className="text-sm text-slate-700">
            We sent a 6-digit sign-in code to <strong>{email}</strong>.
          </p>
          <div>
            <label htmlFor="signin-otp" className="block text-sm font-semibold text-slate-800">
              6-Digit Verification Code
            </label>
            <input
              id="signin-otp"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center font-mono text-xl tracking-[0.25em] text-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={busy || otp.length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify &amp; Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setOtp("");
            }}
            className="w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-950"
          >
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}
