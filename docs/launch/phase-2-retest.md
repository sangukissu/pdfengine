# Phase 2 verification · 13 December 2026

**Decision · Hold the public launch.** The candidate is on `codex/pdf-conversion-benchmarks`. Production remains at the Phase 1 release. The [initial findings](phase-2.md) are retained as a baseline. Compare the [candidate results](phase-2-retest.csv) by case and mode.

The 16 development documents span 72 pages. Twelve offline runs and seven replays overlap on three documents. No new Gemini requests were sent. The eight final cases remain reserved. Model responses are from the earlier capped run, so A2 and C2 have no saved responses for further recovery requests. The offline route is a fallback. These measurements cannot establish the real production frequency of any failure.

Candidate `378fe5d` passed 160 engine tests locally. The [isolated workflow](https://github.com/sangukissu/pdfengine/actions/runs/49095767900) passed type checking, 56 web tests and a six-job, 18-page container run in 7.68 to 11.39 seconds per job. Seven focused container tests passed and one skipped. All 19 candidate runs produced verified PDFs and intact bundles. All comparable editor anchors were retained in order. Ambiguous anchors and incorrect extraction order can escape this test. The hosted staging exercise remains outstanding.

## What changed and what passed

The engine uses printed coordinates, widget properties, repeated column headers, native reading order and printed counters. No source ID, customer name, domain, document hash or expected phrase is part of the conversion logic. Specific expectations belong in the acceptance tests.

| Workflow | Initial observation | Candidate evidence |
| --- | --- | --- |
| Volunteer application A2 | 25 answers on replay, 47 offline | 34 in PDF and web form on both paths, including six checkboxes. Reused source names no longer combine contact answers. Offline retained two image assets. |
| Consent C1 | Eight answers for nine questions | Nine answers. Five required fields, two radio groups with different answers saved and reopened independently. |
| History C2 | 14 answers in capped response, 88 offline | 98 positions on both paths. Repeating medication fields retain their row numbers. The checked negative option stays checked. Its full question now accompanies both options. |
| Registration packet C4 | Offline web form generated 136 controls with only 120 names. Most printed boxes were static. | The six source pages contain 55, 12, 3, 4, 12 and 15 printed boxes. The final offline result has all 101 checkboxes and 98 write-in controls. PDF and web form each have 199 distinct names. The rendered PDF reflows to 13 pages. Some labels repeat beside their write-in controls. Each source page requires review. |
| Permit G4 | One input in original live result | 39 inputs on replay, including 15 checkboxes, 24 write-in fields and a separate affidavit. Source column boundaries disambiguate nested choices. Offline alone still yields static text. |
| Slides I2 | Three swapped slide pairs and three missing destinations | All 17 slide numbers occur sequentially in the PDF text, standalone HTML and Canvas outputs. All five original external destinations are represented in the PDF. Review remains appropriate because source link rectangles were misplaced. |
| Library schedule A4 and municipal fees G2 | Flattened tables and displaced headings | 16 and 138 source rows respectively, including headers. Nonempty cell contents match in row order across both markup exports. A merged note after four regular rows no longer crashes extraction. This comparison ignores spacing and empty cells. |
| Bilingual notice A3 | English substitution in Spanish paragraph | Original wording survives in the PDF and both markup exports. Spanish language tags are present. The PDF numeric warning still requires review. |
| Scan I4 | Page 10 interleaved references with body copy | Seven independently selected text anchors from the body, references and directory are in sequence in all three reading outputs. All 29 source pages have non-figure blocks. The text layer is still untrusted. |

The [readback check](verify_candidate.py) fills and reopens in-memory copies of the four replay PDFs using synthetic values. It verifies 180 answer identities, controls in PDF and web-form order, required flags, checked states, radio selections and PDF field values. All PDF widget pages declare structural tab order. This does not simulate a person navigating with a keyboard or a screen reader.

## Outstanding acceptance evidence

- **Scans remain unqualified.** The offline I4 output contains OCR errors, including a garbled time. The 29-page document is outside the approved live-call limit. Do not report its offline word recall as 100%. A clean tagged file and the corrected sample order cannot establish transcription accuracy.
- **Forms require a usability check.** Check the inferred grouping against the original on G4 and C4, including repeated sections, opt-outs and mutually exclusive choices. The paper grids do not encode which selections exclude one another. The candidate keeps independent checkboxes and flags those pages. A review warning alone cannot earn acceptance.
- **Spoken math and bilingual speech remain untested.** I3 has 32 math expressions with spoken descriptions. Visual review of the worksheet and inspection of the descriptions cannot establish how software announces fraction grouping, roots or powers. A3 still needs language switching verified in a viewer.
- **Release order remains unchanged.** Complete the outstanding conversion evidence before advancing to self-service, the 30-job staged exercise, accessibility testing and the reserved final sample. The decision date remains 27 December. Keep the test population fixed.

## Reproduction

From `pdf-engine` with the local public source archive and saved responses, choose a fresh output directory. All commands are local. The candidate runner rejects changed source hashes and disables the live client.

```powershell
.\.venv\Scripts\python.exe tests/replay_launch.py .pytest_cache/launch .pytest_cache/launch/new-candidate --candidate
.\.venv\Scripts\python.exe tests/launch_scorecard.py .pytest_cache/launch new-candidate --candidate
.\.venv\Scripts\python.exe ../docs/launch/verify_candidate.py .pytest_cache/launch/new-candidate
```

Only the scorecard, test code and findings are committed. PDFs, downloaded input files, account details, raw responses and filled test data stay out of Git.
