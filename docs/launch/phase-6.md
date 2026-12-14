# Phase 6 release decision · 14 December 2026

**Hold the paid public launch.** [Candidate 13207f8](https://github.com/sangukissu/pdfengine/commit/13207f8) passed [isolated CI](https://github.com/sangukissu/pdfengine/actions/runs/49235575425). Four of the eight final cases still lack the required content evidence. Even if every other instructor task passes, the instructor group can reach only three of its five required conversions today. Dodo provider settlement is also unverified. No update to production or payment settings was made during Phase 6.

## Scope and decision

The first run used the eight reserved public PDFs, all hashes verified against the frozen manifest. They total 46 pages. Each went through local engine handlers, the web editor schema and size limit, compilation, verification and bundle readback. The subsequent runs are retests of those same examples. They no longer represent unseen inputs. No new Gemini requests were made. Production normally uses the model, so the failures observed on this offline path do not establish production frequencies. No customer PDF was used.

All eight initial reports had 100% minimum word recall, no delivery findings and structurally verified PDFs. Yet the calendar had no table, a math exercise lost every graph and two forms offered duplicate answers. The [independent checks](verify_final.py) keep the release gate red even when the mechanical checks pass. They supplement visual comparison and do not grant manual approval.

| Task | Initial observation and retest | Decision |
| --- | --- | --- |
| A5 school calendar | The rotated calendar became disconnected date sequences. The second page also lost its key table. Both pages now receive a grid warning. Neither has a semantic table. | Blocked. Day, week, exception and legend associations require reconstruction. |
| A6 volunteer application | The first PDF contained 62 positions, including a second set of prompts, and no answers for the availability matrix. The retest has 57 answers at 58 positions, including all 14 day and time combinations, four independent interests, a two-option question, references, signature and date. | Form mechanics passed. Check short captions such as “from” and “per” in context. The source has no explicit return destination. None was added. |
| G5 permit guide | Recovered six external destinations, 14 checklist inputs and all 1,028 normalized source tokens in order. Four closely spaced links failed the browser check in both the bare snippet and saved editor copy. Inherited line spacing fixed both. | Checklist and publication checks passed. Retain the review of wrapped option text. |
| G6 approved minutes | All 3,543 normalized source tokens appear in order in PDF, HTML and Canvas, including motions, votes and adjournment. The external link remains in the PDF. | Text and order checks passed. This comparison ignores punctuation and permits extra output. |
| I5 calculus handout | The first output contained none of the 11 vector plots. All 11 crops now carry individually paired source labels. All still require descriptions. The worksheet has no semantic equations, and stacked fractions lose their relationships. | Blocked. A reader must be able to work the matching exercise and understand the expressions without seeing the original. |
| I6 lecture slides | All 1,250 normalized tokens appear in sequence. Comparison with source page 3 showed integrals displayed as Z and broken fractions. The underlying font encoding makes the source text itself a poor oracle. Six pages now flag notation. | Blocked. Correct visible notation, semantic markup and speech remain unproved. |
| C5 bilingual consent | Initially 49 controls, including repeated write-ins. Now 17 independent answers per language. Patient, representative, counselor, initials, signature and date prompts survive. | Form mechanics passed. Verify language switching and the role of each repeated signature with a reader before claiming full acceptance. |
| C6 preparation packet | All 1,371 normalized tokens appear in sequence. In the export, entries originally separated by cells run together, and one group starts on a different page from its heading. Pages 3–5 are now flagged. | Hold. Demonstrate the exact association of each entry with its instructions, including after reflow. No inference about the medical accuracy of the source. |

## What the fixes cover

- The fallback now replaces recognized write-in rows in place. It expands a blank matrix only with distinct printed axis labels and no filled cells. A source containing actual entries is a neighboring control. A second normalization pass previously combined different hidden fields after long names were shortened. The retest preserves 204 controls in both exports of the large tax-form probe, matching the baseline. The integrity check still rejects missing fields.
- Vector crops require a group of frames and curve evidence. Caption pairing requires a complete, unique alignment. Ambiguous captions remain in the source text. The fallback never invents graph descriptions. Grid, form and notation checks run during extraction and surface page-specific review guidance. These heuristics can miss layouts and add warnings.
- Every final PDF verified with zero failed checks. All eight bundles passed CRC and byte comparison. The 105 independent answers across A6, G5 and C5 were changed and reopened in memory. Chrome reached all 105 in order with JavaScript disabled. The 27 final browser results include eight standalone pages, eight snippets, eight local TinyMCE round trips and three forms. No final browser check failed. Those checks can pass while content is wrong.

## Earlier cases and independent regression probes

Local tests passed 184 engine checks and 64 web tests, plus type checking, checkout and upload recovery, and six generated web accessibility fixtures. The development retest used eight offline documents and seven documents with saved model responses, with no network calls to the model. This retest preceded the last graph caption change. No new graph crops were observed in the development cases. The earlier [scan decision](phase-3.md) still applies to I4. All 24 documents passed browser preflight, with source-quality guidance for I4.

All 15 development conversions produced verified PDFs and intact bundles. The web checks passed 50 of 50. All 363 development answers saved and reopened and were reachable by keyboard. The two table checks compared 16 and 138 rows respectively. A3, I1 and I3 still have delivery findings. A2 and C2 still lack additional model responses for recovery attempts. None of these checks can guarantee future model output or universal screen reader support.

The [scorecard](phase-6.csv) keeps the eight initial and final measurements separate. The guide probes use the first three pages or fewer. They measure changes against an earlier build. They do not represent a conversion success rate. The comparator deliberately reports historical failures and changed counts. Do not suppress its nonzero exit.

All 101 hashes matched the baseline. The final statuses matched individually, with 97 builds covering 256 sampled pages, two preflight exclusions and two compilation errors. One built file required inspection. Compared with the initial Phase 6 run, the final run raised new review notes on 32 sampled pages across 19 files. That is additional customer review work. The sample does not establish how many alerts were useful.

- The large tax form first failed integrity checking when 204 fields became 184. The fixed normalization preserved 204.
- The printed assessment probe changed from 38 to 36 positions. The older fallback appended two extra controls for prompts already printed with blanks. The current export also keeps two yes/no questions on one line independent. A five-page run verified separately. Several prompts remain ambiguous, including the individual parts of a date. The three-page comparison flagged 42 of 43 numeric tokens. The missing occurrence of 5 was in the original page counter on page one. The four-page reflow has new page counters. Both the calculation involving five minutes and question five remain present.
- The large zoning map and the over-limit handbook were blocked by triage as before. Two transit schedules still failed offline compilation on undecodable characters. The [earlier live replays](../benchmarks/2026-12-13-full-documents.md) are separate evidence. Neither schedule counts as a successful offline build.

## Remaining launch work

Keep the frozen tasks, with no new paid calls or restoration work. Resolve the following before promoting the candidate.

1. Preserve the calendar's groups and nested day headings. Check the clinical packet's grouping with someone following the instructions across a page break. Require proof for all reading formats. A warning cannot replace a missing relationship.
2. Demonstrate the actual math workflow with usable graph descriptions and intact formulas in PDF, HTML and the saved course copy. Read the examples with a screen reader. Reject incorrect equations even when the source text matches. Record untested live behavior separately.
3. Complete a provider-originated sandbox purchase, callback, return to the selected file, credit reconciliation and duplicate delivery check against a test endpoint. The local Dodo test key is empty. The prior synthetic webhook and checkout redirect are insufficient evidence. No live transaction was made.
4. Recheck the same 23 conversions and I4 guidance against the acceptance criteria. Require an explicit decision by 27 December 2026. If still blocked, restrict the final sprint to unresolved P0/P1 items and decide again by 3 January 2027. No automatic publication on either date.

## Reproduction

From the repository root with the local archives, engine virtual environment, Chrome and the Phase 5 browser dependencies installed. Use a new destination for each run. The last command exits nonzero for the unresolved content checks.

```powershell
$base = "pdf-engine/.pytest_cache/launch"
$env:NODE_PATH = (Resolve-Path "$base/browser/node_modules").Path
$env:PYTHONUTF8 = "1"
$env:TESSDATA_PREFIX = (Resolve-Path "$base/tessdata").Path
$out = "$base/final-repeat"
pdf-engine/.venv/Scripts/python.exe docs/launch/run_final.py $out
node docs/launch/verify_publishing.cjs $out "$out/publish.json" --editor --final
node docs/launch/verify_form_keyboard.cjs $out --final
pdf-engine/.venv/Scripts/python.exe docs/launch/verify_final.py $out
```

For the [regression harness](../../pdf-engine/tests/run_content_corpus.py), run from `pdf-engine` with the local baseline. Use a fresh filename and omit the baseline for a first measurement.

```powershell
.venv/Scripts/python.exe tests/run_content_corpus.py ../wild-test-pdfs --workers 3 --baseline .pytest_cache/quality-audit/release.jsonl --output .pytest_cache/launch/probes-repeat.jsonl
```
