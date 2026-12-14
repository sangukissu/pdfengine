# PDFtoUA engineering handoff · 14 December 2026 · Asia/Kolkata

**Current status** — The [formula integrity retest](phase-6-formula-integrity.md) supersedes this earlier snapshot. The instructor checks now pass on offline builds and saved Gemini-derived inputs. The runtime candidate is `2b2841b`. No additional paid requests are authorized. Start with the remaining provider and human reader tasks in sections 4B and 4C. The following record retains the previous state for reproduction.

**Earlier handoff. Hold the paid public launch.** Finish the agreed release plan for all four audiences. Two instructor documents still fail content checks, a real provider test is missing, and several reader tasks remain open. Production is still on the Phase 1 application. The candidate is on a separate branch. No running job needs resuming. No paid Gemini calls remain.

## 1. First ten minutes

1. Work in `E:\tutorial\new-saas-idea` on Windows PowerShell. Use `codex/pdf-conversion-benchmarks`. If already there, stay there. Get the current state before changing anything. The remote candidate at handoff was `597a5b6` plus this documentation. Runtime commit `a8961a1` passed [isolated CI](https://github.com/sangukissu/pdfengine/actions/runs/49241185988). Remote main was `ee3de8a` (frozen manifest and scorecard). Last documented production runtime was `b3b79d1`. Check for later work before relying on these snapshots.
2. Read [product and audience](../PRODUCT_AND_POSITIONING.md), [release gates](README.md), [latest report](phase-6-layout.md), [23-case measurements](phase-6-layout.csv), [original eight-case observations](phase-6.md) and [frozen tasks](acceptance.json). For implementation see [architecture](../SYSTEM_ARCHITECTURE.md), [quality](../CONVERSION_QUALITY.md) and [compliance language](../COMPLIANCE_GUIDELINES.md). Older pricing and landing-page plans are superseded by the positioning document.
3. Verify the two failing jobs from saved artifacts using section 6. Inspect the source visually next to the PDF, HTML, snippet and review model. Start the reader checks and sandbox setup while resolving unavailable credentials. Keep the existing cohort. Do not re-run the whole historical campaign just to learn the state.
4. Ask only for missing external prerequisites. A new paid-call allowance must be explicit and cover the actual files and retries. A test-mode secret must be provided privately through configuration. Never request secrets in chat. Continue offline tasks while waiting.

```powershell
Set-Location 'E:\tutorial\new-saas-idea'
git status --short --branch
git log -5 --oneline
git ls-remote origin refs/heads/main refs/heads/codex/pdf-conversion-benchmarks
git diff --stat origin/main...HEAD
gh run view 49241185988 --json headSha,status,conclusion
```

**Preserve unrelated local work.** At handoff two tracked files had external edits, `pdf-engine/app/__init__.py` and `web/src/components/check/check-report.tsx`. Untracked work included `.claude/`, `pdf-engine/scripts/build.logo.py`, study-corpus scripts and manifest in `pdf-engine/tests/`, `web/.next-cf/`, `web/.next-verify/`, `web/src/app/(hairline)/`, `web/src/components/hairline/` and marketing files `hero-remediation-deck.tsx` and `pdf-sheet-art.tsx`. Check again. Stage explicit paths only. No resets, cleans, mass staging, deleting ignored caches or overwriting someone else's edits. The caches include the only local copies of some evidence. Local tests used this working directory. Isolated CI tested committed sources.

## 2. Owner's brief and boundaries

- PDFtoUA is self-service for small web agencies, municipalities and special districts, college instructors, and clinics publishing public material and blank forms. Preserve the promised PDF/UA-1, accessible HTML, CMS or Canvas copy, standalone web forms where applicable and bundles. Review Studio must let a buyer finish independently. Do not quietly exclude difficult audiences or claim perfect accessibility or zero support.
- Aim for reliable content and fair charging. The owner wants a finite public launch decision. The decision is due **27 December 2026**. If blocked, spend one final week only on unresolved P0/P1 and decide again by **3 January 2027**. No automatic release or extension. P0 includes financial, privacy, loss, unusable output and silent critical errors. P1 includes broken promised workflows or defects a buyer cannot correct.
- For each defect establish a general cause, a minimal synthetic reproduction, a neighboring case that must remain unchanged, and a regression test. No document names, hashes, source phrases, clinical words, agencies, dates or page-specific branches in runtime code. Per-document expectations belong in the benchmark. Split focused components. The owner explicitly dislikes huge files and running `pnpm.cmd run lint` after every small change. Run targeted checks first, full validation after substantive work.
- The 101 PDFs were collected for guides and reputation building. Reuse them for regressions only. The fixed cohort is 24 different public PDFs, 118 pages. All eight reserved cases have now been used. Retests are no longer unseen evidence. No new files to replace failures or dilute denominators.
- Readable scans stay in scope. I4 alone is a 29-page severely degraded archival scan. The owner explicitly excluded restoration. Preserve the warning before purchase, change-file option and unverified-text guidance in review. Never count I4 as a successful conversion. Do not spend on it again.
- **All previous Gemini allowances are exhausted.** The final ten calls sampled I4. None carry over. Do not run paid extraction, old live sampling scripts, app paths that trigger it, or SDK retries against a real key. No customer documents or patient data. No real card transaction, refund, live payment configuration change or external publishing. Previous approval covered synthetic Cloudflare testing including existing production resources. It does not waive account isolation, scoped cleanup or payment restrictions. Do not assume production will remain empty.
- The owner previously authorized deployment of the baseline. That was completed. The current release plan requires passing the gates first. No pushing to main or running deployment workflows to try things out.

## 3. What was completed and what each result proves

| Work | Evidence and limits |
| --- | --- |
| Phase 1 | [Production baseline](README.md) and [benchmark](../benchmarks/2026-12-13-full-documents.md). Repeated empty run fields made a 22-page budget exceed the 500 KiB editor limit. Compaction kept the limit and let four oversized cases through. An unrecoverable initial review restores the credit or releases the trial. Oversized edits must preserve the last save. Retain those protections. |
| Phase 2 | [Initial](phase-2.md), [retest](phase-2-retest.md), [OCR and forms](phase-2-ocr.md). Source-backed grouping, independent answers, form and scan safeguards. Seven documents have limited saved Gemini responses. Earlier cases A2 and C2 lack extra responses for recovery. Never infer live behavior from a replay. |
| Phase 3 | [Self-service](phase-3.md). Hosted synthetic trial and paid journeys exercised upload retry, review, rebuild, download, owner isolation, deletion, cancel and return. A real checkout redirect and simulated signed event were tested separately. Neither proves provider payment. No real mail delivery test. |
| Phase 4 | [Hosted workload](phase-4.md) and [30 results](phase-4.csv). Concurrency 1, 5 and 10. 66 debits in pages, six pages refunded, 60 net. Verified output survived duplicate callbacks. D1 batch fixes protect against interrupted grants, claims, debits and corrections. Temporary QA Worker and synthetic state removed. Production resources were used with the old engine and prepared extraction data. This did not qualify model capacity or the latest engine. |
| Phase 5 | [Publishing and assistive technology](phase-5.md). Chrome, keyboard, reflow, local TinyMCE and selected Orca tests. Native MathML and clipboard speech differ. PDF form fields were not reliably announced in tested viewers. No actual Canvas tenant, CMS or universal viewer claim. |
| Phase 6 | [Before](phase-6.md) and [after](phase-6-layout.md). 23 full conversions covering 89 pages, 16 offline including all eight final cases, seven saved model replays. All PDF structural checks and ZIP comparisons passed. 77 browser checks passed. All 468 independent PDF answers saved and reopened. Their web counterparts were reachable by keyboard. 189 local engine and 64 web tests passed plus type checking. The independent content gate remains red. |

Commit map for digging into a specific decision on this branch. Use `git show --stat <sha>` and `git log --oneline origin/main..HEAD` for the complete sequence.

- `bd206b2`, `a4f7d40`, `be25aeb`, `378fe5d`, `e2d8380` cover source layout, independent choices, repeated names, text and scan safeguards.
- `2660a67`, `bfbce50`, `57ec15a` cover pre-purchase guidance, deletion retries, checkout resume and atomic credits. `8a8e545` and `f53a60f` added and then retired a temporary QA binding workflow. It is gone deliberately.
- `b196382`, `805245e` cover narrow-screen publishing, page links, clipboard formulas and speech. `13207f8` covers plotted figures and printed answers. `a8961a1` covers grouped and rotated tables, editing and notation warnings. `597a5b6` adds the latest measurements and equation checks. No post-Phase-1 runtime changes were deployed in these runs.

## 4. Remaining work in priority order

### A. Instructor content and risk to paying customers

**I5** is a two-page calculus handout. On page 1, powers, radicals, exponentials and stacked fractions lose their relationships. On page 2, the reader has to match functions with derivatives. The original fallback lost all plots. The current fallback preserves 11 source-labeled crops. They still need useful descriptions and neither page has editable formulas. Verify graph order, axes, curve behavior, labels and the distinction between the function and its derivatives. Do not invent features, give away an answer to the exercise, or accept a caption such as “a)” as a description.

**I6** is a 16-page statistics lecture. Inspect pages 3, 4 and 12–15, then the rest of the complete lecture. Mathematical fonts can encode an integral as a letter, with bounds, numerators and denominators on separate lines. All 1,250 normalized tokens can match while the meaning is wrong. Check the quotient rule, integrals, variables, inequalities, set operations and parentheses visually against the printed source. Never replace a literal Z or R globally. Keep legitimate letters and nearby prose as negative controls.

1. Compare original renders, `reviewed.json`, output PDF tags and visible content, HTML MathML and saved course copy. Determine the first stage at which each relationship disappears. The latest eight cases used offline extraction. There are no saved production model responses for I5 or I6. Do not call these proven production failure rates.
2. Use I3 as the successful replay control. It preserves 32 descriptions in order and still raises flattened text and numeric alerts. [verify_equations.py](verify_equations.py) checks PDF Formula/Alt order, MathML counts and web speech against the reviewed structure, including lists and tables. It cannot prove mathematical accuracy. [verify_final.py](verify_final.py) requires coverage of the designated pages. A single formula per page is still insufficient evidence of completeness. Compare each exercise and its spoken grouping to the source. Add negative tests for missing speech, scrambled order, missing operators and a nearby non-math case.
3. Trace `pdf-engine/app/text_quality.py`, `triage.py`, `extractor.py`, `source_layout.py`, `schemas.py`, `normalizer.py`, `fidelity.py`, `latex_to_typst.py`, `compiler_typst.py`, `compiler_html.py`, `delivery_audit.py` and `export_inventory.py`. Source detection, structured extraction, normalization and output are different steps. Validate both inline and display equations. Keep a legible original and a route to correct uncertain output. Prefer demonstrable relationships over speculative OCR fixes.
4. Web paths under `web/src/` include `lib/a11y/{browser-check,ast-schema,editor-math,delivery,review-check}.ts`, `components/review-studio.tsx` and `components/studio/{notation-fields,table-cells,block-editor-card,paper-preview,downloads-panel}.tsx`. Check the actual gray areas where blank equations, edits, save/reload or rebuild could remove math or speech. Test keyboard access. The new page warning says when no editable formula survived and points to Add to page → Formula. It is advisory. It does not halt delivery or automatically refund. Avoid treating every possible notation hint as a failed job.
5. Follow a confirmed unusable conversion through trial, paid, retry, rebuild, delayed callback and previous verified version. Check `web/src/lib/a11y/{engine-callback,engine-runs,remediate-guard,free-trial,limits}.ts`, `web/src/app/api/engine/callback/route.ts`, and credit code below. No silent critical error, duplicate charge, lost last verified version or false “ready” message. Verify that the remedy matches the documented policy. Do not introduce new refund terms on your own. Compare public promises with evidence, especially `web/src/data/seo/{errors-tables-visuals,guides-education}.ts`. Flag unsupported guarantees.
6. If new live evidence is needed, obtain a fresh explicit ceiling covering these complete public documents, including retries, fallbacks and any additional calls. **I6 exceeds the old three-page restriction.** Measure requested scope before asking. Use a hard limiter at the actual outgoing request layer, disable uncounted retries and log attempts without secrets. Stop at the ceiling. Partial reads are diagnostic only. No production-path acceptance from partial pages. If no budget, leave live evidence open and continue the remaining work.

### B. Dodo provider settlement

**Current state** — `web/.env.local` had no usable test API key at last check. No Dodo environment variables were present in the shell. The old QA endpoint has been removed. A real checkout page HTTP 200, a mocked redirect and a synthetic signed webhook are three separate checks. None settles the provider gate.

1. Read [Phase 3](phase-3.md) and [Phase 4](phase-4.md). Inspect `web/src/app/api/checkout/route.ts`, `web/src/app/api/webhooks/dodo/route.ts`, `web/src/lib/accounts/{dodo,dodo-webhook,credits}.ts`, `web/src/data/plans.ts`, `web/src/lib/a11y/pending-file.ts`, `web/src/components/check/fix-flow.tsx` and `web/tests/credit_interruptions.test.ts`.
2. Use a separate test endpoint running the candidate. Validate the effective environment privately, including the outbound Dodo test host, `DODO_PAYMENTS_MODE=test`, a matched test `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_SECRET` and the selected sandbox product such as `DODO_PRODUCT_PACK_60`. Verify those variable names against current code. Never print values or reuse production secrets. If unavailable, request private provisioning. Do not replace production webhooks or expose a general-purpose QA Worker. The provider needs to reach the signed webhook route. Keep test accounts and storage isolated and emails captured.
3. With a synthetic account, record starting balance, select a synthetic file, cancel once and verify no financial change. Complete a real provider **sandbox** checkout with a test payment method. Require a provider-originated signed `payment.succeeded` event at `/api/webhooks/dodo`. Verify one grant for the expected product and one payment ID. Confirm the browser returns to that same account, tab and file. Delay callback processing in a controlled test to ensure return alone grants nothing. Redeliver via the test provider and confirm no second grant. Check one conversion, one debit, free rebuild, failure recovery and account isolation. Prevent the journey from calling Gemini. Use prepared synthetic extraction as in Phase 3 where necessary and name that limitation.
4. Record anonymized before/after ledger and balance, event outcomes and deployment revision. Redact IDs and credentials. Clean up only run-owned records, files and temporary resources. Verify cleanup. If a provider transaction cannot run, record that explicitly. No live purchase as a substitute.

### C. Reader and publishing acceptance

Record source, output, browser or application, reader version, operation, expected answer, actual announcement, reviewer and unresolved limitation. Separate automated readback from a person's task result. Do not invent a human sign-off. Use a real reader where available, and provide a compact checklist for the outstanding human checks.

| Task | Specific checks |
| --- | --- |
| A5 calendar | All 222 weekday positions, symbol/date pairings, 16 key rows and 351 nonempty tagged cells passed automated tests. Use table navigation to identify a date from its week, weekday and exception and find its legend. The drawn triangle is called “Symbol A” in both places. Outlined department and revision text is missing and a logo is fragmented. Check whether omitted content changes use. |
| C6 packet | 15 source grids yielded 14 groups, one crossing pages 4–5. All 128 nonempty tagged cells and 1,371 source tokens survived. Follow an entry from each side of the break back to the same instruction in PDF, standalone HTML and saved editor text. Reflow repeats the heading visually. Minimum per-page word recall 98.79% reflects a two-word continuation counted on the earlier page. Keep the existing threshold. This is document comparison only. |
| A3, C5, A6 | Verify English/Spanish switching and form context. Confirm 17 independent answers per language in C5, patient/representative, initials and signature prompts. For A6 check short labels, all 14 availability choices and radio independence. A3's Spanish URL wraps with a repeated hyphen in the PDF. The clickable destination matches the source. Check copying and report it. |
| G5, G6 and development controls | Recheck the 14 permit checklist choices, wrapped links, motion and vote order. Check the fee table with a reader. I1 retains the grade interval across a line wrap. A3, I1 and I3 retain audit alerts. Do not suppress a true failure or relax detection to inflate counts. |
| I3, I5, I6 | Listen for scope of fractions, roots, powers, integrals, variable names and set operators. Follow the graph exercise without looking. The earlier Orca clipboard run read 32 I3 labels. Native MathML has different speech behavior. PDF form tooltips alone do not establish viewer usability. Keep the web-form alternative. |

For layout regressions look at `pdf-engine/app/{ruled_tables,sideways_grid,grouped_grids,compiler_typst}.py`, `pdf-engine/tests/test_grouped_grids.py`, [verify_grids.py](verify_grids.py), `web/tests/tagged_order.mjs` and [editor round trip](editor_roundtrip.cjs). Check captions, cell roles, scope, IDs, header references, merged spans, ordering and multiline edits. The old A5 and C6 failures remain documented for comparison. Avoid rewriting working grids to chase cosmetic issues.

## 5. Local evidence map

These paths are relative to the repository root. Most are ignored and available only on the original computer. Do not commit downloaded PDFs, account details, credentials, review artifacts, raw responses or the cache. A fresh clone lacks these. If missing, verify public sources against the manifest before reuse and request a private transfer of permitted saved evidence as needed. Do not substitute changed PDFs or spend money to rebuild the cache.

- `launch-inputs/{development,final}/ID.pdf` contains the originals. `docs/launch/acceptance.json` records hashes, page counts, sources and customer tasks. [run_final.py](run_final.py) checks manifest and source integrity. Do not regenerate the manifest to get past a failure.
- Base directory `pdf-engine/.pytest_cache/launch/`. Latest final results in `sprint-final/offline/{A5,A6,G5,G6,I5,I6,C5,C6}/`. Latest development results in `sprint-dev/offline/{A1,A4,C3,C4,G2,G3,I1,I2}/` and `sprint-dev/replay/{A2,A3,C1,C2,G1,G4,I3}/`. Folder names in braces list alternatives. Avoid stale `sprint1`, `sprint2`, `sprint3`, `final6` and `dev6` when judging the current candidate.
- Per case inspect `report.json`, `reviewed.json` and `outputs/v1/{accessible.pdf,accessible.html,canvas-snippet.html,web-form.html,bundle.zip}` where applicable. Each run's `publish.json` holds browser results. The successful test log is `sprint-candidate-tests.log`. The older `sprint-final-tests.log` has a superseded warning-text failure. The last wording correction restored explicit guidance to check powers and subscripts.
- `live/` and `followup/` contain restricted saved responses. `replay.py` and `recheck.py` in the cache are local replay helpers. Inspect before execution. They must stub both the model client and request function, fail closed on missing data, and verify hashes. Do not execute `qualify.py`, `followup.py`, `i4_sampling.py`, or other live collection scripts to reproduce the offline run.
- `phase6/reviewed-3.png` through `reviewed-5.png` are clinical previews. `phase6/i3-before.png` and `i3-after-1.png`, `i3-after-2.png` compare the worksheet. Regenerate previews from the exact candidate after changes. The fresh benchmark uses the same local handlers, editor size check and compilers via `pdf-engine/tests/run_full_document.py`. Its standalone CLI names outputs by index, while the launch scripts expect IDs.

## 6. Commands in PowerShell

Use a fresh shell at the repository root. Run the blocks in order as needed. The setup is for this computer. Keep live credentials unavailable to the child processes. The offline runners also explicitly clear the application setting. Do not rely solely on an empty shell variable if a different script can reload a dotenv key. Use a clean offline environment for tests.

```powershell
Set-Location 'E:\tutorial\new-saas-idea'
$base = (Resolve-Path 'pdf-engine/.pytest_cache/launch').Path
$py = (Resolve-Path 'pdf-engine/.venv/Scripts/python.exe').Path
$env:PYTHONUTF8 = '1'
$env:GEMINI_API_KEY = ''
$env:TESSDATA_PREFIX = (Resolve-Path "$base/tessdata").Path
$env:NODE_PATH = (Resolve-Path "$base/browser/node_modules").Path
$env:E2E_DEPS_DIR = $env:NODE_PATH
$env:CHROME_EXE = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dev = "$base/sprint-dev"
$final = "$base/sprint-final"
& $py docs/launch/verify_equations.py "$dev/replay/I3"
& $py docs/launch/verify_final.py $final
```

Expected now: 32 I3 descriptions and a deliberate nonzero exit from the final check for I5 and I6. Review the actual reasons. Any other failure needs investigation. Never use Python optimized mode because the benchmark relies on assertions. To regenerate all eight final cases without paid requests, use a new directory, then point all publication checks at that same directory.

```powershell
$final = "$base/final-$stamp"
& $py docs/launch/run_final.py $final
node docs/launch/verify_publishing.cjs $final "$final/publish.json" --editor --final
node docs/launch/verify_form_keyboard.cjs $final --final
& $py docs/launch/verify_final.py $final
```

For the development retest use a new destination. The following mirrors the eight offline development calls. Run from the root with the variables above. Check each process exit status before continuing. Do not overwrite earlier output.

```powershell
$devName = "development-$stamp"
$dev = "$base/$devName"
Push-Location pdf-engine
try {
@'
import asyncio, hashlib, json, sys
from pathlib import Path
sys.path.insert(0, "tests")
from run_full_document import benchmark, settings
settings.GEMINI_API_KEY = ""
settings.ENVIRONMENT = "development"
manifest = Path("../docs/launch/acceptance.json").read_bytes().replace(b"\r\n", b"\n")
assert hashlib.sha256(manifest).hexdigest() == "3d58c553de4c4e14f4147d28ae151ffa51d771948ce5804bf80795575bc25010"
for item in json.loads(manifest):
    if item["stage"] != "development":
        continue
    code = item["id"]
    path = Path("../launch-inputs/development") / (code + ".pdf")
    assert hashlib.sha256(path.read_bytes()).hexdigest() == item["sha256"]
    if code in "A1 A4 C3 C4 G2 G3 I1 I2".split():
        result = asyncio.run(benchmark(path, Path(sys.argv[1]) / "offline" / code))
        print(code, result["verified"], result["delivery"], flush=True)
        assert result["verified"] and result["failed_checks"] == 0
'@ | & $py - $dev
if ($LASTEXITCODE) { throw 'Development run failed' }
# Only after inspecting the cached replay helpers and ensuring no live network fallback.
& $py "$base/replay.py" "$devName/replay" A3 G1 I3 C1
if ($LASTEXITCODE) { throw 'Replay failed' }
& $py "$base/recheck.py" "$devName/replay" A2 G4 C2
if ($LASTEXITCODE) { throw 'Follow-up replay failed' }
} finally { Pop-Location }
node docs/launch/verify_publishing.cjs $dev "$dev/publish-$stamp.json" --editor
node docs/launch/verify_form_keyboard.cjs $dev
& $py docs/launch/verify_equations.py "$dev/replay/I3"
```

[verify_candidate.py](verify_candidate.py) still expects a historical I4 conversion in its CLI. The new 15-case development directory intentionally lacks that artifact. Use its individual functions for the applicable forms, tables, slide and Spanish checks. Do not misreport the old scan as a freshly rebuilt pass. Check every bundle CRC and exported bytes, report findings, source fidelity, ordering, ambiguous anchors and the browser results. [Phase 5](phase-5.md) describes the local publishing dependencies. The important browser modules are playwright-core, axe-core and TinyMCE.

### Automated and regression checks

```powershell
Push-Location pdf-engine
try {
    & $py -m pytest -q tests/test_source_layout.py tests/test_grouped_grids.py tests/test_delivery_audit.py
    & $py -m pytest -q tests
} finally { Pop-Location }
Push-Location web
try {
    pnpm.cmd typecheck
    pnpm.cmd test
    node tests/verify_browser_preflight.mjs --development --final
    node tests/verify_fix_flow.mjs
    node tests/verify_studio_editing.mjs
} finally { Pop-Location }
```

Run heavy workloads sequentially on this machine. After converter changes, rerun the guide probes with a fresh filename. Never change the baseline to make the comparator green.

```powershell
Push-Location pdf-engine
try {
    & $py tests/run_content_corpus.py ../wild-test-pdfs --workers 3 --baseline .pytest_cache/quality-audit/release.jsonl --output "$base/probes-$stamp.jsonl"
} finally { Pop-Location }
```

The comparator can exit nonzero for historical failures. Inspect each hash, status, counts, warnings and changed output against `$base/sprint-grid.jsonl` and `$base/probes6final.jsonl`. The latest comparison covered at most three pages per guide, with 97 builds, two exclusions (zoning map and over-limit handbook) and two undecodable transit schedule failures. The printed assessment has an older page-counter discrepancy. A previous normalization bug shrank a tax form from 204 to 184 controls. Guard all 204. See [earlier reconciliation](phase-6.md). Report all new failures, including any change in warnings that burdens customers.

## 7. Release procedure and stop conditions

1. Update the report and a separate scorecard on the candidate branch. Keep the prior evidence. Record the candidate SHA, environment, source hashes, paid attempts, reviewer evidence, blockers and limitations. Never commit secrets, test identity details, downloaded documents or model responses. Prove what changed against a neighboring control. Run `git diff --cached --check` and review explicit paths.
2. Push only the benchmark branch for isolated CI. [conversion-benchmark.yml](../../.github/workflows/conversion-benchmark.yml) is path-filtered. Documentation-only pushes can leave the prior code run as the latest. Verify the SHA on the run for the code under review. Use `gh run list --branch codex/pdf-conversion-benchmarks --limit 5 --json databaseId,headSha,conclusion,status` and `gh run view <id> --json jobs,headSha,conclusion`. A CI pass alone cannot decide launch.
3. Apply [the original acceptance table](README.md#decision-gates). All 23 conversion tasks usable after supported review plus I4 guidance. At least five per audience without substantive reconstruction. Every delivered PDF verified, every promised download working, no silent critical errors. Complete self-service, provider, billing, infrastructure and accessibility evidence. With I5 and I6 failing, only three instructor conversions can qualify today. If blocked, state exactly what remains and stop promotion. Do not start another exploratory corpus.
4. Only after the release decision and within the owner's deployment authority, compare the actual current main and proposed diff. Confirm compatibility of both versions during rollout, review pending migrations, and record previous deployed revisions and rollback steps. [Web workflow](../../.github/workflows/deploy-web.yml) applies remote D1 migrations before deployment. [Engine workflow](../../.github/workflows/deploy-pdf-engine.yml) builds and deploys the container. Both use path-filtered pushes to main and manual dispatch. Avoid merging unrelated working-directory content. Watch both matching workflow runs through completion. A code rollback does not undo database migrations.
5. Verify public pages, login protection, version, engine health, a scoped synthetic customer journey, output integrity, account isolation, credits and cleanup within existing authorizations. Prevent unintended paid extraction. If rollout is partial or a critical check fails, halt, preserve evidence and use the prepared recovery plan. Report deployed revisions and remaining risks truthfully. Keep publication separate from marketing announcements.

**What the owner needs next** — a short change summary, concrete gate results for each audience, actual spending and deployment state, links to evidence and the next finite decision. Do not ask the owner to restate the product, rerun routine tests, provide live credentials or authorize already completed work.
