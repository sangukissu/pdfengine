# Phase 4 · Hosted infrastructure · 14 December 2026

**Passed for the planned workload.** [Candidate 57ec15a](https://github.com/sangukissu/pdfengine/commit/57ec15a) completed 30 staged jobs on the production D1 database, R2 bucket and PDF engine through a temporary access-controlled Worker. The public app was unchanged. The [individual results](phase-4.csv) omit account and document identifiers.

| Simultaneous journeys | Jobs | Pages | Debited | Refunded | Net charge | Median time | Slowest |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 10 | 19 | 21 | 2 | 19 | 21.15 s | 36.92 s |
| 5 | 10 | 20 | 23 | 3 | 20 | 24.42 s | 29.83 s |
| 10 | 10 | 21 | 22 | 1 | 21 | 27.58 s | 37.01 s |

Five synthetic accounts each received one 60-page test grant from two concurrent copies of the same signed event. Each finished with 48 pages. All 30 completed documents had the expected net debit, version 1, a successful server audit and a successful compile. The ledger total matched each balance after every wave. No duplicate grants, extra refunds, lost verified PDFs or cross-account access were observed.

The timer starts before generating a source and stops after downloading, replaying callbacks and checking the account. It includes polling, network round trips and test assertions. These times cannot predict real customer wait times. Extraction used known document content and incurred no model traffic. Each job reached real storage, audit, PDF compilation, verification and asynchronous delivery. Ten simultaneous customers do not imply ten simultaneously running containers.

## Failure and recovery checks

1. Cycle through one-, two- and three-page digital notices with unique markers. Assign consecutive jobs to five accounts in rotation. Run ten sequentially, two groups of five, then one group of ten. The independent Chrome and account journeys are documented in [Phase 3](phase-3.md).
2. For the first job in each wave, try starting before the upload arrives. Require a recoverable error and no debit. Complete the upload and retry. For every job, try the same start again while processing and require a conflict.
3. For the second job in each wave, send two concurrent extraction failures. Require exactly one refund, ignore late completion, deny download, then retry the same document. All three recovered. The six refunded pages were charged again on successful retry.
4. For all jobs, load the known structure through the signed upload URL, process completion, replay it and send a stale failure. Save an edit and reload. Compile and require compliance with zero failed automated checks. Check PDF text for exactly the expected marker, confirm the marker in HTML and Canvas, and compare the ZIP member with the PDF. Require a second account to receive HTTP 404 for document access, download and delete.
5. Replay both failure types after verification. Compare the PDF digest immediately and again after all waves. All 30 digests were distinct and remained unchanged. Reconcile all accounts before deletion. Require each deleted document prefix to be empty, download to fail and its database row to be absent.

## Billing correction

Before the workload, local fault injection reproduced five interrupted-write failures. A purchase could be recorded without increasing the wallet. A guest purchase could become unclaimable. A debit or page-count correction could leave the wallet, document and ledger inconsistent.

The candidate uses D1 transactional batches. Only the request that inserts the ledger entry can apply its associated changes. A guest grant is marked claimed after the payment is recorded for that account, so retry can recover after interruption. No schema changes were needed. Local SQLite batches now run synchronously on their shared connection.

The [regression tests](../../web/tests/credit_interruptions.test.ts) interrupt a ledger insert or wallet update for each operation, check the pre-operation state and replay the request twice. All five failed on the old code and passed on the candidate. Disruptive database faults were injected locally only. [CI](https://github.com/sangukissu/pdfengine/actions/runs/49201759765) passed type checking, 64 web tests, Chrome checkout and upload recovery, 23 engine checks with one skipped and a separate six-job container run.

## Cleanup and remaining evidence

The two Phase 3 documents and 30 Phase 4 documents were deleted through their owners' routes. A scoped D1 read confirmed zero remaining synthetic accounts, sessions, wallets, documents, trial claims, verification codes and ledger entries. The temporary Worker was removed and its absence confirmed. Normal engine cost records were retained by design. All 66 audit and compile records across the two phases reported zero Gemini calls.

The results cover account isolation, financial settlement and output retention for this workload. They do not qualify live Dodo settlement, Gemini capacity, long documents or accessibility. Keep the [launch gates](README.md) in force.
