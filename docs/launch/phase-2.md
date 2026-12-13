# Phase 2 · Conversion qualification · 13 December 2026

**HOLD for all four audiences.** The conversion gate remains open. Production is on b3b79d1. The candidate on `codex/pdf-conversion-benchmarks` includes d78543a, dd8cf91 and bbc1707. Do not infer task acceptance or a refund rate from automated passes.

## What ran

- Candidate checks passed 148 local engine tests. The [isolated workflow](https://github.com/sangukissu/pdfengine/actions/runs/49091426304) passed type checking and 56 web tests. The container completed six concurrent jobs covering 18 pages in 8.35 to 12.8 seconds per job. Seven focused container tests passed and one skipped. This used loopback storage with external networking disabled. Phase 4 still requires the staged exercise.

- The [frozen manifest](acceptance.json) has 16 development inputs covering 72 pages and eight reserved inputs covering 46 pages. No reserved input was converted. The 101 guide examples have a separate regression role.
- All 16 went through local extraction, the actual editor schema and size check, compilation, veraPDF, delivery comparison and PDF.js reading-order checks using local storage. All 16 generated structurally verified PDFs. Standalone HTML, Canvas and PDF were compared with their ZIP entries, along with web forms when present. All recorded bundles passed CRC and byte checks. Hosted downloads, CMS publication, keyboard access and speech remain unproven.
- Twelve inputs used offline extraction. Four used live Gemini first. Five unused requests from those four probes went to three existing development forms with suspicious offline output. This changed the planned allocation within the same 12-call ceiling. A3 used 1, G1 used 2, I3 used 2, C1 used 2, A2 used 2, G4 used 2 and C2 used 1. That is seven complete public documents, nine source pages, one or two pages per document. The three follow-ups were limited to one response per page. A2 could not retry, and C2 could not run its column recovery. Those failures demonstrate possible delivery under a restricted path. Their frequency on unrestricted production runs is unknown.
- All seven live inputs were replayed using saved responses locally without API requests. Replays check the candidate against those responses. They cannot establish future model behavior. The [26 rows](phase-2.csv) include 16 initial runs, three follow-ups and seven replays. No aggregate customer success percentage is justified.

## Release blockers

| Severity | Workflow | Evidence and disposition |
| --- | --- | --- |
| P0 | A3 bilingual publication | The live PDF replaced a Spanish clause with English plus model commentary. Minimum word recall was 98.73% and the editor flagged no page. Replay now restores the original clause in all three outputs, reaches 100% recall and asks for review. The separate numeric warning in the PDF involves a wrapped URL. Verify bilingual reading and language switching before closing. |
| P1 | C1 consent | Two required answers became one optional field. Counting radio options separately masked the shortfall in the original delivery check. Replay restored both required inputs and nine answers in the PDF and form. Verify keyboard order and distinct speech labels. |
| P1 | A2 volunteer application | 34 original widget positions, including reused names. Offline created 47 controls. The capped live run and replay produced 25 with minimum word recall 74.53%. The model returned 15 second-page field placeholders without usable labels. Contact and availability sections cannot be signed off. |
| P1 | G4 permit | A flat form produced one input in the live run. Replay produced six, including three initials, signature and date. The permit grid on page one remains static and now gets a review warning. Property, contact and cost answers still need usable controls. |
| P1 | C2 dental history | 98 widget positions, 88 offline controls, 14 controls in both capped live and replay outputs despite 100% word recall. Five tables retained text but lost editable cells. Check grid coordinates, defaults and choice groups independently of totals. |
| P1 evidence gap | I2 instructional slides | Offline source markers run 1 through 17. Exports put 6 before 5, 10 before 9 and 14 before 13. Three source destinations were missing from the PDF. The editor-to-export check saw zero inversions because extraction had already changed the order. No live result for this deck. |
| P1 evidence gap | A4 library policy and G2 fees | Offline A4 retained the one-hold rule, 30-item limit and amendment dates but reordered header and value text in the loan schedule. G2 retained the copy charge, free notary service, returned-check fee and final approval exceptions. Both lack HTML table markup. Confirm the original row and column associations on the production path. |

## Other development evidence

| Case | Observed | Remains to verify |
| --- | --- | --- |
| A1 | Beverage volume, 75 lb threshold, email and safety limits survive. Repeated title text appears in offline output. | Flyer section and heading navigation |
| G1 | Live date, time, location and separate posting date survive. Source words appear in sequence across all three outputs. | Notice navigation and publishing |
| G3 | January 21 meeting and item 19 adjournment at 8:23 PM survive. All 93 numeric occurrences appear in the same sequence in the three reading outputs. | Motion and vote associations |
| I1 | Course identifier, term, grading range and closing alert survive. A line break at a grade range triggers a numeric warning. | Policies and accessible grading navigation |
| I3 | 32 MathML elements in standalone HTML. Automated text and number checks warn. | Compare spoken bounds, powers, roots and denominators against the worksheet |
| I4 | Identifiers survive. All 29 pages lack reliable comparison text. | Independently transcribe samples and verify all body pages and chapter order. No OCR fidelity claim |
| C3 | Both contact numbers remain paired with their correct hours. All 32 numeric occurrences match in order in PDF and standalone HTML. | Clinical instructions, exceptions and urgent actions need human comparison |
| C4 | Six source pages, 136 generated controls in offline PDF and form. | Section ownership, duplicates, label associations, values and order |

## Fixed next checkpoint

1. Keep the development set fixed. Resolve the common form problem using source geometry and explicit control identities through extraction, review and both interactive exports. Require a one-to-one question and answer inventory, grouped choices, required status, defaults and tab order on A2, C1, C2 and G4, with C4 as a neighboring control. Never invent a label to make counts match. A warning alone does not pass.
2. Compare source sequence and associations independently of the editor for A3, A4, G2 and I2. Confirm I4 from visible pages. Preserve the existing automated results and record any case that still needs reconstruction.
3. Close conversion only with demonstrated outcomes. Then proceed to self-service, the staged 30-job exercise, assistive technology and the eight reserved cases in the [release plan](README.md). Keep 27 December as the decision date. No broad launch with an unresolved P0 or P1.

## Reproduction

From `pdf-engine` with the development sources, local response archive and installed benchmark dependencies, use a fresh replay directory.

```powershell
.\.venv\Scripts\python.exe tests/replay_launch.py .pytest_cache/launch .pytest_cache/launch/new-replay
.\.venv\Scripts\python.exe tests/launch_scorecard.py .pytest_cache/launch new-replay
```

The tools never fetch sources or send prompts. Saved responses are local and excluded from Git. The replay matches by page and request sequence and fails a retry when no response exists. A different crop or prompt can change the real response. The original sources, editor documents, response bodies and compiled artifacts are excluded from this report.

CSV counts use named radio groups once and otherwise count control positions. Reused names, generated fields and inline blanks prevent direct equivalence to business questions. A blank form count means no web form was produced. The source sequence column checks whether normalized source words occur in order in PDF content streams, HTML and Canvas respectively. Extra words can pass. Extraction order, repeated headers and column layout can also cause differences. Unknown means the source was unsuitable for this check. Matched and ambiguous counts are PDF anchors. Missing and inversion counts span all three outputs relative to the editor. Neither check verifies speech.
