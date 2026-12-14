# PDFtoUA release qualification

[Engineering handoff](AGENT_HANDOFF.md) · Current branch, remaining work, local evidence, reproduction commands and release procedure.

**Decision date: 27 December 2026.** Public launch requires every gate below. If any gate fails, report the failing workflow, reserve one seven-day sprint for those blockers and decide again by 3 January 2027. No automatic expansion of scope or test population.

**Public launch on hold · 14 December.** The [formula integrity retest](phase-6-formula-integrity.md) fixes stale speech after edits, lost matrix and piecewise columns, and false passes when the reviewed expression and exports disagree. Both isolated CI jobs passed. Dodo sandbox settlement and human screen-reader acceptance remain open. All eight reserved files have been used. The public app remains on Phase 1.

Previous evidence includes the [Gemini qualification report](phase-6-live-math.md), [23-conversion scorecard](phase-6-live-math.csv), [offline math retest](phase-6-math.md), [offline scorecard](phase-6-math.csv), [layout retest](phase-6-layout.md), [layout scorecard](phase-6-layout.csv), [original Phase 6 report](phase-6.md) and [initial scorecard](phase-6.csv).

[Phase 5](phase-5.md) records the four buyer workflows, [50 browser results](phase-5.csv) and viewer limitations. [Phase 3 application journeys](phase-3.md) passed with simulated payment. Provider settlement remains open. [Phase 4](phase-4.md) completed [30 hosted jobs](phase-4.csv) on production resources. The [scan and form retest](phase-2-ocr.md), [scorecard](phase-2-ocr.csv) and [initial conversion report](phase-2.md) preserve the original results.

## Phase 1 · Production baseline established 13 December

Commit b3b79d1 deployed via the [engine](https://github.com/sangukissu/pdfengine/actions/runs/49074078592) and [web](https://github.com/sangukissu/pdfengine/actions/runs/49074078638) workflows. The four formerly oversized inputs fit the editor after compaction. If the extracted version still cannot be reviewed, the failure path restores credits or releases the trial. Oversized edits preserve the last saved version. The [previous benchmark](../benchmarks/2026-12-13-full-documents.md) records the rationale, including the retry and column-order changes.

- Local checks passed 129 engine and 56 web tests plus typecheck. The hosted deployment passed 126 engine tests. Two local-source tests and one PDF.js test skipped in that environment and passed locally.
- The production count of unverified review jobs carrying an outstanding debit was zero immediately before deployment. No customer records were altered.
- Public pages returned HTTP 200 and the protected fix route redirected to sign-in. This smoke test does not exercise paid processing.

## Fixed customer tasks

The [manifest](acceptance.json) contains 24 distinct public PDFs, 118 pages. None matches the 101 guide-study hashes. The guide files remain regression probes only. Their flag rates cannot predict customer outcomes. The new sample deliberately includes difficult tasks too.

| Buyer | Development | Reserved for final | Required customer outcome |
| --- | --- | --- | --- |
| Agencies | A1–A4 | A5–A6 | Publish client content and forms in a CMS, including English and Spanish |
| Towns and special districts | G1–G4 | G5–G6 | Post notices, minutes, fees and usable permit materials |
| Instructors | I1–I4 | I5–I6 | Publish a syllabus, handouts, slides and scanned material for accessible reading and Canvas |
| Clinics | C1–C4 | C5–C6 | Publish public care information and blank, keyboard-operable forms without patient data |

Source selection, file integrity and expected tasks precede conversion. Cases 5 and 6 in each group stay out of converter testing and tuning until Phase 6. Store the source files locally under launch-inputs/development or launch-inputs/final as ID.pdf. The source URLs are for provenance. Verify each hash on reuse and report any mismatch instead of silently substituting a different revision. Never commit downloaded files, private records, raw model responses or account details.

## Decision gates

Scope decision on 14 December · Accessible conversion includes readable scanned material. Reconstructing illegible or missing print is outside the product promise. Keep I4 in the frozen population as a source-quality check. Its delivery remains unqualified and its ten live page samples are recorded separately. For I4 require actionable guidance before purchase, preserve the option to change files, and identify unverified text in review. Never count a warning as a successful transcription. No other document is reclassified.

| Phase | Evidence required for a pass |
| --- | --- |
| 2 · Conversion | Evaluate 16 development cases on complete documents. Check source facts, labels, order, tables, visuals and links against PDF, standalone HTML, CMS or Canvas snippets and web forms where applicable. A3, G1, I3 and C1 are the live probes, up to three requests each including retries. Distinguish offline, live and replay evidence. |
| 3 · Self-service | Trial and paid journeys, recovery, editing, download and deletion succeed without staff assistance. Each recoverable issue has a specific action. |
| 4 · Infrastructure | 30 staged jobs across concurrency 1, 5 and 10. All settle correctly, including interrupted and replayed operations. Zero incorrect net debits, duplicate credits, lost verified files or cross-account exposure. |
| 5 · Accessibility | Keyboard, screen reader, mobile reflow and publishing checks for each buyer. Zero critical failures. Document viewer-specific evidence gaps. |
| 6 · Final | Run the eight held-out cases, all 101 regression probes and automated tests. Reconcile unchanged exclusions. Require all 23 conversion tasks usable after supported review plus the I4 source-quality check. Require at least five conversions per group without substantive reconstruction, all delivered PDFs structurally verified, all promised downloads working and no silent critical errors. |

An automated pass is only one piece of evidence. Count a task as accepted only after comparing it with the original and demonstrating the intended use. Record inaccessible, inconclusive and untested cases separately. A generic warning cannot excuse missing critical content.

P0 covers financial, privacy, data loss, unusable delivery and silent critical content failures. P1 covers blocked promised workflows or issues the customer cannot correct. Only P0/P1 enter launch engineering. Require a general mechanism, minimal reproduction, neighboring control and regression check before changing converter code. Queue recoverable and cosmetic issues for after launch.
