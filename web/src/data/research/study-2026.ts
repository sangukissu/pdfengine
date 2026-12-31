import { validationResults } from "./validation-results";
import rawStudy from "./audit-study-2026.json";

export interface StudySummary {
  totalDocuments: number;
  totalPages: number;
  failingDocuments: number;
  passingDocuments: number;
  failRatePct: number;
  passRatePct: number;
  taggedDocuments: number;
  taggedPct: number;
  taggedButFailing: number;
  taggedFailRatePct: number;
  untaggedDocuments: number;
  scannedOrPartialScanDocuments: number;
  medianFailedChecks: number;
  avgAllyScore: number;
  totalFailedChecksAcrossCorpus: number;
  elapsedAuditSeconds: number;
}

export interface StudyCategoryRow {
  category: string;
  docs: number;
  pages: number;
  failingDocs: number;
  failRatePct: number;
  taggedDocs: number;
  medianFailedChecks: number;
  avgAllyScore: number;
}

export interface StudyToolRow {
  tool: string;
  docs: number;
  failingDocs: number;
  failRatePct: number;
  taggedPct: number;
  medianFailedChecks: number;
  avgAllyScore: number;
}

export interface StudyErrorPrevalence {
  docsAffected: number;
  pctOfCorpus: number;
}

export interface StudyCaseStudy {
  id: string;
  title: string;
  category: string;
  pages: number;
  outcome: string;
  beforeFailedChecks: number;
  afterFailedChecks: number | null;
  afterPassedChecks: number | null;
  wordMatch: string;
  outputs: string;
  notes: string;
}

export interface StudyDocumentRow {
  rank: number;
  id: string;
  title: string;
  organization: string;
  category: string;
  region: string;
  sourceUrl: string;
  sha256: string;
  pages: number;
  sizeKb: number;
  authoringTool: string;
  rawProducer: string;
  isTagged: boolean;
  isScanned: boolean;
  scannedPages: number;
  hasTitle: boolean;
  hasLang: boolean;
  isForm: boolean;
  hasXfa: boolean;
  triageTier: string;
  isoCompliant: boolean;
  failedChecks: number;
  passedChecks: number;
  failedRules: number;
  allyScore: number;
  allyPassed: number;
  allyTotal: number;
  allyFailed: string[];
  errorSlugs: string[];
  topClauses: string[];
  auditSeconds: number;
}

export interface AuditStudy2026 {
  studyTitle: string;
  auditDate: string;
  standardsTested: string[];
  summary: StudySummary;
  byCategory: StudyCategoryRow[];
  byAuthoringTool: StudyToolRow[];
  errorPrevalence: Record<string, StudyErrorPrevalence>;
  allyFailureCounts: Record<string, number>;
  topIsoClauses: { clause: string; docsAffected: number; pctOfCorpus: number }[];
  remediationCaseStudies: StudyCaseStudy[];
  documents: StudyDocumentRow[];
}

export const AUDIT_STUDY_2026 = validationResults(rawStudy as AuditStudy2026);

export const STUDY_2026_PATH = "/research/2026-public-pdf-accessibility-study";
export const STUDY_2026_CSV_PATH = "/research/public-pdf-accessibility-study-2026.csv";

export function getErrorPrevalence(slug: string): StudyErrorPrevalence | null {
  return AUDIT_STUDY_2026.errorPrevalence[slug] ?? null;
}
