# Phase 6 layout and editing retest · 14 December 2026

**Hold the paid public launch.** [Candidate a8961a1](https://github.com/sangukissu/pdfengine/commit/a8961a1) passed [isolated CI](https://github.com/sangukissu/pdfengine/actions/runs/49241185988). Two previously failing table tasks now pass the automated checks. Both final instructor tasks still fail content review. Even if the other three instructor conversions pass, the required five remain out of reach on this evidence. Payment settlement also lacks a provider test. Production remains on Phase 1.

## What changed for customers

- Repeated groups of rotated columns can be read under their week and day headings. The converter uses geometry, repeated drawn marks and the source key. It declines ambiguous patterns. Repeated titled grids can keep a shared heading when they continue on the next page with matching columns.
- Review Studio preserves a table's width when adding a row below merged headers. It exposes individual formulas and spoken descriptions inside paragraphs, quotations, lists and cells. Editing surrounding text used to flatten these runs. A Chrome regression test edits the real cards and reloads the serialized document.
- When notation is detected but no editable equation survives normalization on that page, the page note identifies the gap and points to the Formula control. This is review guidance. It does not recover an equation, reverse a debit or stop a download. No billing rules changed. A successful file check can still coexist with incorrect content.

## Evidence for the four earlier failures

| Task | Evidence and outstanding work |
| --- | --- |
| A5 calendar | All 222 weekday positions and special marks matched the source expectations. The second page retained its 16 key rows. All 351 nonempty tagged cells matched in role and order. Both web grids retained text and spans. The drawn marker has a shared label in the calendar and key. Outlined footer text including the department and revision is missing and a logo is fragmented. Keep the page warning and confirm those details with a reader. |
| C6 preparation packet | Fifteen grids became 14 groups because one continues across a source page boundary. All 128 nonempty tagged cells matched, with 1,371 source tokens in order in all three outputs. Visual inspection of exported pages 3–5 confirmed that the relevant headings repeat after pagination. The minimum page recall of 98.79% reflects two words attributed to the preceding page in the joined table. The words survive in the document. The recall threshold is unchanged. A person should still follow the instructions across the page break with assistive technology. No assessment of medical advice was made. |
| I5 exercise | No editable equations on either page. Eleven labeled graphs still need descriptions. A student cannot reliably match the curves or read the fractions from the output. |
| I6 lecture | No editable equations on source pages 3, 4 and 12–15. All 1,250 normalized tokens matched in sequence, including faulty source encodings. An integral can look like a letter. The original has to be the visual reference. |

[Grid checks](verify_grids.py) compare the frozen examples with explicit test expectations. The converter uses no file names, calendar dates or clinical labels to choose a repair. [Equation checks](verify_equations.py) require coverage on each designated source page and trace the spoken descriptions in reading order through the PDF structure tree and both web documents. An altered description and a missing page were detected in a negative control. Neither comparison proves that a formula is right. The [final check](verify_final.py) still exits unsuccessfully on I5 and I6.

## Scope and controls

The [scorecard](phase-6-layout.csv) covers the same 23 complete conversions, 89 pages, verified against the [frozen manifest](acceptance.json). The 16 offline conversions include all eight final cases. Seven development conversions replayed saved responses. Missing recovery responses still limit what a replay can prove, particularly for C2. The separate I4 source-quality workflow is unchanged. Browser preflight covered all 24 files including I4. No new model requests, customer documents, live charges or deployments. The only subsequent engine change after starting the document runs clarified the warning about powers and subscripts.

- All 23 PDFs passed structural verification and all downloaded bundle contents matched the individual outputs locally. No missing or inverted comparable PDF anchors were observed. Ambiguous anchors remain in the scorecard. All 77 browser checks passed, including local TinyMCE round trips. All 468 independent answers saved and reopened in the PDFs and were keyboard reachable in standalone web forms. The browser tests do not establish speech in every viewer or behavior in a hosted course.
- A3 retained the source link destination. The second visible URL has a duplicated hyphen at a PDF line wrap, which can interfere with copying. I1 retained the grade range and letter across a PDF line break. I3's linear text comparison raised alerts for mathematical notation. The rendered worksheet and the original were compared visually. All 32 descriptions matched across the review document, PDF, HTML and Canvas. The [earlier speech test](phase-5.md) applies to the earlier worksheet export only. These alerts remain visible.
- The 101 guide probes used at most three pages per file. All hashes and individual build outcomes matched the previous Phase 6 run. There were 97 builds, two preflight exclusions and two existing offline failures. The assessment and schedule caveats in the [previous report](phase-6.md) stand. The probes preceded the change to the wording and classification of math notes. They cannot estimate customer success rates.
- Local tests passed 189 engine checks, 64 web tests and type checking. An intermediate warning omitted the prompt to check powers. The existing regression caught it and passed on the corrected build. Isolated CI passed both the container and browser jobs.

## Decision still required

1. Demonstrate the two instructor tasks on the actual extraction path with permission for any new model usage. The previous allowance is spent. Compare formulas and graph descriptions with the source, check the saved course copy and listen with a screen reader. Confirm the calendar key, clinical continuation, bilingual labels and form captions with readers. Preserve the frozen population.
2. Use private Dodo test credentials, a test product and a test webhook endpoint. Complete one provider checkout, return to the selected file, reconcile the grant and replay the event to prove the balance stays correct. The [simulated journey](phase-3.md) remains the only settlement evidence. Never use a live purchase as the test.
3. Record a go or hold decision against the [original gates](README.md) by 27 December 2026. If blocked, limit the final sprint to unresolved critical issues and decide again by 3 January 2027. Neither date authorizes automatic publication.

Use the [Phase 6 reproduction steps](phase-6.md#reproduction) for the final eight. For the successful equation control, pass the development replay folder ending in `replay/I3` to `docs/launch/verify_equations.py`. Run with Python assertions enabled.
