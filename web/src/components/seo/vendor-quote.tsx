"use client";

import { useState } from "react";
import { FIELD, LABEL } from "@/components/app/ui";
import { formatUsd } from "@/data/plans";

export function VendorQuote({ cost, monthly }: { cost: number; monthly: boolean }) {
  const [quote, setQuote] = useState("");
  const amount = Number(quote);
  const valid = /^\d{1,9}(?:\.\d{1,2})?$/.test(quote);
  const difference = Math.round((amount - cost) * 100) / 100;
  return (
    <div className="space-y-2 px-4 py-4">
      <label className={LABEL} htmlFor="vendor-quote">
        {monthly ? "Monthly vendor quote" : "Total vendor quote"} (USD, optional)
      </label>
      <p id="quote-scope" className="text-[13px] leading-relaxed text-ink-5">
        Compare the same pages and time period. Include setup fees where applicable.
        This compares prices only. Services and staff time may differ.
      </p>
      <input id="vendor-quote" inputMode="decimal" autoComplete="off" maxLength={12}
        placeholder="Enter amount without commas" aria-describedby="quote-scope"
        className={`${FIELD} w-full`} value={quote} onChange={event => setQuote(event.target.value)} />
      <p role="status" className="text-sm text-ink-3 empty:hidden">
        {quote && (!valid ? "Enter a nonnegative dollar amount with up to two decimal places."
          : difference === 0 ? "Both estimates are equal."
          : `The vendor quote is ${formatUsd(Math.abs(difference))} ${difference > 0 ? "above" : "below"} the PDFtoUA estimate of ${formatUsd(cost)}${monthly ? " per month" : ""}.`)}
      </p>
    </div>
  );
}
