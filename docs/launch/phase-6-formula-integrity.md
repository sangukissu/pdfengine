# Formula integrity retest · 14 December 2026

**The three reproduced engineering defects are fixed in [2b2841b](https://github.com/sangukissu/pdfengine/commit/2b2841b).** [Isolated CI passed both jobs](https://github.com/sangukissu/pdfengine/actions/runs/49294246591). This candidate is on the benchmark branch. Keep the public release on hold until provider settlement and human accessibility review are demonstrated. Production was unchanged during the retest.

## Reproductions and results

| Failure | Correction | Independent check |
| --- | --- | --- |
| Changing an equation left the old speech intact | An inline or display formula edit invalidates its previous description. The editor explains this. An empty speech field gets generated speech at build time. A manual replacement is preserved. Editing neighboring prose leaves the existing label alone. | In Chrome, changed an inline square and a display reciprocal to a cube without editing either label. Passed the serialized review through normalization and both compilers. Both PDF Formula tags, both HTML labels and both Canvas labels said “x cubed”. The local preview can show the LaTeX until the build. |
| Matrix and piecewise cells merged | Only outer alignment tabs in alignment environments are removed. A shared parser distinguishes escaped separators, nested grids, row boundaries and columns. Speech identifies rows or cases. | A two-by-two matrix and a two-branch piecewise expression retained all eight cells across the two expressions in both markup files. Inspected the rendered PDF. The local TinyMCE round trip kept distinct row and cell delimiters. The clipboard supports simple fenced rectangular grids and rejects ambiguous or merged layouts. |
| A reviewed exponent could disagree with delivered content without failing the gate | Compare the ordered MathML trees with a direct conversion of the reviewed equations. Trace each PDF formula to its marked content, compare visible symbol counts independently of its speech, and require each sampled operator and spoken phrase to occur together. | On a private copy of I5, changed only the first reviewed exponent from 7 to 9. The old gate returned no issues. The new gate identified formula 1 in each of PDF, HTML and Canvas. A separate test changed a superscript to a subscript in the snippet alone. Only that format failed. |

These checks compare exports with the reviewed content. An incorrect original reading could be replicated consistently. The PDF symbol check ignores order and two-dimensional placement. It cannot establish mathematical equivalence or how a screen reader will announce an expression. Use source comparison and reader tasks for that purpose. Previously delivered documents with manually edited formulas were not changed.

## Coverage and provenance

- **204 local engine tests and 65 web tests passed.** Type checking, the actual Chrome editing test and preflight passed. The new [engine regression tests](../../pdf-engine/tests/test_formula_integrity.py) and the earlier [math tests](../../pdf-engine/tests/test_math_pipeline.py) run inside the isolated container job. The shared [equation checker](../../pdf-engine/tests/equation_checks.py) and [PDF readback](../../pdf-engine/tests/formula_pdf.py) live in the mounted test directory. This removes a dependency on the host's documentation folder inside Docker.
- **All eight final cases were rebuilt offline.** The same gate passed again with fresh compiles of the two saved Gemini-derived review inputs for I5 and I6 substituted into that set. These contained 13 and 54 equations. The I3 saved control retained 32 descriptions. No new model requests or real transactions. The earlier [model qualification report](phase-6-live-math.md) describes the prior extraction run.
- **77 publishing checks passed**, including 27 on the final candidate outputs and 50 on stored development exports. Chrome reached 105 final and 363 development answers by keyboard. All 24 source hashes matched. Verified the 23 PDF reports and corresponding ZIP contents against their component files, using the later I3 recheck for the development bundle check. The 15 development conversions were not freshly extracted. I4 remains a source-quality case. Text or number alerts remain for I1, I3 and I5. Preserve these notes for review.
- The layout code is separated into token transcription, geometry, line classification and page assembly. The launch verifiers contain the case-specific expectations. The runtime has no task-ID routing.

**101 guide probes.** All 101 hashes and every recorded per-file result matched the earlier math baseline `probes-20261214-160800.jsonl`. There were 97 builds, two preflight exclusions and two existing Chapel Hill schedule failures from unreadable font encodings. The comparator exited 1 as expected, also flagging four builds for review relative to the older release baseline. All four had the same flags on the previous math build. The 204-control tax form retained all controls. This test samples at most three pages per file and cannot estimate a customer success rate.

## Reproduction

Use the environment setup in the [handoff](AGENT_HANDOFF.md#6-commands-in-powershell) and a new output directory. In the engine directory, run `.venv/Scripts/python.exe -m pytest -q tests/test_math_pipeline.py tests/test_formula_integrity.py`. In the web directory, run `node tests/verify_studio_editing.mjs`. From the repository root run the final, publishing and form keyboard commands in the handoff. The old handoff's expected failure for the original sprint artifacts is historical.

Local results for this session are under `pdf-engine/.pytest_cache/launch/sanity-1797252703508/`. Use `fresh` for the offline build, `compiled` for the combined build and `negative-control` only for the intentionally altered I5. The two saved inputs came from `live-final-combined-20261214-165600/offline`. The original files were left intact. Never commit those caches.

## Open release evidence

1. Run a provider-generated sandbox payment and duplicate delivery against a candidate test endpoint. Reconcile exactly one credit grant and confirm return to the selected file. Private test credentials and a matched sandbox product are required. See [Phase 3](phase-3.md).
2. Complete the [reader and viewer tasks](phase-6-math.md) with actual users or reviewers. Include the edited and rebuilt formulas, retained graph descriptions, matrix cells, bilingual forms and table navigation. The earlier assisted and automated checks do not substitute for these results.

The [decision gates](README.md#decision-gates) and original schedule are unchanged.
