import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { SITE_NAME, getDaysUntilAdaDeadline } from "@/data/site";
import { PdfCheckerWidget } from "@/components/pdf-checker-widget";
import { PricingGrid } from "@/components/pricing-grid";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const daysLeft = getDaysUntilAdaDeadline();

  return (
    <div>
      {/* Urgency Strip */}
      <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-semibold text-amber-950 sm:text-sm">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-amber-700" aria-hidden="true" />
          US DOJ ADA Title II Deadline (April 26, 2027):{" "}
          <strong className="underline">{daysLeft} days left</strong> for 50,000+ public entities,
          universities &amp; school districts • EU EAA active now
        </span>
      </div>

      {/* Hero + Embedded Free veraPDF Checker */}
      <section className="mx-auto max-w-5xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Verified by veraPDF (ISO 14289-1) — Automatic Credit Refund If 0-Error Gate Fails
          </p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            Turn failing &amp; scanned PDFs into 0-error PDF/UA-1 and WCAG 2.1 AA HTML
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-700 sm:text-lg">
            Stop fighting Adobe Acrobat&apos;s fragile tag tree or paying $5–$25 per page for manual
            remediation. Audit any PDF free with <strong>veraPDF</strong>, review headings, tables,
            math &amp; cropped figures in 30 seconds, and export verified accessible files ready for{" "}
            <strong>Canvas Ally</strong>, WordPress, and ADA Title II.
          </p>
        </div>

        <div className="mt-8">
          <PdfCheckerWidget />
        </div>
      </section>

      {/* Transparent Comparison Table */}
      <section className="border-y border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold text-slate-950 sm:text-3xl">
            Why universities, web agencies &amp; clerks switch to {SITE_NAME}
          </h2>
          <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-slate-900">
                  <th scope="col" className="px-4 py-3 font-bold">Option</th>
                  <th scope="col" className="px-4 py-3 font-bold">Real Cost</th>
                  <th scope="col" className="px-4 py-3 font-bold">Turnaround</th>
                  <th scope="col" className="px-4 py-3 font-bold">Key Catch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr className="bg-blue-50/40">
                  <th scope="row" className="px-4 py-3.5 font-bold text-blue-900">
                    {SITE_NAME} (Self-Serve)
                  </th>
                  <td className="px-4 py-3.5 font-bold text-emerald-800">
                    $0.17 – $0.38 / page ($19 pack)
                  </td>
                  <td className="px-4 py-3.5 font-semibold">~60 seconds</td>
                  <td className="px-4 py-3.5 text-slate-700">
                    Clean reflowable rebuild + 30s visual review + <strong>0-error veraPDF gate</strong>
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-slate-900">
                    Manual Remediation Vendors
                  </th>
                  <td className="px-4 py-3.5">$5 – $25 / page</td>
                  <td className="px-4 py-3.5">3 – 10 business days</td>
                  <td className="px-4 py-3.5 text-slate-600">
                    A single 20-page syllabus costs $100–$500
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-slate-900">
                    Equidox / CommonLook / DocAccess
                  </th>
                  <td className="px-4 py-3.5">$2,000 – $15,000+ / yr</td>
                  <td className="px-4 py-3.5">Weeks of sales calls</td>
                  <td className="px-4 py-3.5 text-slate-600">
                    &ldquo;Book a Demo&rdquo; enterprise lock-in; exceeds P-card limits
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="px-4 py-3.5 font-semibold text-slate-900">
                    Adobe Acrobat Pro Manual Tagging
                  </th>
                  <td className="px-4 py-3.5">$240/yr + hours of staff time</td>
                  <td className="px-4 py-3.5">1 – 6 hours / PDF</td>
                  <td className="px-4 py-3.5 text-slate-600">
                    Fragile tag tree; passing Acrobat Checker still fails veraPDF &amp; PAC
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Honest Scope Boundary */}
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-950">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              Built for 90% of your ADA Title II backlog
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li>• Course syllabi, scanned book chapters, academic readings &amp; STEM handouts</li>
              <li>• City council agendas, board minutes, public notices, policies &amp; handbooks</li>
              <li>• Annual reports, research whitepapers, and PowerPoint decks exported to PDF</li>
              <li>• Outputs BOTH a <strong>0-error PDF/UA-1 file</strong> AND clean <strong>WCAG 2.1 AA HTML</strong> (with Canvas LMS copy-paste!)</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-950">
              <AlertCircle className="h-5 w-5 text-slate-700" aria-hidden="true" />
              What we tell you upfront (zero hype)
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Instead of hacking fragile tag pointers inside broken PDFs, {SITE_NAME} extracts 100%
              of your text, tables, math, links, and real cropped figures and compiles a clean,
              high-contrast, <strong>reflowable</strong> accessible document + HTML.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              If your PDF is an interactive fillable government AcroForm or a millimeter-locked
              graphic poster, our free checker warns you <strong>before</strong> you spend a single
              credit.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-slate-200 bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-950">
              Transparent, P-card friendly pricing
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Unlimited free veraPDF checks. Pay only when you fix and download verified 0-error
              files.
            </p>
          </div>
          <div className="mt-10">
            <PricingGrid />
          </div>
        </div>
      </section>

      {/* Internal SEO Links */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h2 className="text-lg font-bold text-slate-950">Popular Compliance Workflows</h2>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["/canvas-ally-pdf-fixer", "Fix Red Canvas Ally PDF Scores"],
            ["/pdf-to-accessible-html", "Convert PDF to WCAG 2.1 AA HTML"],
            ["/guides/scanned-course-syllabi", "Make Scanned Syllabi ADA Compliant"],
            ["/guides/municipal-board-agendas", "Municipal Board Agendas (Title II)"],
            ["/alternatives/equidox", "Self-Serve Equidox Alternative"],
            ["/alternatives/adobe-acrobat-accessibility", "Escape Adobe Acrobat Tag Trees"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="rounded-lg border border-slate-200 px-4 py-3 font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-800"
            >
              {label} →
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
