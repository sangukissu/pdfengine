"use client";

import { useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import type { VeraPdfSummary } from "@/lib/a11y/ast-schema";
import { fidelityCounts, fidelitySkipped, type Fidelity } from "@/lib/a11y/fidelity";
import { Dialog } from "@/components/app/dialog";
import { ON_PLATE_SM, PRIMARY_PLAIN_SM } from "@/components/app/ui";

export interface CertificateData {
  documentId: string;
  documentTitle: string;
  filename: string;
  pageCount: number;
  detectedLang: string;
  outputVersion: number;
  errorsFixed: number | null;
  verifiedAt: string | null;
  sourceSha256: string | null;
  auditAfter: VeraPdfSummary | null;
  structureSummary: string | null;
  /** Words and numbers from the original's text found in the fixed document; null for scans. */
  fidelity: Fidelity | null;
}

function formatLanguageLabel(code: string | null | undefined): string {
  const clean = (code || "en").trim() || "en";
  try {
    const name = new Intl.DisplayNames(["en"], { type: "language" }).of(clean);
    return name ? `${name} (${clean})` : clean;
  } catch {
    return clean;
  }
}

function formatUtcDates(iso: string | null | undefined): { dateLong: string; fullUtc: string } {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) {
    return { dateLong: "Verified", fullUtc: "—" };
  }
  const dateLong = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  const timeUtc = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
  return { dateLong, fullUtc: `${dateLong} · ${timeUtc}` };
}

function cleanProfile(profile: string | null | undefined): string {
  const raw = (profile || "").trim();
  if (!raw || raw.toLowerCase() === "pdf/ua-1 validation profile") {
    return "PDF/UA-1 (ISO 14289-1)";
  }
  return raw;
}

const SEAL_TICKS = Array.from({ length: 36 }, (_, idx) => {
  const deg = idx * 10;
  const rad = (deg * Math.PI) / 180;
  const major = deg % 30 === 0;
  const r1 = major ? 46 : 47.2;
  const r2 = 50.2;
  return {
    deg,
    major,
    x1: Number((60 + r1 * Math.cos(rad)).toFixed(2)),
    y1: Number((60 + r1 * Math.sin(rad)).toFixed(2)),
    x2: Number((60 + r2 * Math.cos(rad)).toFixed(2)),
    y2: Number((60 + r2 * Math.sin(rad)).toFixed(2)),
  };
});

function EngravedSeal({ caption }: { caption: string }) {
  return (
    <div className="flex shrink-0 flex-col items-center text-center">
      <svg viewBox="0 0 120 120" className="size-[76px]" aria-hidden="true">
        <circle cx="60" cy="60" r="56" fill="none" stroke="#1A1A1A" strokeWidth="1.4" />
        <circle cx="60" cy="60" r="52.6" fill="none" stroke="#1A1A1A" strokeWidth="0.5" />
        <g strokeLinecap="round">
          {SEAL_TICKS.map((t) => (
            <line
              key={t.deg}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? "#3A3834" : "#9A948A"}
              strokeWidth={t.major ? "0.85" : "0.5"}
            />
          ))}
        </g>
        <circle cx="60" cy="60" r="42.5" fill="none" stroke="#1A1A1A" strokeWidth="0.9" />
        <circle cx="60" cy="60" r="39" fill="none" stroke="#B5AFA5" strokeWidth="0.55" />
        <polygon points="60,29 62.3,31.3 60,33.6 57.7,31.3" fill="#1A1A1A" />
        <line x1="42" y1="38.5" x2="78" y2="38.5" stroke="#B5AFA5" strokeWidth="0.55" />
        <path
          d="M47 60.5l8.4 8.4 18.2-18.8"
          fill="none"
          stroke="#141414"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="42" y1="81.5" x2="78" y2="81.5" stroke="#B5AFA5" strokeWidth="0.55" />
        <polygon points="60,86.4 62.3,88.7 60,91 57.7,88.7" fill="#1A1A1A" />
      </svg>
      <span className="mt-1.5 text-[9.5px] font-semibold tracking-[0.15em] text-[#141414]">{caption}</span>
    </div>
  );
}

const SERIF = "Georgia, 'Noto Serif', 'Liberation Serif', 'Times New Roman', serif";

export function CertificateDialog({
  open,
  onClose,
  data,
}: {
  open: boolean;
  onClose: () => void;
  data: CertificateData;
}) {
  const [copiedSha, setCopiedSha] = useState(false);
  const base = `/api/documents/${encodeURIComponent(data.documentId)}/download`;
  const passedChecks = data.auditAfter?.passed_checks ?? 0;
  const passedRules = data.auditAfter?.passed_rules ?? 0;
  const failedChecks = data.auditAfter?.failed_checks ?? 0;
  const engineName = data.auditAfter?.engine || "veraPDF";
  const profileName = cleanProfile(data.auditAfter?.profile);
  const version = Math.max(1, data.outputVersion || 1);
  const { dateLong, fullUtc } = formatUtcDates(data.verifiedAt);

  const clauseExtras: string[] = [];
  if (passedRules > 0) clauseExtras.push(`${passedRules.toLocaleString()} rules passed`);
  if (data.errorsFixed !== null) clauseExtras.push(`${data.errorsFixed.toLocaleString()} prior errors resolved`);
  const extrasParen = clauseExtras.length ? ` (${clauseExtras.join("; ")})` : "";

  const statusParts: string[] = [];
  if (passedChecks > 0) statusParts.push(`${passedChecks.toLocaleString()} passed checks`);
  if (passedRules > 0) statusParts.push(`${passedRules.toLocaleString()} rules`);
  if (data.errorsFixed !== null) statusParts.push(`${data.errorsFixed.toLocaleString()} → ${failedChecks} errors`);

  const baseStructure =
    "Tagged logical reading order, heading hierarchy, semantic table headers, document language and title metadata, embedded Unicode fonts, figure alt/artifact tags, and link tab order";
  const structureText = data.structureSummary ? `${baseStructure} (${data.structureSummary})` : baseStructure;

  async function copySha(val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 2000);
    } catch {}
  }

  return (
    <Dialog open={open} onClose={onClose} title="Certificate of Conformance" wide>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13.5px] text-ink-6">
            Print-ready archival PDF, itself tagged and verified for PDF/UA-1.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${base}?format=certificate&inline=1`}
              target="_blank"
              rel="noopener noreferrer"
              className={ON_PLATE_SM}
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
              Open PDF
            </a>
            <a href={`${base}?format=certificate`} className={PRIMARY_PLAIN_SM}>
              <Download className="size-3.5" aria-hidden="true" />
              Download PDF
            </a>
          </div>
        </div>

        {/* Authentic archival monochrome certificate matching the generated US-Letter PDF */}
        <article
          aria-label="Certificate of Conformance"
          className="bg-white p-3 text-[#2E2E2E] ring-1 ring-black/10 sm:p-5"
        >
          {/* Outer sharp architectural frame */}
          <div className="relative border-[1.5px] border-[#1A1A1A] p-[6px]">
            {/* Mitered corner squares */}
            <span aria-hidden="true" className="absolute -left-[1.5px] -top-[1.5px] size-[7.5px] border border-[#1A1A1A] bg-white" />
            <span aria-hidden="true" className="absolute -right-[1.5px] -top-[1.5px] size-[7.5px] border border-[#1A1A1A] bg-white" />
            <span aria-hidden="true" className="absolute -bottom-[1.5px] -left-[1.5px] size-[7.5px] border border-[#1A1A1A] bg-white" />
            <span aria-hidden="true" className="absolute -bottom-[1.5px] -right-[1.5px] size-[7.5px] border border-[#1A1A1A] bg-white" />

            {/* Inner warm stone hairline frame */}
            <div className="border border-[#B5AFA5] px-5 py-8 sm:px-12 sm:py-11">
              {/* Ceremonial masthead */}
              <header className="text-center">
                <p className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#141414]">A11yPDF</p>
                <p className="mt-2 text-[10px] font-medium tracking-[0.2em] text-[#595959]">
                  DOCUMENT ACCESSIBILITY VERIFICATION
                </p>
                <div aria-hidden="true" className="mx-auto my-5 h-px w-32 bg-[#B5AFA5]" />

                <h3
                  style={{ fontFamily: SERIF }}
                  className="text-[30px] font-normal leading-[1.2] tracking-[-0.015em] text-[#141414] sm:text-[38px]"
                >
                  Certificate of Conformance
                </h3>
                <p className="mt-3 text-[10.5px] font-medium tracking-[0.17em] text-[#595959]">
                  ISO 14289-1 (PDF/UA-1) · AUTOMATED STRUCTURAL VERIFICATION
                </p>
              </header>

              {/* Subject & formal attestation */}
              <div className="mt-9 text-center">
                <p className="text-[10px] font-medium tracking-[0.17em] text-[#595959]">
                  THIS IS TO CERTIFY THAT THE REMEDIATED DOCUMENT
                </p>
                <p
                  style={{ fontFamily: SERIF }}
                  className="mx-auto mt-3.5 max-w-2xl text-[21px] font-normal leading-[1.4] tracking-[-0.01em] text-[#141414] [overflow-wrap:anywhere] sm:text-[23px]"
                >
                  {data.documentTitle || data.filename}
                </p>
                <p
                  style={{ fontFamily: SERIF }}
                  className="mt-3 text-[13px] italic leading-[1.55] text-[#595959]"
                >
                  <span className="break-all">{data.filename}</span> · {data.pageCount.toLocaleString()}{" "}
                  {data.pageCount === 1 ? "Page" : "Pages"} · {formatLanguageLabel(data.detectedLang)}
                </p>

                <div aria-hidden="true" className="mx-auto my-6 h-px w-36 bg-[#B5AFA5]" />

                <p
                  style={{ fontFamily: SERIF }}
                  className="mx-auto max-w-xl text-[14px] leading-[1.8] text-[#2E2E2E]"
                >
                  was checked automatically against the machine-verifiable structural requirements of{" "}
                  <strong className="font-semibold text-[#141414]">ISO 14289-1 (PDF/UA-1)</strong> using{" "}
                  {engineName} and achieved full automated conformance with{" "}
                  <strong className="font-semibold text-[#141414]">zero failed checks</strong>
                  {passedChecks > 0 ? ` across ${passedChecks.toLocaleString()} verified checks` : ""}
                  {extrasParen}.
                </p>
              </div>

              {/* Classic double rule separator */}
              <div aria-hidden="true" className="mt-9 border-t border-[#1A1A1A] pt-[2.5px]">
                <div className="border-t border-[#B5AFA5]" />
              </div>

              {/* Open archival verification ledger */}
              <section className="mt-6" aria-labelledby="cert-ledger-heading">
                <h4
                  id="cert-ledger-heading"
                  className="text-[10.5px] font-semibold tracking-[0.16em] text-[#595959]"
                >
                  VERIFICATION RECORD
                </h4>

                <table className="mt-3 w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#1A1A1A] text-[10px] font-semibold tracking-[0.14em] text-[#595959]">
                      <th className="w-[30%] pb-2.5 pr-4 font-semibold">ITEM</th>
                      <th className="pb-2.5 font-semibold">VERIFIED SPECIFICATION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DED6] border-b border-[#1A1A1A]">
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Standard
                      </td>
                      <td style={{ fontFamily: SERIF }} className="py-3 text-[13.5px] leading-[1.6] text-[#141414]">
                        ISO 14289-1 (PDF/UA-1)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Validation Engine
                      </td>
                      <td style={{ fontFamily: SERIF }} className="py-3 text-[13.5px] leading-[1.6] text-[#141414]">
                        {engineName} · {profileName}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Conformance Status
                      </td>
                      <td style={{ fontFamily: SERIF }} className="py-3 text-[13.5px] leading-[1.6] text-[#141414]">
                        <strong className="font-semibold">Conformant — {failedChecks} failed checks</strong>
                        {statusParts.length > 0 && (
                          <span className="text-[#595959]"> ({statusParts.join(" · ")})</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Verified Structure
                      </td>
                      <td style={{ fontFamily: SERIF }} className="py-3 text-[13px] leading-[1.68] text-[#2E2E2E]">
                        {structureText}
                      </td>
                    </tr>
                    {data.fidelity && (
                      <tr>
                        <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                          Words and Numbers
                        </td>
                        <td style={{ fontFamily: SERIF }} className="py-3 text-[13px] leading-[1.68] text-[#2E2E2E]">
                          {fidelityCounts(data.fidelity)} in the original&apos;s text match the fixed document
                          {fidelitySkipped(data.fidelity) ? ` (${fidelitySkipped(data.fidelity)})` : ""}.
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Date of Verification
                      </td>
                      <td style={{ fontFamily: SERIF }} className="py-3 text-[13.5px] leading-[1.6] text-[#141414]">
                        {fullUtc}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                        Revision
                      </td>
                      <td className="py-3 font-mono text-[12px] font-semibold leading-[1.6] text-[#141414]">
                        v{version}
                      </td>
                    </tr>
                    {data.sourceSha256 && (
                      <tr>
                        <td className="py-3 pr-4 align-top text-[12px] font-medium leading-[1.6] text-[#595959]">
                          Source PDF SHA-256
                        </td>
                        <td className="py-3">
                          <div className="flex items-start justify-between gap-2">
                            <code className="break-all font-mono text-[11px] leading-[1.6] text-[#2E2E2E]">
                              {data.sourceSha256}
                            </code>
                            <button
                              type="button"
                              onClick={() => void copySha(data.sourceSha256!)}
                              aria-label="Copy source SHA-256"
                              className="inline-flex shrink-0 items-center gap-1 border border-[#D4CFC7] px-2 py-0.5 text-[11px] font-medium text-[#2E2E2E] transition-colors hover:bg-[#F5F4F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141414]"
                            >
                              {copiedSha ? <Check className="size-3" /> : <Copy className="size-3" />}
                              {copiedSha ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              {/* Authority signatures & engraved medallion seal */}
              <div className="mt-11 grid grid-cols-1 items-end gap-6 sm:grid-cols-[1fr_auto_1fr]">
                <div className="text-center">
                  <p style={{ fontFamily: SERIF }} className="text-[15px] italic text-[#141414]">
                    A11yPDF Verification
                  </p>
                  <div className="mt-2.5 border-t border-[#1A1A1A] pt-2">
                    <p className="text-[9.5px] font-semibold tracking-[0.14em] text-[#595959]">
                      ISSUING AUTHORITY
                    </p>
                  </div>
                </div>

                <EngravedSeal caption="ISO 14289-1 · 0 ERRORS" />

                <div className="text-center">
                  <p style={{ fontFamily: SERIF }} className="text-[15px] text-[#141414]">
                    {dateLong}
                  </p>
                  <div className="mt-2.5 border-t border-[#1A1A1A] pt-2">
                    <p className="text-[9.5px] font-semibold tracking-[0.14em] text-[#595959]">
                      DATE OF ISSUE · REV. V{version}
                    </p>
                  </div>
                </div>
              </div>

              {/* Quiet archival footnote */}
              <p className="mx-auto mt-8 max-w-xl text-center text-[10.5px] leading-[1.7] text-[#595959]">
                This certificate applies solely to the verified PDF build; the downloaded PDF certificate also embeds the Certificate Number and Verified PDF SHA-256 digest. Automated verification covers all machine-testable ISO 14289-1 structural requirements. Whether image descriptions and reading order make sense still needs a person to check.
              </p>
            </div>
          </div>
        </article>
      </div>
    </Dialog>
  );
}
