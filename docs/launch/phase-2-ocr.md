# Phase 2 · Scan and form retest · 13 December 2026

**Historical result.** The [14 December scope decision](phase-3.md) supersedes the request for a full live rerun and the I4 restoration gate. The original transcription findings below remain on record.

**Hold public launch.** Candidate `e2d8380` is on the benchmark branch. Production remains at Phase 1. The [scorecard](phase-2-ocr.csv) contains 12 offline runs and seven saved-response replays for the same 16 development documents. No new Gemini requests. No final cases opened. The [prior report](phase-2-retest.md) records the preceding candidate.

## What passed

All 19 runs produced verified PDFs and intact bundles. Comparable editor anchors stayed in sequence. The local engine suite passed 177 tests. The [isolated workflow](https://github.com/sangukissu/pdfengine/actions/runs/49097735705) passed type checking, 56 web tests, 23 focused container tests with one skip and six concurrent jobs covering 18 pages in 5.44 to 8.20 seconds per job. This leaves the staged 30-job gate outstanding.

The [readback check](verify_candidate.py) changed and reopened 363 PDF answers in memory, including radio states and appearances, and compared the exported controls with the web forms. The [keyboard check](verify_form_keyboard.cjs) reached the same 363 answers in order in headless Chrome 158 with JavaScript disabled. Tab reached each group, Right Arrow changed the radio selection, and Space toggled checkboxes. Earlier selections persisted. These tests cover the standalone web forms. They do not establish PDF viewer keyboard behavior, screen reader speech, mobile behavior or CMS compatibility.

| Development document | Source comparison and result |
| --- | --- |
| A2 and C1 replays | 34 volunteer answers and nine consent answers. Two consent groups remain independent. |
| C2 replay and offline | 98 positions represent 97 answers. The shared question has Yes and No options with No preselected. Changing it leaves the other 38 checkboxes independent. |
| G4 replay | 39 answers. The number field now includes its printed heading. The air conditioning, fireplace and roof choices follow the source columns. The number of squares is a write-in. The grid has no exclusive-choice instruction, so these remain independent. Offline extraction alone still leaves this permit static. |
| C4 offline | 101 printed boxes became 73 checkboxes and 28 radio options in 11 groups. Five binary questions, three pay schedules and three release decisions each accept one choice. Each release recipient retains four write-ins and three independent detail choices. All 100 write-ins have labels, including two previously missing signature lines. There are 184 answers and 201 positions. |

C4 minimum word recall fell from 100% to 98.41%. The missing source token in the reviewed text is the repeated OR separator. Each pair is now represented by one radio group. The script verifies the exact option text and grouping. Check-all questions and opt-outs stay selectable. A permissive paper form can still allow contradictory preferences. The converter does not invent dependencies, require a detail selection or infer a legal rule from placement. Users must check the intended combinations. A2 and C2 still lack saved responses for additional recovery attempts.

## Scan failure and stopping rule

I4 is a 29-page historical scan. Its embedded transcription is untrusted throughout. The local English recognizer reads only a damaged token with a unique matching source position, at two resolutions. A change requires agreement and preservation of legible digits. The limit is four candidate regions per page and 64 per document. The two resolutions share a recognition model. They cannot prove accuracy. Missing model data leaves the original text and review instructions in place.

The complete offline run corrected seven tokens. Visual checks included the time, telephone number and postal code on pages 9, 8 and 21. All three readings survived in PDF, HTML and Canvas. Eighteen other suspicious tokens remained flagged. The broader check identified pages 14, 16, 17, 20 and 26 for full transcription review. These counts are examples of detected damage, not an error-rate estimate. No trustworthy word recall is available.

Two visual checks failed across all three reading outputs. The phrase about substance use and public safety on page 17 and the annotated bibliography on page 20 remain garbled. Full-page local OCR trials also mixed columns or misread prose. The strict check therefore exits 1. Structural verification, page 10 reading order and local token repairs do not qualify this scan.

**Next decision.** Keep Phase 2 open. A production-path reading of the entire scan needs a separate authorization because 29 pages exceed the previous three-page limit and that allowance is exhausted. No splitting to bypass the cap. Compare the complete reading with the images, including the five high-risk pages. Require both passage checks and a usable reading without manual reconstruction. Preserve the December 27 decision date and existing seven-day fallback. Do not tune against the two phrases or open the final sample early.

## Reproduction

Run from `pdf-engine`. Use the same public archive, saved responses and English model pinned in the Dockerfile. The local keyboard check uses Chrome and playwright-core 1.66.0 installed under the ignored browser directory. Choose a new output directory each run.

```powershell
$env:TESSDATA_PREFIX = (Resolve-Path '.pytest_cache/launch/tessdata').Path
$env:NODE_PATH = (Resolve-Path '.pytest_cache/launch/browser/node_modules').Path
$python = '.\.venv\Scripts\python.exe'
& $python -m pytest -q
& $python tests/replay_launch.py .pytest_cache/launch .pytest_cache/launch/new-candidate --candidate
& $python tests/launch_scorecard.py .pytest_cache/launch new-candidate --candidate
node ../docs/launch/verify_form_keyboard.cjs .pytest_cache/launch/new-candidate
& $python ../docs/launch/verify_candidate.py .pytest_cache/launch/new-candidate --require-scan
```
