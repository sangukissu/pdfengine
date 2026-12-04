import type { Metadata } from "next";
import { SITE_NAME } from "@/data/site";
import { PricingGrid } from "@/components/pricing-grid";

export const metadata: Metadata = {
  title: "Pricing — Self-Serve PDF/UA & ADA Title II Remediation",
  description:
    "Transparent self-serve page credit packs ($19 for 50 pages, $49 for 200 pages) and monthly plans. 10x–40x cheaper than manual PDF remediation.",
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-950">
          Simple, self-serve pricing — no sales calls
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Unlimited free veraPDF accessibility checks. Buy one-time credit packs on a university
          P-card or personal card, or subscribe monthly for large backlogs.
        </p>
      </div>

      <div className="mt-10">
        <PricingGrid />
      </div>

      <div className="mx-auto mt-14 max-w-3xl rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700">
        <h2 className="text-base font-bold text-slate-950">
          How our Zero-Error Credit Guarantee works
        </h2>
        <p className="mt-2 leading-relaxed">
          Every remediated PDF produced by {SITE_NAME} passes through an automated{" "}
          <strong>veraPDF (ISO 14289-1 PDF/UA-1)</strong> validation gate on our server before
          unlocking downloads. If a document fails after our automatic repair pass, your page
          credits are refunded back to your wallet automatically — you never pay for a broken file.
        </p>
      </div>
    </div>
  );
}
