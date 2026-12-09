import { triageSchema, type AuditReport, type TriageResult } from "./ast-schema";

import { MAX_PAGES_PER_JOB } from "./limits";

export { MAX_PAGES_PER_JOB, MAX_TOTAL_PAGES } from "./limits";

export interface RemediateRequestOptions {
  allowHtmlConversion?: boolean;
  acknowledgeOwnerRestricted?: boolean;
  pageRangeStart?: number;
  pageRangeEnd?: number;
  useFreeTrial?: boolean;
}

export interface RemediateTriageInput {
  pageCount: number;
  triageTier?: string | null;
  triageMode?: string | null;
  triageJson?: string | null;
  auditBeforeJson?: string | null;
  pageRangeStart?: number | null;
  pageRangeEnd?: number | null;
  ownerRestrictionAck?: number | null;
}

export type RemediateValidationResult =
  | {
      ok: true;
      pageRangeStart: number;
      pageRangeEnd: number;
      selectedPages: number;
      ownerRestrictionAck: boolean;
      triage: TriageResult | null;
    }
  | {
      ok: false;
      status: 400 | 422;
      code: string;
      error: string;
      extra?: Record<string, unknown>;
    };

function extractTriage(doc: RemediateTriageInput): TriageResult | null {
  if (doc.triageJson) {
    try {
      const parsed = triageSchema.safeParse(JSON.parse(doc.triageJson));
      if (parsed.success) return parsed.data;
    } catch {}
  }
  if (doc.auditBeforeJson) {
    try {
      const audit = JSON.parse(doc.auditBeforeJson) as AuditReport;
      if (audit.triage) {
        const parsed = triageSchema.safeParse(audit.triage);
        if (parsed.success) return parsed.data;
      }
    } catch {}
  }
  return null;
}

/**
 * Pure server-side Pre-Spend Triage & Page-Range enforcement shared by
 * `POST /api/documents/[id]/remediate` and unit tests.
 */
export function validateRemediateRequest(
  doc: RemediateTriageInput,
  body: RemediateRequestOptions = {}
): RemediateValidationResult {
  const triage = extractTriage(doc);
  const tier = doc.triageTier || triage?.tier || null;
  const mode = doc.triageMode || triage?.mode || null;

  // 1. Hard Red-tier block (never spend credits on unremediable files)
  if (tier === "red" || triage?.can_remediate === false) {
    return {
      ok: false,
      status: 422,
      code: "TRIAGE_RED_BLOCKED",
      error:
        triage?.headline ||
        "This PDF cannot be automatically remediated. Zero credits were charged.",
      extra: { triageTier: "red", triageMode: mode },
    };
  }

  if (!Number.isInteger(doc.pageCount) || doc.pageCount <= 0) {
    return {
      ok: false,
      status: 400,
      code: "NOT_AUDITED",
      error: "Document must be audited before remediation.",
    };
  }

  // 2. Already-compliant guard (require explicit opt-in for HTML conversion)
  if (mode === "already_compliant" && body.allowHtmlConversion !== true) {
    return {
      ok: false,
      status: 422,
      code: "ALREADY_COMPLIANT",
      error:
        "This PDF already passes PDF/UA-1 with 0 errors. Pass allowHtmlConversion: true to convert to WCAG HTML anyway.",
      extra: { requiresAllowHtmlConversion: true },
    };
  }

  // 3. Owner-restricted legal authorization guard
  const ownerAckAlready = doc.ownerRestrictionAck === 1;
  const ownerAckGiven = body.acknowledgeOwnerRestricted === true || ownerAckAlready;
  if (triage?.requires_owner_ack === true && !ownerAckGiven) {
    return {
      ok: false,
      status: 422,
      code: "OWNER_RESTRICTION_ACK_REQUIRED",
      error:
        "This PDF has owner copy/accessibility restrictions. Confirm you are legally authorized to remediate it.",
      extra: { requiresOwnerAck: true },
    };
  }

  // 4. Page range calculation & 1..50 cap enforcement
  // Note: Split-Part child docs have `pageRangeStart..pageRangeEnd` (e.g. 51..85)
  // while `pageCount` stores the part's length (e.g. 35), so allow up to `maxKnownPage`.
  const maxKnownPage = Math.max(doc.pageCount, doc.pageRangeEnd ?? 0);
  const start =
    body.pageRangeStart !== undefined
      ? Number(body.pageRangeStart)
      : (doc.pageRangeStart ?? 1);
  const end =
    body.pageRangeEnd !== undefined
      ? Number(body.pageRangeEnd)
      : (doc.pageRangeEnd ?? doc.pageCount);

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 1 ||
    end < start ||
    end > maxKnownPage
  ) {
    return {
      ok: false,
      status: 400,
      code: "INVALID_PAGE_RANGE",
      error: `Page range must be integers within 1..${maxKnownPage} (start <= end).`,
      extra: { totalPages: maxKnownPage },
    };
  }

  const selectedPages = end - start + 1;
  const maxPages = Math.min(MAX_PAGES_PER_JOB, triage?.max_pages_per_job ?? MAX_PAGES_PER_JOB);
  if (selectedPages < 1 || selectedPages > maxPages) {
    return {
      ok: false,
      status: 400,
      code: "PAGE_RANGE_LIMIT_EXCEEDED",
      error: `Selected range (${selectedPages} pages) exceeds the ${maxPages}-page limit per job. Select a range of 1–${maxPages} pages.`,
      extra: { maxPagesPerJob: maxPages, totalPages: doc.pageCount, selectedPages },
    };
  }

  return {
    ok: true,
    pageRangeStart: start,
    pageRangeEnd: end,
    selectedPages,
    ownerRestrictionAck: ownerAckGiven,
    triage,
  };
}

/**
 * The page range a fresh paid job reads, once the server has counted the file's pages.
 * The browser counted `claimedPages` and the buyer paid for `claimedStart..claimedEnd`.
 * A range that ran to the last page follows the file's real length (up to one job's 50 pages);
 * any other range is kept, trimmed to the file. Null when the range isn't in the file at all.
 */
export function paidRangeAfterCount(input: {
  claimedPages: number;
  claimedStart: number;
  claimedEnd: number;
  actualPages: number;
}): { start: number; end: number } | null {
  const { claimedPages, claimedStart, claimedEnd, actualPages } = input;
  if (!Number.isInteger(actualPages) || actualPages < 1 || claimedStart < 1 || claimedStart > actualPages) {
    return null;
  }
  const toTheEnd = claimedEnd >= claimedPages;
  const end = toTheEnd
    ? Math.min(actualPages, claimedStart + MAX_PAGES_PER_JOB - 1)
    : Math.min(claimedEnd, actualPages);
  return end >= claimedStart ? { start: claimedStart, end } : null;
}
