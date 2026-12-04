import Link from "next/link";
import { ArrowRight, Download, FileText, Plus, ShieldCheck } from "lucide-react";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { listUserDocuments, serializeDocumentSummaryForClient } from "@/lib/a11y/documents";
import { SignOutButton } from "@/components/sign-out-button";
import { DashboardDeleteAction } from "@/components/dashboard-delete-action";

export const dynamic = "force-dynamic";

function triageBadge(tier: string | null) {
  if (tier === "red") {
    return (
      <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-900">
        Blocked
      </span>
    );
  }
  if (tier === "yellow") {
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-950">
        Guided
      </span>
    );
  }
  if (tier === "green") {
    return (
      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
        Standard
      </span>
    );
  }
  return null;
}

export default async function DashboardPage() {
  const session = await requireSession("/dashboard");
  const bindings = await getBindings();

  const wallet = bindings
    ? await ensureWallet(bindings.db, session.user.id)
    : { pageCredits: 0, planTier: "free" };
  const rows = bindings ? await listUserDocuments(bindings.db, session.user.id, 50) : [];
  const docs = rows.map(serializeDocumentSummaryForClient);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-600">{session.user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm">
            <span className="text-slate-700">Available Credits: </span>
            <strong className="text-blue-900">{wallet.pageCredits} pages</strong>
          </div>
          <Link
            href="/pricing"
            className="rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-bold text-white hover:bg-blue-800"
          >
            Buy More Pages
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New PDF
          </Link>
          <SignOutButton />
        </div>
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-950">Your Documents ({docs.length})</h2>
        {docs.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-2 font-semibold text-slate-900">No PDFs remediated yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Upload any PDF on the home checker to audit with veraPDF and fix it in seconds.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              Audit Your First PDF
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                  <th scope="col" className="px-4 py-3">Document</th>
                  <th scope="col" className="px-4 py-3">Pages</th>
                  <th scope="col" className="px-4 py-3">Before → After</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-950">{d.filename}</span>
                        {triageBadge(d.triageTier)}
                      </div>
                      {d.pageRangeStart && d.pageRangeEnd && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          Split range: pp. {d.pageRangeStart}–{d.pageRangeEnd}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{d.pageCount}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {d.beforeFailedChecks !== null ? (
                        d.status === "verified" ? (
                          <span className="text-emerald-800">
                            {d.beforeFailedChecks} → 0 errors
                          </span>
                        ) : (
                          <span className="text-red-700">{d.beforeFailedChecks} failures</span>
                        )
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {d.status === "verified" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Verified 0 Errors
                        </span>
                      ) : d.creditsRefunded ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                          Credits Refunded
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {d.status.replace("_", " ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          href={`/documents/${d.id}`}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          Open Studio
                        </Link>
                        {d.status === "verified" && (d.hasZip || d.hasOutputs) && (
                          <a
                            href={`/api/documents/${d.id}/download?format=${d.hasZip ? "zip" : "pdf"}`}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            {d.hasZip ? "ZIP" : "PDF"}
                          </a>
                        )}
                        <DashboardDeleteAction documentId={d.id} filename={d.filename} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
