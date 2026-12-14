# Phase 3 · Self-service · 14 December 2026

**Hosted application journeys passed with a simulated payment. Provider settlement remains unverified.** A temporary QA Worker ran the candidate handlers with production D1, R2 and the production PDF engine using seven synthetic accounts. The public app remains on Phase 1. The launch decision remains 27 December.

## Product boundary

Readable scans stay in scope for all audiences. A document with severely degraded print can still be public, as the ERIC archive illustrates. The product owner excluded restoration of illegible source material on 14 December. We therefore changed the I4 acceptance criterion after seeing the results and recorded the original failure separately. Keep the [manifest](acceptance.json) frozen. Report 23 conversion outcomes and one source-quality outcome. All five remaining instructor conversions must meet the five-per-group threshold without substantive reconstruction.

The final **10 paid Gemini calls** were single-page readings of I4 pages 1, 8, 9, 10, 14, 16, 17, 20, 21 and 26. The source digest matched. Each HTTP request was reserved before dispatch, one per page with no extra retries. All ten produced structurally verified PDFs via the local handlers, editor and compilers. All ten had unreliable source layers. Both previously missing passages appeared in PDF, HTML and Canvas in these live samples. Page 10 split one reference into two, page 16 interleaved columns, page 20 dropped headings and page 26 misplaced a subtitle. The entire 29-page scan has no live qualification. The experimental repair code was set aside. No additional model requests are planned.

The browser now looks for dense clusters of broken words in selectable text on PDFs with images. It identifies suspect pages before checkout and recommends a clearer source if the original cannot be read at high zoom. The existing Change PDF action is available. Users may proceed. The check is heuristic, primarily for Latin text, and cannot determine actual visual legibility. Image-only pages get a general scan warning. Review guidance calls for comparison with the original. No automated structural result establishes transcription accuracy.

## Evidence

Local type checking and all 59 web tests passed. Both [CI jobs](https://github.com/sangukissu/pdfengine/actions/runs/49199480095) passed on bfbce50. CI repeated the 59 web tests, passed 23 engine checks with one skipped and completed a six-job, 18-page container burst. These jobs used loopback and do not count toward the 30 hosted jobs.

| Task | Local result | Limit |
| --- | --- | --- |
| Before purchase | Eight generated browser cases passed. All 16 development documents opened, none blocked. Only I4 triggered the new text warning, on 13 pages including all five previously flagged high-risk pages. | One noisy example cannot estimate detection rates. |
| Checkout return | Chrome persisted the selection across a reload. A different account, a competing tab, and a missing or stale return identifier could not match it. The checkout route passed an opaque identifier to a simulated provider. | A browser stores one pending file. Replacing it requires the earlier customer to reselect their PDF. No provider transaction was performed. |
| Trial, credits and editing | The route tests cover free and paid access, review saves, oversized edit rejection, reloading the previous edit, compile locks, blocked rebuilds and duplicate refunds. | Session, storage and engine responses are local substitutes. |
| Downloads | The owner retrieved PDF, HTML, web form, Canvas and ZIP payloads. A second account could not edit, download or delete. | These tests exercise authorization and routing with fixture payloads. The [conversion retest](phase-2-ocr.md) checked actual export content separately. |
| Deletion | Reproduced a success response after a storage listing failure. The route now returns 503 with retry guidance on storage failure and retains the row. Retry removed the files and row. Concurrent split deletions retained one reference when deleting the final source failed. Maintenance can retry on its next run. | Deleting several objects is not atomic. Some objects can already be gone when a retry is needed. |

## Hosted trial and paid journeys

The owner authorized use of the production resources. A separate, time-limited Worker routed the candidate handlers with isolated signing keys, captured test mail and an access check. Better Auth created sessions using email codes captured in the harness. The engine binding was limited to health, audit and compile. A known document structure built from each synthetic source stood in for extraction. The run used the real signed storage gateway, asynchronous production compiler, verification and callbacks. No paid model requests. All sources were generated for these tests.

Both two-page journeys encountered an unfinished upload before any charge or trial use. Retrying uploaded the file and started one job. A second start was rejected. Delayed completion opened review, repeated completion and stale failure were ignored. The edited document survived reload. Both first delivery and rebuild passed automated verification. The expected text marker was present in PDF, HTML and Canvas. Each ZIP contained the same PDF. A second signed-in account could neither open nor download nor delete the document. Owner deletion left an empty document prefix and disabled download. The trial stayed consumed with zero debits. The paid account retained 58 of 60 pages after the rebuild and deletion.

The app generated cancel and return URLs for simulated checkout. A cancelled session left the ledger untouched. An unsigned event failed. Concurrent copies of one correctly signed payment produced a single grant. The public guest checkout separately opened a real Dodo session and the provider page returned HTTP 200. No card details were supplied. No payment or refund was sent to Dodo.

Chrome exercised the actual FixFlow component, PDF.js and file storage with intercepted network requests. Cancelling returned to the selected file. On the second checkout the balance was initially zero. Upload started only after the balance changed. An aborted upload on both trial and paid paths showed recovery guidance. Retry sent identical bytes and started just one conversion. This test and the hosted API journeys are separate evidence.

The [billing interruption tests and hosted workload](phase-4.md) follow these journeys. The initial two rebuilds used the pre-fix credit routines. The workload used the fixed routines.

## Remaining launch evidence

A real provider-generated test payment through Dodo, including delivery back to the candidate webhook, still needs a sandbox credential and a provider test endpoint. The local test API key was empty. No live payment was authorized. Mail delivery and production page rendering were outside this harness. Do not count a synthetic payment as provider settlement.

## Local reproduction

From `web` run `pnpm.cmd test` and `pnpm.cmd typecheck`. Set `E2E_DEPS_DIR` to an absolute node_modules directory containing playwright-core and `CHROME_EXE` to Chrome. Run `node tests/verify_browser_preflight.mjs --development` with the local public archive. The browser requests are fulfilled locally. Omit the flag for generated fixtures and the checkout browser tests alone. Run `node tests/verify_fix_flow.mjs` for the component journeys.
