import crypto from "crypto";
import type { D1Like } from "../cf/bindings";
import type { TriageResult } from "./ast-schema";

export const SPLIT_MIN_PAGES = 51;
export const SPLIT_MAX_PAGES = 150;
export const SPLIT_CHUNK_SIZE = 50;

export interface SplittableDocument {
  id: string;
  userId: string | null;
  anonTokenHash: string | null;
  filename: string;
  fileSizeBytes: number;
  pageCount: number;
  r2SourceKey: string;
  isScanned: number;
  isFormPdf: number;
  detectedLang: string;
  sourceSha256: string | null;
  auditBeforeJson: string | null;
  triageTier: string | null;
  triageMode: string | null;
  triageJson: string | null;
  beforeFailedChecks: number | null;
  beforeScore: number | null;
  parentDocumentId: string | null;
  ownerRestrictionAck: number;
  expiresAt: string | null;
}

export interface SplitPartSummary {
  id: string;
  partNumber: number;
  filename: string;
  pageCount: number;
  pageRangeStart: number;
  pageRangeEnd: number;
  r2SourceKey: string;
  parentDocumentId: string;
  status: "audited";
}

export type SplitDocumentResult =
  | { ok: true; parentId: string; parts: SplitPartSummary[] }
  | { ok: false; status: 400 | 422; error: string };

/**
 * Splits a 51–150 page audited document into 50-page child document rows
 * sharing the parent's `r2SourceKey` (zero re-upload, refcount-protected on delete).
 */
export async function splitDocumentIntoParts(
  db: D1Like,
  doc: SplittableDocument
): Promise<SplitDocumentResult> {
  if (doc.parentDocumentId) {
    return {
      ok: false,
      status: 400,
      error: "This document is already a split part and cannot be split again.",
    };
  }
  if (!Number.isInteger(doc.pageCount) || doc.pageCount < SPLIT_MIN_PAGES) {
    return {
      ok: false,
      status: 400,
      error: `Only documents with ${SPLIT_MIN_PAGES}–${SPLIT_MAX_PAGES} pages can be split into parts (this document has ${doc.pageCount} pages).`,
    };
  }
  if (doc.pageCount > SPLIT_MAX_PAGES) {
    return {
      ok: false,
      status: 422,
      error: `Documents over ${SPLIT_MAX_PAGES} pages exceed the maximum supported size and cannot be split.`,
    };
  }

  let parsedTriage: TriageResult | null = null;
  if (doc.triageJson) {
    try {
      parsedTriage = JSON.parse(doc.triageJson) as TriageResult;
    } catch {}
  }

  const stem = doc.filename.replace(/\.pdf$/i, "") || "document";
  const now = new Date().toISOString();
  const ranges: Array<{ start: number; end: number }> = [];
  for (let start = 1; start <= doc.pageCount; start += SPLIT_CHUNK_SIZE) {
    const end = Math.min(doc.pageCount, start + SPLIT_CHUNK_SIZE - 1);
    ranges.push({ start, end });
  }

  const parts: SplitPartSummary[] = [];
  for (let idx = 0; idx < ranges.length; idx++) {
    const { start, end } = ranges[idx]!;
    const partNumber = idx + 1;
    const partPageCount = end - start + 1;
    const childId = crypto.randomUUID();
    const childFilename = `${stem} (Part ${partNumber} of ${ranges.length}, pp. ${start}-${end}).pdf`.slice(
      0,
      180
    );

    let childTriageTier = doc.triageTier;
    let childTriageMode = doc.triageMode;
    let childTriageJson = doc.triageJson;

    if (parsedTriage) {
      const nextMode =
        parsedTriage.mode === "large_packet_split" ? "standard_rebuild" : parsedTriage.mode;
      const nextTier =
        parsedTriage.mode === "large_packet_split" && parsedTriage.tier === "yellow"
          ? "green"
          : parsedTriage.tier;
      const updatedTriage: TriageResult = {
        ...parsedTriage,
        tier: nextTier,
        mode: nextMode,
        can_remediate: true,
        max_pages_per_job: SPLIT_CHUNK_SIZE,
        recommended_preview_page: 1,
        headline: `Part ${partNumber} of ${ranges.length} (Pages ${start}–${end} of ${doc.pageCount})`,
      };
      childTriageTier = updatedTriage.tier;
      childTriageMode = updatedTriage.mode;
      childTriageJson = JSON.stringify(updatedTriage);
    }

    await db
      .prepare(
        `INSERT INTO "documents"
         ("id", "userId", "anonTokenHash", "filename", "fileSizeBytes", "pageCount", "r2SourceKey",
          "status", "isScanned", "isFormPdf", "detectedLang", "sourceSha256",
          "auditBeforeJson", "triageTier", "triageMode", "triageJson",
          "beforeFailedChecks", "beforeScore",
          "parentDocumentId", "pageRangeStart", "pageRangeEnd", "ownerRestrictionAck",
          "createdAt", "updatedAt", "expiresAt")
         VALUES (?, ?, ?, ?, ?, ?, ?, 'audited', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        childId,
        doc.userId,
        doc.anonTokenHash,
        childFilename,
        doc.fileSizeBytes,
        partPageCount,
        doc.r2SourceKey,
        doc.isScanned,
        doc.isFormPdf,
        doc.detectedLang,
        doc.sourceSha256,
        doc.auditBeforeJson,
        childTriageTier,
        childTriageMode,
        childTriageJson,
        doc.beforeFailedChecks,
        doc.beforeScore,
        doc.id,
        start,
        end,
        doc.ownerRestrictionAck,
        now,
        now,
        doc.expiresAt
      )
      .run();

    parts.push({
      id: childId,
      partNumber,
      filename: childFilename,
      pageCount: partPageCount,
      pageRangeStart: start,
      pageRangeEnd: end,
      r2SourceKey: doc.r2SourceKey,
      parentDocumentId: doc.id,
      status: "audited",
    });
  }

  return { ok: true, parentId: doc.id, parts };
}
