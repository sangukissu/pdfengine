import type { AuditStudy2026, StudyDocumentRow } from "./study-2026";

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function summarize(rows: StudyDocumentRow[]) {
  const docs = rows.length;
  const counts = rows.map(row => row.failedChecks).sort((a, b) => a - b);
  const mid = Math.floor(docs / 2);
  const medianFailedChecks = docs % 2 ? counts[mid]! : (counts[mid - 1]! + counts[mid]!) / 2;
  const tagged = rows.filter(row => row.isTagged);
  const failingDocs = rows.filter(row => !row.isoCompliant).length;
  return {
    docs, failingDocs, medianFailedChecks,
    pages: rows.reduce((n, row) => n + row.pages, 0),
    failRatePct: round(100 * failingDocs / docs),
    taggedDocs: tagged.length,
    taggedPct: round(100 * tagged.length / docs),
    avgAllyScore: round(rows.reduce((n, row) => n + row.allyScore, 0) / docs),
  };
}

// Keep the dated input intact. Its two red rows have placeholder failure counts
// and scores because validation never ran. Only sample size includes these rows.
export function validationResults(raw: AuditStudy2026) {
  const tested = raw.documents.filter(row => row.triageTier !== "red");
  const stats = summarize(tested);
  const taggedButFailing = tested.filter(row => row.isTagged && !row.isoCompliant).length;
  const byCategory = raw.byCategory.map(({ category }) => ({
    category, ...summarize(tested.filter(row => row.category === category)),
  })).sort((a, b) => b.medianFailedChecks - a.medianFailedChecks);
  const byAuthoringTool = raw.byAuthoringTool.map(({ tool }) => ({
    tool, ...summarize(tested.filter(row => row.authoringTool === tool)),
  }));
  const errorPrevalence = Object.fromEntries(Object.keys(raw.errorPrevalence).map(slug => {
    const docsAffected = tested.filter(row => row.errorSlugs.includes(slug)).length;
    return [slug, { docsAffected, pctOfCorpus: round(100 * docsAffected / stats.docs) }];
  }));
  return {
    ...raw, byCategory, byAuthoringTool, errorPrevalence,
    summary: {
      ...raw.summary,
      testedDocuments: stats.docs,
      testedPages: stats.pages,
      excludedDocuments: raw.documents.length - stats.docs,
      failingDocuments: stats.failingDocs,
      passingDocuments: stats.docs - stats.failingDocs,
      failRatePct: stats.failRatePct,
      passRatePct: round(100 - stats.failRatePct),
      taggedDocuments: stats.taggedDocs,
      untaggedDocuments: stats.docs - stats.taggedDocs,
      taggedPct: stats.taggedPct,
      taggedButFailing,
      taggedFailRatePct: round(100 * taggedButFailing / stats.taggedDocs),
      scannedOrPartialScanDocuments: tested.filter(row => row.isScanned || row.scannedPages > 0).length,
      avgAllyScore: stats.avgAllyScore,
      medianFailedChecks: stats.medianFailedChecks,
      totalFailedChecksAcrossCorpus: tested.reduce((n, row) => n + row.failedChecks, 0),
    },
  };
}
