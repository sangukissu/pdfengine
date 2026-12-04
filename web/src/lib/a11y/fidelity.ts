import type { PageMeta } from "./ast-schema";

/**
 * How much of the original's own text made it into the fixed document, summed from the per-page
 * comparison the engine makes when it reads each page (the same sums as the engine's
 * `app/fidelity.py`, which prints them on the certificate PDF). Scanned pages have no reliable text
 * layer to compare, so they're left out and counted separately.
 */
export interface Fidelity {
  wordsMatched: number;
  wordsTotal: number;
  numbersMatched: number | null;
  numbersTotal: number | null;
  pagesCompared: number;
  pagesTotal: number;
}

export function fidelitySummary(pagesMeta: readonly PageMeta[] | null | undefined): Fidelity | null {
  const pages = (pagesMeta ?? []).filter((m) => !m.is_blank);
  const compared = pages.filter((m) => m.word_recall != null && m.native_word_count > 0);
  if (compared.length === 0) return null;
  const wordsTotal = compared.reduce((n, m) => n + m.native_word_count, 0);
  const wordsMatched = compared.reduce((n, m) => n + Math.round((m.word_recall ?? 0) * m.native_word_count), 0);
  const withNumbers = compared.filter((m) => m.numeric_recall != null && (m.native_number_count ?? 0) > 0);
  const numbersTotal = withNumbers.length ? withNumbers.reduce((n, m) => n + (m.native_number_count ?? 0), 0) : null;
  const numbersMatched = withNumbers.length
    ? withNumbers.reduce((n, m) => n + Math.round((m.numeric_recall ?? 0) * (m.native_number_count ?? 0)), 0)
    : null;
  return {
    wordsMatched: Math.min(wordsMatched, wordsTotal),
    wordsTotal,
    numbersMatched: numbersTotal != null && numbersMatched != null ? Math.min(numbersMatched, numbersTotal) : null,
    numbersTotal,
    pagesCompared: compared.length,
    pagesTotal: pages.length,
  };
}

/** "4,812 of 4,820 words and 312 of 312 numbers" */
export function fidelityCounts(f: Fidelity): string {
  const words = `${f.wordsMatched.toLocaleString("en-US")} of ${f.wordsTotal.toLocaleString("en-US")} words`;
  if (!f.numbersTotal) return words;
  return `${words} and ${(f.numbersMatched ?? 0).toLocaleString("en-US")} of ${f.numbersTotal.toLocaleString("en-US")} numbers`;
}

/** Pages the comparison skipped because they have no text layer (scans), as a clause, or "". */
export function fidelitySkipped(f: Fidelity): string {
  const skipped = f.pagesTotal - f.pagesCompared;
  if (skipped <= 0) return "";
  return `${f.pagesCompared.toLocaleString("en-US")} of ${f.pagesTotal.toLocaleString("en-US")} pages compared; ${skipped.toLocaleString("en-US")} scanned ${skipped === 1 ? "page has" : "pages have"} no reliable text to compare`;
}
