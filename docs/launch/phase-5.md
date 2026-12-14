# Phase 5 · Accessibility and publishing · 14 December 2026

**The supported web workflows passed the development checks.** [Candidate b196382](https://github.com/sangukissu/pdfengine/commit/b196382) addressed reflow and links. [Candidate 805245e](https://github.com/sangukissu/pdfengine/commit/805245e) addressed equation loss after publishing. The public release is still on hold. This evidence covers the tested routes and viewers only. It cannot certify a document's accessibility.

## Tested population

Rebuilt the web outputs from the 15 conversion cases in the development set, using the reviewed extraction replay where available and the offline structure otherwise. The I4 source-quality check remains in [Phase 3](phase-3.md). No held-out documents, new paid requests, remote course edits or customer data. The original [PDF and form readback](phase-2-ocr.md) remains relevant because PDF generation was unchanged.

The [50 results](phase-5.csv) cover 15 standalone pages, 15 snippets inserted into an unstyled host, five interactive forms and 15 clipboard results saved and reopened with local TinyMCE 8.11.1. A blank baseline means there was no initial measurement for that editor round trip. The first three categories are distinct delivered files. The last category retests the same content after publishing.

## What the tests found

- Seven of 35 original web files overflowed a 320 CSS pixel viewport by 23–295 pixels. Long URLs, nonwrapping options and a table that relied on an absent host stylesheet were responsible. All 35 now fit. Visual inspection caught a first attempt that split short words across several lines in narrow columns. Tables now preserve normal word wrapping. Arrow keys moved seven wide table regions without moving the surrounding page. The saved editor copy of the wide library table passed the same test.
- A synthetic multipage link reached a missing anchor in a snippet. Valid page targets now travel with the snippet. Links to pages outside the export remain suppressed. The wrapper carries language and direction for pasting into a host in another language.
- The default editor removed all 32 MathML trees in the worksheet. For instance, it reduced a derivative fraction to consecutive letters. The clipboard now uses grouped linear fractions, roots, superscripts and subscripts with the original spoken names. An unsupported structure stops copying and directs the user to the Web page download. The standalone page and ZIP keep native MathML. Prefer the standalone page for interactive mathematical navigation in a compatible reader. Pasting raw ZIP markup into an editor that strips MathML can still damage it.
- A named math role alone passed the browser tree check but Orca went silent on the flattened clipboard version. Treating each linear formula as one named graphic fixed the sampled speech output. This format gives a spoken description, without term-by-term navigation.

## Buyer tasks and screen readers

Orca 46.1 ran with Chrome for Testing 160 on an isolated Linux desktop. Findings come from the screen reader's speech output log after loading the document and sending keyboard commands. No audio was recorded. These probes sample navigation and announcements, not a complete human review.

| Buyer | Observed task |
| --- | --- |
| Agency | Heading navigation reached the volunteer application. Tab announced the personal information section, full name and address. The bilingual notice retained language spans through the editor. |
| Town or district | The fee schedule announced the first table dimensions, description and fee column headings, then the copies, notary and returned-check prices in order. |
| Instructor | The lecture in a host page exposed 18 headings and six links. Orca announced course, classroom, time and email links. After the worksheet passed through the editor, all 32 equation descriptions appeared in Orca's speech log. This checks delivery of the supplied descriptions, not mathematical correctness. |
| Clinic | Tab announced required name and date of birth, then two distinct advance-directive questions with radio states. The separate keyboard run changed the answers independently. |

Chrome 158 on Windows ran axe-core 4.14.1, browser accessibility tree comparisons, internal target checks and keyboard navigation at 320 × 700. No failures were reported by these checks. Each set of 15 pages, snippets and editor results exposed 72 headings and 18 tables. Form testing in Chrome with JavaScript disabled reached **363 answers across 383 controls** on five forms and preserved earlier choices. This checks operability, not whether a user would understand every label.

## Viewer and publisher limits

- Orca read consent text in Chrome's PDF viewer. Tab traversed the viewer toolbar, but field names could not be confirmed. Evince reached the PDF controls, yet announced generic field types. The PDF has tooltips, including distinct option names. An independent ReportLab control also produced generic speech in Evince. Publish the Web form alongside the PDF. Downloads now give that guidance. Acrobat with NVDA or JAWS was not tested.
- Orca continuous reading in Chrome spoke individual symbols for some native MathML without announcing fraction or power relationships. Do not infer equivalent math support in every reader. Use the tested clipboard representation for a spoken alternative and verify unfamiliar notation against the original.
- The editor tests exercise HTML import and serialization locally. A live Canvas tenant, CMS-specific filtering, real mobile devices and external link availability were not tested. Check the saved destination, especially figures and math. No content was posted externally.

## Reproduction

From the repository root, set `NODE_PATH` to a local directory with playwright-core 1.66.0, axe-core 4.14.1 and tinymce 8.11.1. Use the engine Python environment, installed web dependencies and Chrome. Keep the input and output directories separate.

```powershell
$base = "pdf-engine/.pytest_cache/launch"
pdf-engine/.venv/Scripts/python.exe docs/launch/rebuild_web.py "$base/scan-groups" "$base/phase5"
node docs/launch/verify_publishing.cjs "$base/phase5" "$base/editor-final.json" --editor
node docs/launch/verify_form_keyboard.cjs "$base/phase5"
```

The local engine run passed 180 tests with English tessdata configured. All six existing showcase and stress fixtures passed. [CI](https://github.com/sangukissu/pdfengine/actions/runs/49229468643) passed type checking, 64 web tests, Chrome clipboard and checkout checks, 26 engine checks with one skip, and a six-job container run. The public development corpus and screen reader sessions are separate checks.
