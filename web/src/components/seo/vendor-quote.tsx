"use client";

import { useState } from "react";
import { FIELD, LABEL } from "@/components/app/ui";
import { compareQuote, parseAmount } from "@/lib/seo/cost-estimate";

export function VendorQuote({ total }: { total: number | null }) {
  const [quote, setQuote] = useState("");
  const amount = parseAmount(quote);
  const invalid = quote !== "" && amount === null;
  return (
    <div className="space-y-2">
      <label className={LABEL} htmlFor="vendor-quote">Total vendor quote (USD, optional)</label>
      <p id="quote-scope" className="text-[13px] leading-relaxed text-ink-5">
        Use a pre-tax quote for the same pages, review and time period. Include any setup fees.
      </p>
      <input id="vendor-quote" inputMode="decimal" autoComplete="off" maxLength={12}
        placeholder="Enter amount without commas" aria-describedby="quote-scope quote-result"
        aria-invalid={invalid} className={`${FIELD} w-full`} value={quote}
        onChange={event => setQuote(event.target.value)} />
      <p id="quote-result" role="status" className="text-sm font-medium text-ink-3 empty:hidden">
        {invalid ? "Enter a nonnegative dollar amount with up to two decimal places."
          : amount !== null && total !== null && compareQuote(amount, total)}
      </p>
    </div>
  );
}
