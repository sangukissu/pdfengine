# Full-document conversion checks, 13 December 2026

Keep human review in the product. A structurally compliant PDF can still direct a reader to the wrong email address. The chosen cases deliberately overrepresent difficult layouts. The fraction flagged here cannot predict customer support volume.

## Scope and release state

The [first release](https://github.com/sangukissu/pdfengine/commit/a405fa3b384626abb6a00c342f2e8749761adb41) was deployed before this benchmark. The [engine](https://github.com/sangukissu/pdfengine/actions/runs/49068224816) and [web](https://github.com/sangukissu/pdfengine/actions/runs/49068224870) workflows succeeded. The changes below were tested separately on the codex/pdf-conversion-benchmarks branch.

All 16 full documents, covering 181 source pages, passed structural validation after the changes. Fourteen had a page warning or a delivery finding. The [per-document measurements](2026-12-13-full-documents.csv) identify inputs by SHA-256. The sample includes two transit schedules, a court form, Arabic and Chinese material, budgets, a syllabus, slides, reports, scanned material and a public meeting packet.

| Path | Documents | Pages | How to interpret |
| --- | ---: | ---: | --- |
| Deterministic extraction | 12 | 173 | Full local files, including 10 to 49 page documents. No model calls. |
| Live extraction followed by offline replay | 4 | 8 | Four two-page public files. The final measurements replay saved responses with the revised code. |

The new budget covered 12 requests including retries. The schedules used two and three, the court form three and the Arabic document four. The cap stopped additional Arabic recovery calls. The new Arabic check was replayed with the two full-page readings. Further model responses were unavailable. This measures the handling of those saved responses. Fresh extractions can differ.

The harness runs the engine extraction handler, the editor schema and size check, serialization, compilation and the source comparison. It writes the assets locally, requires the typed document to survive the editor round trip unchanged and reads back the saved files. It exercises the code paths behind the services with local storage. It does not run a customer checkout or a production Cloudflare job.

## Failures and decisions

| Finding | Change and evidence | Remaining exposure |
| --- | --- | --- |
| The editor rejected four untouched documents after extraction. | The 10, 15, 22 and 49 page inputs now use 168005, 249555, 139602 and 435278 bytes respectively. Optional nulls and default text formatting consumed much of their size. The 512000-byte editor limit remains in effect. | Exceptionally dense originals and long edits can still exceed the limit. |
| A numeric retry replaced the body of a form with a partial reading. | On page two the previous choice matched 39.26% of the words. The revised selection preserved the initial body, matched a missing leading line against both the source and the retry and reached 100% word and number recall. The saved PDF had 31 widgets. | The first page still has a field warning. Matching words and counts cannot verify the purpose or placement of each input. |
| The order check interpreted Arabic prose as left-to-right. | Both columns must predominantly contain strong right-to-left characters to reverse their sequence. The measured inversion rates changed from 100% and 97.75% to 0% and 2.25% on the same initial readings. | The rendered page looks orderly, but PDF.js and MuPDF return different word order. Arabic PDF reading order remains unresolved. |
| Both previously unreadable schedules compiled with live extraction. | Comparing a rendered original with the exported PDF confirmed an OCR substitution of “u” for “n” in an email address. Another occurrence was correct. Review guidance now calls out contact details and times. | The incorrect address remains in the output. No address was guessed or automatically changed. The second schedule also has a numeric warning. |
| Other findings include links, figures and amounts. | The delivery report identifies formats and source pages. | Check high-consequence items against the originals. Unreadable pages lack reliable evidence even when every structural check passes. |

## What happens to credits

In the first release, the debit occurs before extraction. An outsized document can enter review and fail both autosave and compile with HTTP 400. That rejection occurs before the compile job starts, so the failure callback and stale-job recovery do not restore credits for a document left in review.

The candidate validates the stored extraction before opening review. An unusable extraction takes the failure path. It restores page credits or releases the unused trial. Duplicate failures and late success were tested against the local database. This is a credit adjustment, separate from a payment refund. Oversized edits leave the last saved version intact. They must not trigger a payout based on client-submitted content.

Before rollout, check for any existing unverified jobs in review with a net debit. Revalidate the stored original extraction using the compact representation. If it fits, the user can continue. For any remaining blocked jobs, reconcile the ledger, trial and last saved state before recovery. Do not mark a job failed solely because of an oversized client edit. No existing customer account was inspected or changed in this benchmark.

## Reading order and load

The checker walks marked content in each page’s PDF.js structure tree. It compares distinctive normalized starts of headings, paragraphs, quotes, list items and table rows with the sequence in the editor. It also checks HTML and Canvas. A deliberately reversed tag tree with unchanged drawn text failed the test as expected.

Across the 16 documents, the PDF checker matched 3977 anchors, skipped 467 ambiguous or repeated anchors and missed 59. The HTML and Canvas checks each matched 4065 with no missing anchors. No inversions were observed among matched anchors. Of the 59 missing PDF anchors, 58 were Arabic. Only two of 60 matched for that document, so the test reports insufficient evidence. One numbered agenda item lost a leading zero in the PDF reading. These checks cannot establish extraction order against an untagged original or assess all inline runs, graphics, keyboard operation, table navigation or actual speech.

The [isolated hosted run](https://github.com/sangukissu/pdfengine/actions/runs/49069967564) ran six simultaneous three-page jobs against FastAPI and veraPDF with one CPU, 6 GiB RAM, external networking disabled and a loopback storage and callback server. All six completed in 6.48 to 9.42 seconds with zero structural failures and no document mix-ups detected. The first run failed at veraPDF startup on local hostname resolution. The repeat used an explicit loopback hostname mapping. The hosted Python subset passed seven tests and skipped the PDF.js fixture, which passed locally with the web dependencies installed.

Three rounds of three parallel public web requests completed with HTTP 200, including the expected redirect from the protected fix page to sign-in. This is a web smoke check. Cloudflare container startup, concurrent routing across instances, R2 transfer, D1 contention and live OCR latency remain unmeasured together.

## Next release checks

1. Track extraction size failures, first-build failures, restored credits, trials released and time spent in review by document size. Keep source content out of telemetry. Alert on any failed job still carrying an unrecovered debit after maintenance.
2. In an isolated Cloudflare environment, run concurrent jobs with synthetic accounts, delayed and repeated callbacks, storage interruptions and a container restart. Require exactly one outcome per attempt, retained prior downloads and a reconciled ledger. Recheck cold and warm latency before increasing traffic.
3. Manually compare the unresolved amounts, contacts, links and form labels. Listen to Arabic and multi-column exports in a screen reader, including table headers and form navigation. Keep these cases in the corpus when changing the extraction model.

## Reproduction

From pdf-engine with the Python environment, Typst, veraPDF, Node and web dependencies installed, run the following with a fresh output directory and locally supplied inputs.

~~~powershell
.\.venv\Scripts\python.exe tests/run_full_document.py .pytest_cache/review-next first.pdf second.pdf
.\.venv\Scripts\python.exe -m pytest tests/test_review_reading.py -q
~~~

The CLI disables Gemini. Each output directory includes document contents and must remain private. Inspect the findings and flagged pages as well as the exit code. The CLI exits nonzero for failed conversions, unreadable tag order or detected inversions. A content warning requires inspection even when the process exits successfully.
