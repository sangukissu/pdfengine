import type { D1Like } from "../cf/bindings";
import { FREE_TRIAL_MAX_PAGES, findFreeTrialByDocument } from "./free-trial";
import {
  triageSchema,
  type AuditReport,
  type TriageResult,
  type TriageTier,
  type VeraPdfSummary,
} from "./ast-schema";
export {
  deleteDocumentWithRefcount,
  deleteR2PrefixPaginated,
  type DeletableDocumentRef,
} from "./storage-cleanup";

export type DocumentStatus =
  | "uploading"
  | "auditing"
  | "audited"
  | "previewing"
  | "processing"
  | "review"
  | "review_ready"
  | "compiling"
  | "verified"
  | "failed";

export interface DocumentRow {
  id: string;
  userId: string | null;
  anonTokenHash: string | null;
  filename: string;
  fileSizeBytes: number;
  pageCount: number;
  r2SourceKey: string;
  status: DocumentStatus;
  pagesProcessed: number;
  creditsCharged: number;
  creditsRefunded: number;
  isScanned: number;
  isFormPdf: number;
  detectedLang: string;
  sourceSha256: string | null;
  auditBeforeJson: string | null;
  auditAfterJson: string | null;
  previewHtml: string | null;
  previewVerapdfJson: string | null;
  astR2Key: string | null;
  outputPdfR2Key: string | null;
  outputHtmlR2Key: string | null;
  outputCanvasHtmlR2Key: string | null;
  outputCertR2Key: string | null;
  wordRecallMin: number | null;
  repairPassUsed: number;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  // V2 columns (0002_v2_triage_and_assets.sql)
  triageTier: TriageTier | null;
  triageMode: string | null;
  triageJson: string | null;
  beforeFailedChecks: number | null;
  beforeScore: number | null;
  previewR2Key: string | null;
  previewPage: number | null;
  outputWebFormR2Key: string | null;
  outputZipR2Key: string | null;
  outputVersion: number;
  firstVerifiedAt: string | null;
  parentDocumentId: string | null;
  pageRangeStart: number | null;
  pageRangeEnd: number | null;
  ownerRestrictionAck: number;
}

export interface DocumentSummaryRow {
  id: string;
  userId: string | null;
  filename: string;
  fileSizeBytes: number;
  pageCount: number;
  status: DocumentStatus;
  pagesProcessed: number;
  creditsCharged: number;
  creditsRefunded: number;
  isScanned: number;
  isFormPdf: number;
  detectedLang: string;
  triageTier: TriageTier | null;
  triageMode: string | null;
  beforeFailedChecks: number | null;
  beforeScore: number | null;
  outputPdfR2Key: string | null;
  outputHtmlR2Key: string | null;
  outputZipR2Key: string | null;
  outputWebFormR2Key: string | null;
  outputVersion: number;
  firstVerifiedAt: string | null;
  parentDocumentId: string | null;
  pageRangeStart: number | null;
  pageRangeEnd: number | null;
  wordRecallMin: number | null;
  repairPassUsed: number;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Strips inline base64 data URIs from AuditReport before persisting in D1 so rows stay <50 KB.
 */
export function stripAuditBase64(audit: AuditReport): AuditReport {
  // The engine's cost meter is ours, never the customer's: it goes to engine_runs only.
  const { meter: _meter, ...rest } = audit as AuditReport & { meter?: unknown };
  void _meter;
  return {
    ...rest,
    page1_thumbnail_data_uri: null,
  };
}

export function parseDocumentTriage(
  doc: Pick<DocumentRow, "triageJson" | "auditBeforeJson">
): TriageResult | null {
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

export async function getDocumentById(db: D1Like, id: string): Promise<DocumentRow | null> {
  return db
    .prepare(`SELECT * FROM "documents" WHERE "id" = ?`)
    .bind(id)
    .first<DocumentRow>();
}

/**
 * Slim summary query for Dashboard & GET /api/documents (zero JSON blobs, zero HTML).
 */
export async function listUserDocuments(
  db: D1Like,
  userId: string,
  limit = 50
): Promise<DocumentSummaryRow[]> {
  const { results } = await db
    .prepare(
      `SELECT
         "id", "userId", "filename", "fileSizeBytes", "pageCount", "status",
         "pagesProcessed", "creditsCharged", "creditsRefunded",
         "isScanned", "isFormPdf", "detectedLang",
         "triageTier", "triageMode", "beforeFailedChecks", "beforeScore",
         "outputPdfR2Key", "outputHtmlR2Key", "outputZipR2Key", "outputWebFormR2Key",
         "outputVersion", "firstVerifiedAt", "parentDocumentId",
         "pageRangeStart", "pageRangeEnd",
         "wordRecallMin", "repairPassUsed", "errorCode", "errorMessage",
         "createdAt", "updatedAt"
       FROM "documents"
       WHERE "userId" = ?
       ORDER BY "createdAt" DESC
       LIMIT ?`
    )
    .bind(userId, limit)
    .all<DocumentSummaryRow>();
  return results;
}

/** The document, if the signed-in caller owns it. Every document belongs to an account. */
export async function authorizeDocumentAccess(
  db: D1Like,
  documentId: string,
  userId: string | null
): Promise<DocumentRow | null> {
  if (!userId) return null;
  const doc = await getDocumentById(db, documentId);
  return doc && doc.userId === userId ? doc : null;
}

/** Once ownership is checked, both compilation and download use the same fix. */
export async function hasDocumentFix(db: D1Like, doc: DocumentRow): Promise<boolean> {
  if (!doc.userId || doc.creditsRefunded !== 0) return false;
  if (doc.creditsCharged > 0) return true;

  // Free jobs never debit the wallet. Only the original, complete PDF owns the claim.
  if (
    doc.creditsCharged !== 0 || doc.parentDocumentId ||
    doc.pageCount < 1 || doc.pageCount > FREE_TRIAL_MAX_PAGES ||
    doc.pageRangeStart !== 1 || doc.pageRangeEnd !== doc.pageCount
  ) return false;

  const claim = await findFreeTrialByDocument(db, doc.id);
  return claim?.userId === doc.userId && claim.pages === doc.pageCount;
}

export function serializeDocumentSummaryForClient(doc: DocumentSummaryRow) {
  return {
    id: doc.id,
    filename: doc.filename,
    fileSizeBytes: doc.fileSizeBytes,
    pageCount: doc.pageCount,
    status: doc.status,
    pagesProcessed: doc.pagesProcessed,
    creditsCharged: doc.creditsCharged,
    creditsRefunded: doc.creditsRefunded === 1,
    isScanned: doc.isScanned === 1,
    isFormPdf: doc.isFormPdf === 1,
    detectedLang: doc.detectedLang,
    triageTier: doc.triageTier,
    triageMode: doc.triageMode,
    beforeFailedChecks: doc.beforeFailedChecks,
    beforeScore: doc.beforeScore,
    wordRecallMin: doc.wordRecallMin,
    repairPassUsed: doc.repairPassUsed === 1,
    hasOutputs: Boolean(doc.outputPdfR2Key && doc.outputHtmlR2Key),
    hasZip: Boolean(doc.outputZipR2Key),
    hasWebForm: Boolean(doc.outputWebFormR2Key),
    outputVersion: doc.outputVersion ?? 0,
    firstVerifiedAt: doc.firstVerifiedAt,
    parentDocumentId: doc.parentDocumentId,
    pageRangeStart: doc.pageRangeStart,
    pageRangeEnd: doc.pageRangeEnd,
    errorCode: doc.errorCode,
    errorMessage: doc.errorMessage,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeDocumentForClient(doc: DocumentRow) {
  let auditBefore: AuditReport | null = null;
  let auditAfter: VeraPdfSummary | null = null;
  let previewVerapdf: VeraPdfSummary | null = null;

  try {
    if (doc.auditBeforeJson) auditBefore = JSON.parse(doc.auditBeforeJson);
  } catch {}
  try {
    if (doc.auditAfterJson) auditAfter = JSON.parse(doc.auditAfterJson);
  } catch {}
  try {
    if (doc.previewVerapdfJson) previewVerapdf = JSON.parse(doc.previewVerapdfJson);
  } catch {}
  const triage = parseDocumentTriage(doc);

  return {
    id: doc.id,
    filename: doc.filename,
    fileSizeBytes: doc.fileSizeBytes,
    pageCount: doc.pageCount,
    status: doc.status,
    pagesProcessed: doc.pagesProcessed,
    creditsCharged: doc.creditsCharged,
    creditsRefunded: doc.creditsRefunded === 1,
    isScanned: doc.isScanned === 1,
    isFormPdf: doc.isFormPdf === 1,
    detectedLang: doc.detectedLang,
    sourceSha256: doc.sourceSha256,
    triageTier: doc.triageTier ?? triage?.tier ?? null,
    triageMode: doc.triageMode ?? triage?.mode ?? null,
    triage,
    beforeFailedChecks: doc.beforeFailedChecks ?? auditBefore?.verapdf?.failed_checks ?? null,
    beforeScore: doc.beforeScore ?? auditBefore?.score_0_100 ?? null,
    previewPage: doc.previewPage,
    wordRecallMin: doc.wordRecallMin,
    repairPassUsed: doc.repairPassUsed === 1,
    auditBefore,
    auditAfter,
    previewHtml: doc.previewHtml,
    previewVerapdf,
    hasOutputs: Boolean(doc.outputPdfR2Key && doc.outputHtmlR2Key),
    hasZip: Boolean(doc.outputZipR2Key),
    hasWebForm: Boolean(doc.outputWebFormR2Key),
    outputVersion: doc.outputVersion ?? 0,
    firstVerifiedAt: doc.firstVerifiedAt,
    parentDocumentId: doc.parentDocumentId,
    pageRangeStart: doc.pageRangeStart,
    pageRangeEnd: doc.pageRangeEnd,
    ownerRestrictionAck: doc.ownerRestrictionAck === 1,
    errorCode: doc.errorCode,
    errorMessage: doc.errorMessage,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}
