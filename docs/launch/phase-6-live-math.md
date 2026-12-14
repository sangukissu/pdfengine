# Phase 6 live Gemini math qualification · 14 December 2026

**Historical evidence.** See the [later formula integrity retest](phase-6-formula-integrity.md) for the additional defects found after this run, their corrections and current release status.

**Hold the paid public launch.** Authorized live Gemini production-path qualification for both reserved instructor math tasks (`I5`, 2 pages; `I6`, 16 pages) is **complete and verified**, closing Gate 1 of the three external gates left open in [phase-6-math.md](phase-6-math.md). Public launch remains on **HOLD** for the two remaining external gates:

1. **Dodo provider sandbox settlement:** No provisioned Dodo test-mode API key, matching webhook secret, current test-mode product IDs (`DODO_PRODUCT_PACK_60`, `DODO_PRODUCT_PACK_300`, `DODO_PRODUCT_PACK_1500`, `DODO_PRODUCT_PACK_5000`, `DODO_PRODUCT_AGENCY_MONTHLY`), or reachable candidate webhook endpoint exist locally, and live payment transactions are prohibited.
2. **Human screen-reader and viewer sign-off:** Automated Chrome AXTree, PDF tag-tree, keyboard, 320px reflow, and TinyMCE 8.11.1 publishing checks passed on the live-qualified outputs, but manual NVDA (+ MathCAT), JAWS, VoiceOver, and Adobe Acrobat checks on the Section 4C customer tasks remain open.

Production remains on Phase 1 (`b3b79d1`). No live payment transactions or deployments were executed.

## Live Gemini metering and replay discipline

Both frozen source hashes (`I5.pdf`, `I6.pdf`) were verified against [acceptance.json](acceptance.json) before invoking Gemini (`GEMINI_PRIMARY_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-3.8-flash`). All 29 raw `RawPageExtraction` responses were saved privately in ignored cache (`live-final-20261214-155400/live/{I5,I6}/`, never committed) and replayed offline at `$0` after general engine fixes. Estimated USD cost uses the 2026 paid-tier rates in `web/src/lib/a11y/run-cost.ts` (`$0.30 / $2.50` per 1M input/output tokens for `gemini-3.5-flash-lite`; `$0.75 / $3.75` for `gemini-3.8-flash`).

| Case | Pages | Gemini calls | Model breakdown | Input tokens | Output tokens | Est. USD | Live wall time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `I5` | 2 | 2 | 2 `gemini-3.5-flash-lite` (0 retries) | 5,955 | 4,209 | `$0.01231` | 9.57 s |
| `I6` | 16 | 27 | 16 `gemini-3.5-flash-lite` + 11 `gemini-3.8-flash` retries | 85,314 | 21,498 | `$0.10841` | 197.28 s |
| **Total** | **18** | **29 / 36 ceiling** | **18 primary + 11 fallback** | **91,269** | **25,707** | **`$0.12071`** | **206.85 s** |

## Production defects exposed by live Gemini and general fixes

Running the real Gemini Vision path surfaced five production defects that offline extraction masked. Every fix is general (zero PDF-specific rules) and covered by synthetic unit and negative-control tests in `pdf-engine/tests/test_math_pipeline.py`:

1. **Uncropped and undescribed vector plots (`pdf-engine/app/source_layout.py`, `extractor.py`):** Live Gemini returned 11 `FigureBlock(figure_kind="chart", bbox=None, caption=None, alt_text="")` on `I5` page 2, producing 0 cropped figures and 11 empty placeholder boxes (`"Figure description: Figure from page 2"`). Added `recover_vector_plot_figures()` in `source_layout.py` and invoked it in `extractor.py` prior to figure asset upload: pairs detected vector `plots(page, drawings)` with uncropped/undescribed figure blocks, crops PNGs from the rendered page, attaches geometric `_plot_labels()` captions (removing duplicate standalone label paragraphs), and populates objective `describe_vector_plot()` descriptions.
2. **Algebraic plain-text runs (`pdf-engine/app/math_speech.py`, `normalizer.py`):** Live Gemini emitted 8 of 10 `I5` page 1 exercises (`9x^7`, `7x^{11}+x^{3/2}`, `5e^x+2e^{3x}`, `3 sin(5x) + 7 cos(11x)`), `I5` page 2 derivative primes (`f'`, `f''`), `I6` slide 16 event subscripts (`A_i`, `B_i`, `C_i`), and `I6` slide 4 chained inequality (`0 < x < y < 1`) as plain `TextRun`s with `sup`/`sub` or italic spans rather than `math_latex`. Added strictly guarded `promote_algebraic_runs()` in `math_speech.py`, with negative controls preserving prose footnotes (`competitions^1`), ordinals (`2nd`), chemical formulas (`H_2O`, `CO_2`), single comparisons (`score > 50`), legacy broken-encoding font mojibake (`¼`, `ð`, `þ`, `Þ`), and operator-attached superscripts (`-^{8}`, `=^{3}`).
3. **Multi-line alignment environments emitting malformed `<mi>&</mi>` (`pdf-engine/app/math_speech.py`, `normalizer.py`, `compiler_html.py`):** Live Gemini emitted `\begin{aligned} ... &= ... \\ ... \end{aligned}` on `I6` slide 15; `latex2mathml` does not support `aligned` and emitted unescaped `<mi>&</mi>` in HTML and Canvas outputs. Added `split_aligned_latex()` so `normalizer.py` splits multi-line alignment environments (`aligned`, `align*`, `gather*`, `eqnarray*`, `split`) into individual `MathBlock`s with per-line spoken English, plus defensive `&` stripping in `_latex_to_mathml()`.
4. **Canonical LaTeX and unambiguous ClearSpeak fraction speech (`pdf-engine/app/math_speech.py`, `extractor.py`, `normalizer.py`, `latex_to_typst.py`):** Added `canonicalize_latex()` to normalize consecutive bare integrals (`\int \int` → `\iint`), overbars (`\bar{A}` → `\overline{A}`, matching `"bar": "overline"` in `latex_to_typst.py` and avoiding precomposed `Ā` `U+0100` PDF anchor mismatches), and bare single-char big-operator limits (`\bigcup_{i=1}^n` → `\bigcup_{i=1}^{n}`). Added `ensure_clear_math_speech()` in `extractor.py` (initial extraction only, preserving human Review Studio edits) to remove the old `"Mathematical formula: ..."` fallback that blocked `latex_to_spoken()` and to upgrade ambiguous compound-fraction speech (`\frac{f(x)}{g(x)}`, quotient rule) with explicit `start fraction ... over ... end fraction` boundaries.
5. **Whitespace separator preservation and MathML spacing (`pdf-engine/app/normalizer.py`, `export_inventory.py`, `docs/launch/verify_final.py`):** Preserved whitespace-only separator runs between sibling runs (preventing `Chapter 1` + `' '` + `1.4 Set Theory` from collapsing into `Chapter 11.4 Set Theory`), stripped combining diacritics from fallback `TextRun.text` on `math_latex` runs, taught `export_inventory._MarkupReader` to separate `<mtext>` and wide `<mspace>` (`>= 0.5em` such as `\quad`) without breaking thin differential kerning (`0.167em` `\,` in `dx \, dy`), and updated `verify_final.py` `_source_text()` to exclude repeated running headers/footers via `strip_repeated_headers_footers_and_watermarks`.

## Verified live-replay outcomes (`live-final-combined-20261214-165600`)

Updated 23-conversion scorecard: [phase-6-live-math.csv](phase-6-live-math.csv) (preserving [phase-6-math.csv](phase-6-math.csv) and all prior scorecards unchanged).

| Case | Extraction | Equations | Figures | Structural & reading order | `verify_final.py` | Publishing & Chrome AXTree | Visual check vs. frozen PDF |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `I5` (2p) | `live-replay` (2 calls) | 13 (`10` p1, `3` p2) | 11 captioned vector plots (`0` alt flags) | `verified=True`, `failed_checks=0`, `order_missing=[0, 0, 0]`; p1 delivery `text`/`numbers` alerts honestly retained (LaTeX vs. raw linear PDF `9x7`/`5ex`) | **Pass** (`[]`, 0 risks) | 3/3 checks passed (incl. TinyMCE 8.11.1); AXTree `math: 13`, `image: 11`, `heading: 7`, `badAmp: 0` | Verified rendered pages 1–4: all 10 exercises crisp, all 11 graphs (`Figure 1: f`–`Figure 11: 4)`) sharp with geometric descriptions, no orphan labels |
| `I6` (16p) | `live-replay` (27 calls) | 54 (`15` display, `39` inline across all 7 math slides `{3:5, 4:2, 12:10, 13:17, 14:11, 15:6, 16:3}`) | 0 | `verified=True`, `failed_checks=0`, `order_missing=[0, 0, 0]`, **0 delivery findings across 16 pages**, 1,078 stripped source tokens in exact order in PDF/HTML/Canvas | **Pass** (`[]`, 0 risks) | 3/3 checks passed (incl. TinyMCE 8.11.1); AXTree `math: 54`, `heading: 31`, `badAmp: 0` | Verified rendered pages 2, 3, 9, 10: calculus rules, `\iint`, `0 < x < y < 1`, De Morgan's laws, big `\bigcup`/`\bigcap`, and `A_i, B_i, C_i` clean with zero `&` artifacts |

## Full verification and regression summary

- **Final 8-document combined suite (`live-final-combined-20261214-165600` = 6 offline final docs + live-replay `I5` and `I6`):**
  - `verify_final.py`: **8/8 passed, 0 risks** (`A5`, `A6`, `G5`, `G6`, `I5`, `I6`, `C5`, `C6`). Offline baseline `final-20261214-160800` also re-verified **8/8 passed, 0 risks**.
  - `verify_publishing.cjs --editor --final`: **27 exports, 0 failures** (Chrome `159.0.8154.59`, axe-core, 320px reflow, TinyMCE 8.11.1).
  - `verify_form_keyboard.cjs --final`: **A6 57, C5 34, G5 14** answers reached.
- **Development regression (`I3` saved-Gemini replay):** Freshly recompiled `I3` passed (`verified=True`, `failed_checks=0`, `32` equations, `0` errors, `order_missing=[0, 0, 0]`).
- **101 guide probes (`probes-20261214-165000.jsonl` + LIGO re-check):** **97 built, 2 blocked, 2 pre-existing Chapel Hill offline font failures (`056`, `057`), 0 status or hash diffs vs. `probes6final.jsonl` and `sprint-grid.jsonl`, 204 IRS Form 1040 widgets preserved**. The run caught 1 regression vs. `probes-20261214-160800.jsonl` on `17_arxiv_ligo_1602_03837.pdf` (`words` dropped `1.0` → `0.9968` and new HTML `numbers` finding from legacy APS font mojibake `¼ ð þ Þ` + operator-attached superscripts `-^{8} =^{3}`); adding the mojibake and operand-base guard in `promote_algebraic_runs()` restored LIGO to `status=built`, `words=1.0`, `numbers=1.0`, `failed_checks=0`, `delivery=[]` (101/101 parity with `probes-20261214-160800.jsonl`).
- **Automated unit tests:** `pdf-engine` pytest full suite (`199 passed, 1 skipped, 0 failed` including all new live-Gemini math/plot/mojibake tests; `web` unchanged since verified `0` typecheck errors and `65/65` tests).

## Remaining prerequisites for GO (unchanged external gates)

1. **Dodo provider sandbox settlement:** Provision test-mode `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_MODE=test`, matching `DODO_PAYMENTS_WEBHOOK_SECRET`, and the five `DODO_PRODUCT_*` IDs expected by `web/src/data/plans.ts`, point `NEXT_PUBLIC_SITE_URL` to a reachable candidate test origin with `<origin>/api/webhooks/dodo` registered, run one sandbox checkout + idempotent webhook replay, and confirm exactly one D1 credit grant.
2. **Human screen-reader and viewer sign-off:** Run the manual NVDA (+ MathCAT), JAWS, VoiceOver, and Adobe Acrobat checklist documented in [phase-6-math.md](phase-6-math.md) on the final exports (including the newly live-qualified `I5` and `I6` bundles).

Decision deadline remains **27 December 2026** (or **3 January 2027** if a follow-up sprint is required).
