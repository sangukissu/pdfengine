import crypto from "crypto";
import { cookies } from "next/headers";
import type { D1Like } from "../cf/bindings";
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

export const ANON_COOKIE_NAME = "a11ypdf_anon_sid";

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

function anonSecret(): string {
  const secret =
    process.env.BETTER_AUTH_SECRET?.trim() || process.env.ENGINE_SHARED_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production" || process.env.ENVIRONMENT === "production") {
    throw new Error(
      "Fail-closed security error: BETTER_AUTH_SECRET must be set in production"
    );
  }
  return "a11ypdf-local-anon-secret";
}

export function hashAnonToken(raw: string): string {
  return crypto.createHmac("sha256", anonSecret()).update(raw).digest("base64url");
}

export async function getOrCreateAnonCookie(): Promise<{
  rawToken: string;
  tokenHash: string;
  isNew: boolean;
}> {
  const store = await cookies();
  const existing = store.get(ANON_COOKIE_NAME)?.value?.trim();
  if (existing && existing.length >= 24) {
    return { rawToken: existing, tokenHash: hashAnonToken(existing), isNew: false };
  }
  const rawToken = crypto.randomBytes(24).toString("base64url");
  return { rawToken, tokenHash: hashAnonToken(rawToken), isNew: true };
}

export async function readAnonTokenHash(): Promise<string | null> {
  const store = await cookies();
  const existing = store.get(ANON_COOKIE_NAME)?.value?.trim();
  if (!existing || existing.length < 24) return null;
  return hashAnonToken(existing);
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

/**
 * Verifies caller owns the document (via Better Auth userId OR anonymous session cookie).
 * If an authenticated user accesses a document created under their own anonymous cookie,
 * automatically attaches the document to their account!
 */
export async function authorizeDocumentAccess(
  db: D1Like,
  documentId: string,
  userId: string | null,
  anonTokenHash: string | null
): Promise<DocumentRow | null> {
  const doc = await getDocumentById(db, documentId);
  if (!doc) return null;

  if (userId && doc.userId === userId) {
    return doc;
  }

  if (anonTokenHash && doc.anonTokenHash === anonTokenHash) {
    if (userId && !doc.userId) {
      const now = new Date().toISOString();
      await db
        .prepare(
          `UPDATE "documents" SET "userId" = ?, "expiresAt" = NULL, "updatedAt" = ? WHERE "id" = ?`
        )
        .bind(userId, now, doc.id)
        .run();
      return { ...doc, userId, expiresAt: null, updatedAt: now };
    }
    return doc;
  }

  return null;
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
