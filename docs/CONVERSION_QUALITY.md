# Conversion quality and release checks

## Decision on 13 December 2026

Keep the side-by-side review step. A structurally valid file can lose controls or detach numbers from their headings. Make automated results, items requiring review and unsupported inputs distinct in the product. Do not promise unattended accuracy on arbitrary uploads.

The [full-document follow-up](benchmarks/2026-12-13-full-documents.md) covers 181 pages, the second live OCR sample, editor size and credit recovery, tagged reading order and concurrent hosted container tests. It separates the deployed baseline from the candidate changes.

## Public corpus results

The local run used 101 distinct public PDFs in `wild-test-pdfs`. Triage inspected the source documents. The offline extractor sampled up to the first three pages of each eligible file. This exercises deterministic extraction, normalization, compilation and verification. It does not exercise Gemini OCR.

| Outcome | Files | Evidence |
| --- | ---: | --- |
| Rebuilt | 97 | 256 source pages. Saved PDFs passed veraPDF PDF/UA-1 and the engine's own checks. HTML and Canvas passed the runner's static checks. |
| Failed offline | 2 | Four pages from two Chapel Hill route schedules. Their damaged text layers included unrenderable characters U+038B and U+038D. Both later compiled with live OCR. Visual comparison found a wrong contact address in one output. |
| Blocked in triage | 2 | One oversized zoning map and one document above the page limit. |

Of the 97 rebuilt samples, 37 had at least one page flagged by extraction or final comparison (70 source pages total). A flag asks for comparison with the original. It does not establish that the output is wrong. Offline output from a scan cannot establish OCR accuracy.

Before and after the changes, the same 97 files built. None lost measured word recall, number recall or PDF widget count. Four had horizontal overflow before the change and none after. Two had visible text losses. The handbook contents sample improved from 84.48% to 100% number recall and 97.88% to 100% word recall. The city report improved from 98.01% to 100% word recall. The handbook still needs a reading-order check because some entries run together.

## Independent checks on the exported files

The web compile route supplies a read-only source URL and the selected page range. The engine verifies the original hash when available, reopens the compiled PDF and parses the generated HTML, Canvas and web form before uploading. The added cost is one original-file read and local processing per build. There is no extra model request. Older direct engine calls without a source URL cannot report this comparison.

The final comparison covered 209 pages with trusted source text. Four pages were blank and 43 lacked reliable text. It raised findings in 32 documents. Of those, 23 included pages without trustworthy text and nine had output differences. Four had fewer form controls, three had numeric differences, one had an image count difference and one lost links. One numeric case also had a word mismatch. These counts overlap the extraction flags.

- **Block delivery** for a source mismatch, invalid selected range, failed structural verification, off-page words, lost requested fields, or a broken saved widget tree or dropdown inventory. No new files should replace a previous successful build on failure.
- **Request review** for uncertain source comparisons. Compare source words with a configurable recall threshold, individual numeric tokens including signs and repeated values, external link destinations, native form counts and nonempty choices. The checks report possible source pages and affected formats. Reflow and deliberate edits can change these values. The stored comparison omits text, URLs and field values.
- **Inspect the structure** of HTML tables against the reviewed document, including row and column spans and per-cell tokens. PDF table checks count tagged tables. Figure counts compare visible placements with requested figures. These checks cannot establish correct source interpretation, reading order, equivalent math, correct alt text, link context, or complete image recovery.

The verifier found a decimal point stored in a separate font span that was being stripped as decoration. After the fix, the research sample retained 0.001, 0.9 and 0.999 in the saved PDF and HTML. Numeric recall improved from 98.01% to 100%. A rendered check confirmed a raised negative exponent but also showed that more complex formulas still lost structure. Pages with mathematical notation get a separate review warning. A library report retained all measured words and numbers while losing six external destinations on pages 2 and 3. Its link warning remains open.

### Customer recovery

The browser check runs locally before checkout. It distinguishes sparse identifiers, controls and graphics from blank pages. The server still audits fresh uploads after page credits are reserved. An unsuccessful first build returns page credits or releases the free trial. A failed rebuild retains the prior files and their audit. Restoring page credits is separate from reversing a pack purchase.

Refund markers, the ledger entry and the wallet update now share a transaction. The existing maintenance job retries interrupted recovery for stale failed jobs when the ledger confirms an outstanding debit. Local database tests cover an interrupted ledger write, duplicate callbacks, late completion after failure, failed rebuilds and stranded trials. Hosted D1, R2 and payment processing still need staging verification.

## Live sample and local replay

Ten paid requests used one public page each, covering six distinct pages. Five requests covered an ERIC scan, court form, math schedule, municipal notice and Traditional Chinese publication. Five requests investigated the same school calendar. Replaying the six completed responses locally through the revised engine produced six PDFs passing automated checks. Chromium axe-core and accessibility-tree checks passed on six HTML documents and one web form. These were saved responses, so this does not measure how often a fresh model request succeeds.

- **Court form.** All measured words and numbers matched even when only 6 of 13 fillable controls survived. After reconciling printed captions with native fields, the rebuilt PDF and web form had 13 inputs and the same 94 nonempty dropdown choices in order after whitespace normalization. The PDF's field and annotation references matched. Three viewer buttons were excluded.
- **Calendar.** Repeated attempts produced incomplete JSON. A diagnostic request reached the output limit at 16,368 generated tokens. Compact cell instructions completed in 3,136 tokens. Several rows of dates still occupied a single cell. Review Studio now warns about this pattern. It cannot infer all the missing date-to-heading relationships.
- **Other regression cases.** Synthetic tests exercise sparse identifiers and amounts, unrecoverable scans, distinct images in the same template position, changed headers across pages, missing saved figures, form ambiguity and off-page text. They use generated fixtures and stubbed responses so the suite needs no paid extraction.

## Repeat before release

The final local run passed 124 engine tests, 53 web tests and TypeScript checking. The engine suite emitted a legacy `fitz` deprecation warning and a warning from the deliberately orphaned widget fixture. Five browser preflight cases passed with another preview open. The eight Chromium accessibility checks included the seven replay outputs and the research sample.

From the repository root with the local engine dependencies, Typst and veraPDF installed, run the following in PowerShell.

```powershell
Set-Location pdf-engine
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe tests/run_content_corpus.py ..\wild-test-pdfs --pages 3 --workers 2 --output ..\wild-test-pdfs\quality-next.jsonl --baseline ..\wild-test-pdfs\delivery-2026-12-13.jsonl
Set-Location ..\web
pnpm.cmd typecheck
pnpm.cmd test
node tests/verify_browser_preflight.mjs
```

For the browser test, set `E2E_DEPS_DIR` to a node_modules directory containing playwright-core and `CHROME_EXE` to the installed browser executable. The script uses the engine virtual environment unless `PYTHON` is set.

Use a new output filename on each run. For a new corpus, omit `--baseline` the first time. The runner disables Gemini in its worker processes, writes results incrementally and discards temporary conversions. The local baseline and input files are outside version control. Each result contains the filename, SHA-256 and measurements. Treat filenames as potentially sensitive on private corpora.

1. Inspect `error`, `failed`, `blocked` and `inspect` rows. Any error, failed check, missing baseline input or regression returns a nonzero exit code. The two unresolved offline schedule failures keep this corpus red. Do not silently exclude them.
2. Compare like samples by hash. Look for status changes, lost widgets or figures, lower word or number recall, new horizontal overflow, fewer pages compared and new delivery findings. The original aggregate scores include running text and omit signs. The separate delivery audit tracks signed numeric tokens. A source with zero tokens gives no useful recall evidence.
3. For each new failure, isolate the smallest layout or content property that reproduces it. Add a generated example and a nearby case that should stay unchanged. Recheck the corpus before replacing the baseline. Keep filenames and issuer-specific exceptions out of the converter.
4. Before expanding self-service coverage, exercise the actual OCR path on the failing schedules and a held-out set of complete documents. Compare every significant date, amount, label, option and chart to the original. Check keyboard operation and listen to the reading order and table navigation in a screen reader. Verify the hosted failure, retry and credit paths separately.

These results cover conversion quality on a sample. They do not measure production concurrency, billing, refunds, or assistive technology usability across viewers.
