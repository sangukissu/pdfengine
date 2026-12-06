"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { COLUMN, H2, PLATE, PRIMARY_PLAIN_SM, RAISED, SECONDARY_SM } from "@/components/app/ui";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app-error]", error.digest || error.message, error);
  }, [error]);

  return (
    <div className={`${COLUMN} py-12 sm:py-20`}>
      <div className={`${PLATE} mx-auto max-w-lg p-1.5`}>
        <div className={`${RAISED} flex flex-col items-center gap-4 px-6 py-10 text-center sm:px-8`}>
          <span className="grid size-11 place-items-center rounded-full bg-surface-2 text-ink-5">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h1 className={H2}>This page ran into a hiccup.</h1>
            <p className="text-[14.5px] leading-[1.55] text-ink-5">
              Your documents and pages are safe. Try loading this screen again.
            </p>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => reset()} className={PRIMARY_PLAIN_SM}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Try again
            </button>
            <button type="button" onClick={() => window.location.reload()} className={SECONDARY_SM}>
              Reload page
            </button>
            <Link href="/dashboard" className={SECONDARY_SM}>
              Go to documents
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
