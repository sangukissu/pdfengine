# Phase 3 · Self-service · 14 December 2026

**Status · Local checks passed. Hosted customer journeys remain open.** Candidate commits [2660a67](https://github.com/sangukissu/pdfengine/commit/2660a67) and [bfbce50](https://github.com/sangukissu/pdfengine/commit/bfbce50) are on the benchmark branch. No production rollout. The launch decision remains 27 December.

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

## What remains before sign-off

The repository configures production Cloudflare storage, database and worker bindings. No isolated hosted application environment was identified. The [isolated CI run](https://github.com/sangukissu/pdfengine/actions/runs/49199480095) runs the engine on loopback and the web tests separately. It cannot establish hosted D1, R2, authentication, payment return or webhook behavior.

Use separate staging storage, accounts and provider test mode with a local or recorded extraction backend. Run one complete trial and one paid journey through login, file selection, checkout return, review, rebuild, download and deletion. Include a cancelled checkout, a delayed callback and an interrupted upload. Confirm stored objects, balance and trial status before and after each journey. No real customer uploads, live charges or further Gemini calls. Phase 4 still requires the 30 staged jobs, followed by Phase 5 accessibility and Phase 6 reserved cases.

## Local reproduction

From `web` run `pnpm.cmd test` and `pnpm.cmd typecheck`. Set `E2E_DEPS_DIR` to an absolute node_modules directory containing playwright-core and `CHROME_EXE` to Chrome. Run `node tests/verify_browser_preflight.mjs --development` with the local public archive. The browser requests are fulfilled locally. Omit the flag for generated fixtures and the checkout browser tests alone.
