import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import type { SeoPageSpec } from "@/data/seo-pages";
import { SITE_NAME } from "@/data/site";
import { PdfCheckerWidget } from "@/components/pdf-checker-widget";
import { PricingGrid } from "@/components/pricing-grid";

export function SeoLandingTemplate({ page }: { page: SeoPageSpec }) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="mx-auto max-w-5xl px-4 pb-14 pt-12 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            {page.eyebrow}
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            {page.h1}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-700">{page.intro}</p>
        </div>

        <div className="mt-8">
          <PdfCheckerWidget heading={page.checkerHeading} />
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {page.highlights.map((item) => (
              <div key={item.heading} className="rounded-xl border border-slate-200 bg-white p-5">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                <h2 className="mt-3 text-base font-bold text-slate-950">{item.heading}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-center text-2xl font-extrabold text-slate-950">
          Transparent self-serve pricing for {SITE_NAME}
        </h2>
        <div className="mt-8">
          <PricingGrid />
        </div>
      </section>

      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-2xl font-extrabold text-slate-950">Frequently Asked Questions</h2>
          <dl className="mt-6 space-y-5">
            {page.faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 bg-white p-5">
                <dt className="text-sm font-bold text-slate-950">{faq.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-slate-700">{faq.a}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap gap-3 text-xs font-semibold text-blue-800">
            <Link href="/free-pdf-accessibility-checker" className="underline">
              Free veraPDF Checker
            </Link>
            <Link href="/canvas-ally-pdf-fixer" className="underline">
              Canvas Ally Fixer
            </Link>
            <Link href="/pdf-to-accessible-html" className="underline">
              PDF to WCAG HTML
            </Link>
            <Link href="/guides/ada-title-ii-april-2027-checklist" className="underline">
              ADA Title II April 2027 Checklist
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
