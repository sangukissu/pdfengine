# PDFtoUA.com — System Architecture & How It Works

> **Canonical Technical Reference** (updated `2026-12-10`). Describes the live production architecture across `web/` and `pdf-engine/`.
> Before editing extraction, normalization, compilation, billing, or Cloudflare bindings, also read [`docs/COMPLIANCE_GUIDELINES.md`](./COMPLIANCE_GUIDELINES.md) and [`CHANGELOG.md`](../CHANGELOG.md).

---

## 1. High-Level Topology (Pure Cloudflare Stack — Zero Supabase)

PDFtoUA runs on two cooperating Cloudflare services communicating exclusively over a private Cloudflare **Service Binding** (the PDF engine is never exposed publicly on the internet):

```text
Browser (Mac / Linux / Windows / Chromebook)
   │
   ├── 100% Static Edge HTML (81 SEO & marketing URLs under web/src/app/(marketing)/**)
   │     └─ Zero auth lookups, zero DB reads, zero file upload code
   │
   └── Dynamic App Routes (/sign-in, /fix, /dashboard, /documents/[id], /credits, /api/**)
         │
         ▼
   [a11ypdf-web]  Cloudflare Worker (Next.js 16 + @opennextjs/cloudflare, web/worker.ts)
     ├── D1 SQLite (a11ypdf-db)        — Better Auth users/sessions, documents, atomic credit ledger,
     │                                    free_doc_trials, free_checks, engine_runs metering
     ├── Private R2 (a11ypdf-docs)     — source PDFs, page renders, cropped figures, DocumentAST JSON,
     │                                    verified outputs (AES-256 at rest, signed internal proxy URLs)
     ├── Native Rate Limiters          — UPLOAD_RATE_LIMITER (6/min), FORM_RATE_LIMITER (5/min)
     ├── Scheduled Crons (worker.ts)   — */15m stale job reaper (>10m -> auto-refund/trial release)
     │                                   0 * * * * cleanup (1h abandoned uploads, 6h unowned, 14d expired)
     ├── External Services             — Dodo Payments (MoR checkout/subscriptions/webhooks/portal),
     │                                   Resend (6-digit OTP & receipts), optional Google/GitHub OAuth,
     │                                   Open Analytics (c.ecompin.com/oa.js)
     └── Private Service Binding (PDF_ENGINE)
           │
           ▼
   [a11ypdf-engine]  Cloudflare Container (standard-1: 4 GiB RAM, scale-to-zero, pdf-engine/)
     ├── Python 3.12 FastAPI (app/main.py)
     ├── PyMuPDF (fitz) + pikepdf      — PDF audit, triage, page rendering, figure cropping, AcroForm injection
     ├── Google Paid Gemini API        — Multimodal Vision OCR & layout extraction (zero model training)
     ├── Typst 0.15.1                  — Deterministic --pdf-standard ua-1 compiler (embedded Unicode fonts)
     └── veraPDF 1.30.4 REST daemon    — Local ISO 14289-1 (PDF/UA-1) validation gate (all 87 machine rules)
```

---

## 2. End-to-End Document Remediation Pipeline

### Stage 1 — Zero-Cost On-Device Browser Pre-Check (`/fix`)
- **Files:** `web/src/components/check/fix-flow.tsx`, `web/src/lib/a11y/browser-check.ts`, `web/src/lib/a11y/pending-file.ts`
- Runs **100% locally in the visitor's browser** using `pdfjs-dist` (nothing leaves the device yet, `$0` server cost).
- Screens 9 accessibility prerequisites (selectable text/scanned pages, tag tree, document language, display title, headings, image alt text, table headers, bookmarks on 10+ page files, interactive form tooltips) plus upfront scope flags:
  - **Hard Red blocks (`$0`):** password-locked PDFs, Dynamic LiveCycle XFA forms, PDF portfolios (`/Collection`), oversized CAD/GIS maps, files `>50 MB` or `>150` pages.
  - **Pre-payment Yellow disclosures:** fillable/flat forms (reflowed layout), statutory court/tax/OMB forms (`statutory_locked_form`), cryptographic signatures (`signed_document`), Canva graphic posters, and dense math/LaTeX.
- Persists the selected file + check report across sign-in or Dodo checkout in browser **IndexedDB** (`CHECK_RESULT_VERSION = 4`) so users never re-select their PDF.

### Stage 2 — Authentication, Trial/Credit Gate & Signed R2 Upload
- **Files:** `web/src/lib/accounts/auth.ts`, `web/src/app/api/documents/init/route.ts`, `web/src/lib/a11y/r2-signed.ts`, `web/src/app/api/internal/r2/route.ts`
- **Auth:** Better Auth on D1 (6-digit Email OTP via Resend + optional Google/GitHub OAuth), with click-wrap acceptance of `/terms` & `/privacy` on `/sign-in`.
- **Upload Gate (`/api/documents/init`):** Requires an authenticated session and verifies the requested `purpose`:
  - `trial`: account has not used its 1 free doc (`free_doc_trials` empty) AND `1 <= pageCount <= 5` (full document).
  - `free_check`: account has not used its 1 free server PDF/UA-1 audit (`free_checks` empty).
  - `paid`: account's D1 `user_wallet.pageCredits >= pageCount` (strictly `1 page = 1 credit`, max `50` pages per single job; `51–150` page files upload once and split via `/api/documents/[id]/split` into `<=50`-page child jobs sharing `r2SourceKey`).
- Issues a short-lived HMAC-signed internal R2 PUT URL so bytes stream straight into private `a11ypdf-docs` (`docs/{docId}/source.pdf`).

### Stage 3 — Authoritative Server Audit, Triage & Atomic Spend
- **Files:** `web/src/app/api/documents/[id]/remediate/route.ts`, `web/src/lib/a11y/run-audit.ts`, `web/src/lib/a11y/free-trial.ts`, `web/src/lib/accounts/credits.ts`, `pdf-engine/app/auditor.py`, `pdf-engine/app/triage.py`
- Locks the document row atomically (`processing`) and calls `pdf-engine` `/audit`:
  1. **Authoritative PyMuPDF page recount:** Prevents client `pageCount` spoofing. If `purpose === "trial"` and real `audited.pageCount > 5`, immediately rejects (`422 FREE_TRIAL_PAGE_LIMIT`), releases the trial, and reverts status to `audited`.
  2. **Server Triage (`triage.py`):** Evaluates Green/Yellow/Red tiers with zero AI cost. Red-tier files stop immediately with zero spend.
  3. **Baseline ISO 14289-1 audit (`verapdf_client.py`):** Runs all 87 automated PDF/UA-1 rules on the uploaded original. If it already passes with `0` failed checks (`ALREADY_COMPLIANT`), stops immediately and returns credits / releases trial.
- Atomically debits `pageCredits` in D1 (`credit_ledger` with idempotency key) or claims `free_doc_trials (userId PRIMARY KEY)` (**no FK cascade** to `documents`, blocking delete-and-repeat trial exploits).

### Stage 4 — Preprocessing, Multimodal Extraction & Source Fusion
- **Files:** `pdf-engine/app/preprocess.py`, `text_quality.py`, `source_layer.py`, `column_layout.py`, `extractor.py`, `style_transfer.py`
- **Page classification:** Inspects embedded text quality (`high` / `low` / `none`), raster coverage (`has_embedded_scan_candidate` hybrid scan guard for WCAG 1.4.5), orientation (auto-deskews sideways/upside-down scans), and two-page textbook spreads (auto-splits left-to-right).
- **Extraction:** Sends page images + structured source-layer text hints to **Google Paid Gemini API** (`gemini-3.5-flash-lite` primary / `gemini-3.8-flash` fallback, zero AI model training) producing typed **DocumentAST v2** blocks (`HeadingBlock`, `ParagraphBlock`, `ListBlock`, `TableBlock`, `FigureBlock`, `FormulaBlock`, `FormFieldBlock`, `CodeBlock`, `QuoteBlock`).
- **Deterministic Source Enrichment (`source_layer.py`):**
  - Grounds visible form labels against real printed page text (`hide_label=True` whenever an accessible name was synthesized so zero model-invented words leak into visible text).
  - Restores native AcroForm `/Btn` checkboxes/radios and splits horizontally merged side-by-side form fields using verbatim widget geometry.
  - Multi-column zone detector (`column_layout.py`) re-extracts cropped column zones whenever reading-order inversion exceeds `8%`.
  - Measures original serif/sans style, paper size, and colored emphasis (`style_transfer.py`), darkening low-contrast colors to `>= 4.5:1`.

### Stage 5 — Semantic AST Normalization
- **Files:** `pdf-engine/app/normalizer.py`
- **Document & Headings:** Promotes page-1 opening heading to sole `H1` (zero duplicate title banners), clamps heading nesting (`level <= prev + 1`, zero `H2 -> H4` skips), inserts weak page breaks on multi-letter scanned packets (`#pagebreak(weak: true)`).
- **Tables & Lists:** Converts 0-data layout/form-caption tables into `FormFieldBlock`s, stitches multi-page tables, regularizes row/column spans, enforces `<TH>` `/Scope` + `>= 1` `<TD>`, splits multi-line legal/academic outlines (`(1)(A)(i)`) into recursive nested `ListBlock`s with true hanging indents (zero `\t`/space padding).
- **Figures, Artifacts & Language:** Suppresses decorative logos/seals/stamps (`figure_kind`), strips repeated running headers/footers/JSTOR/Bates stamps and ASCII borders, collapses multi-space padding outside code blocks, tags BCP-47 catalog `/Lang` + inline foreign scripts (Arabic/Hebrew RTL, CJK, Cyrillic, Greek, Devanagari, Thai), and flags suspicious OCR contact fields (`ocr_warnings`) for Review Studio.

### Stage 6 — Multi-Format Compilation, AcroForm Injection & Zero-Error Verification Gate
- **Files:** `compiler_typst.py`, `latex_to_typst.py`, `acroform_ua1.py`, `compiler_html.py`, `pac_checks.py`, `postprocess.py`, `verapdf_client.py`, `fidelity.py`
- Compiles 4 artifacts + 1 ZIP bundle from the exact same normalized `DocumentAST`:
  1. **`accessible.pdf`:** Typst `0.15.1` (`--pdf-standard ua-1`) with embedded Unicode fonts + `acroform_ua1.py` injecting real PDF/UA-1 `/Widget` annotations (`<Form>`, `/StructParent`, `/ParentTree`, `/TU` tooltips, `/AP` appearance streams, Print bit 3, `/Tabs /S`).
  2. **`accessible.html`:** Standalone, **100% script-free** WCAG 2.1 AA HTML5 page (`max-width: 72ch`, skip link, `>= 17.7:1` body contrast, `>= 7.2:1` form borders, W3C `H43` `id`/`headers` tables in keyboard-scrollable `.table-wrap`, native W3C `<math>` MathML via `latex2mathml`, bidirectional footnotes).
  3. **`canvas-snippet.html`:** Sanitizer-safe body HTML for Canvas LMS / WordPress / Drupal / CivicPlus paste.
  4. **`web-form.html`:** Standalone, script-free WCAG 2.1 AA HTML5 form with explicit `<label for>`, `<fieldset>`, `required`/`aria-required`, format hints (when form fields exist).
  5. **`bundle.zip`:** All generated outputs + cropped informative figure PNGs.
- **Hard Verification Gate (`postprocess.py`):**
  - Runs `pac_checks.py` structural audit & auto-healer (link `/Contents`, figure `/BBox`, `/Tabs /S`).
  - Runs local **`veraPDF 1.30.4` (`ISO 14289-1` / `ua1`)** across all 87 machine-checkable Matterhorn 1.1 rules. **Download is blocked unless `failedChecks === 0`.** If compilation fails before `firstVerifiedAt`, credits refund automatically and unverified free trials release automatically.
  - Runs `fidelity.py` word & number matching against the original PDF's digital text layer (transparently excluding image-only scanned pages so users inspect scans by eye in Studio).
- **Script-Free Download Header Protection (`web/src/lib/a11y/download-headers.ts`):** Attachment downloads of `.html` files serve `Content-Type: application/octet-stream` + `Cache-Control: private, no-store, no-transform` so Cloudflare Edge HTML Rewriter (`beacon.min.js` RUM) can never inject `<script>` tags into customer deliverables.

### Stage 7 — Side-by-Side Review Studio & Instant Deletion
- **Files:** `web/src/components/review-studio.tsx`, `web/src/components/studio/*`, `web/src/app/api/documents/[id]/ast/route.ts`, `compile/route.ts`, `route.ts`
- Opens verified documents side-by-side (original PDF page render left, live `PdfCanvasPreview` / `PaperPreview` right) with 5 focused review tabs: **Text**, **Images** (bulk alt-text & decorative toggles), **Details** (title, language, typography), **Form** (field labels, types, required flags), and **Read aloud** (linear screen-reader script).
- Every edit saves `ast.json` to R2 and triggers a **free, unlimited container rebuild** (`/api/documents/[id]/compile`), re-verifying all 87 automated PDF/UA-1 checks before updating outputs.
- **Privacy & Lifecycle Controls:** Clicking **"Delete my files now"** (`DELETE /api/documents/[id]`) immediately purges all R2 keys for that document (respecting shared `r2SourceKey` references across split sibling parts) and deletes the D1 `documents` row without touching `free_doc_trials` or `credit_ledger`. Otherwise, hourly cron (`maintenance.ts`) auto-purges files after **`14 days`** (`RETENTION_DAYS = 14`), abandoned uploads after `1 hour`, and unowned docs after `6 hours`.

---

## 3. Billing, D1 Schema & Webhook Architecture

### D1 Migrations (`web/migrations/`)
1. `0001_init.sql` — Better Auth tables (`user`, `session`, `account`, `verification`), `user_wallet`, `credit_ledger` (`UNIQUE dodoPaymentId`), `documents`.
2. `0002_v2_triage_and_assets.sql` — Triage tier/flags, split parent/range columns, `firstVerifiedAt`, fidelity JSON, `web-form.html` R2 key.
3. `0003_engine_runs.sql` — Internal per-run Gemini token & container cost metering (`/admin/costs`, gated by `OWNER_USER_IDS`).
4. `0004_free_checks.sql` — 1 free server PDF/UA-1 check per account.
5. `0005_free_doc_trials.sql` — `free_doc_trials (userId PK, documentId, pages, createdAt)` with zero FK cascade to `documents`.

### Dodo Payments MoR Integration (`web/src/lib/accounts/dodo*.ts`)
- **Products:** `DODO_PRODUCT_PACK_60`, `DODO_PRODUCT_PACK_300`, `DODO_PRODUCT_PACK_1500`, `DODO_PRODUCT_PACK_5000`, `DODO_PRODUCT_AGENCY_MONTHLY` (plus legacy webhook fallback for retired `DODO_PRODUCT_PAGE` and `DODO_PRODUCT_PACK_6000`).
- **Zero Double-Grant Rule (`dodo-webhook.ts`):** HMAC-SHA256 verified (`Standard Webhooks` headers). Credits are granted **strictly once on `payment.succeeded`** (idempotent via `UNIQUE dodoPaymentId` in `credit_ledger`). Subscription lifecycle events (`subscription.active`, `renewed`, `cancelled`, `expired`, `on_hold`, `failed`) **only** update `user_wallet.planTier` and `dodoSubscriptionId` — they never double-grant credits and never wipe rolled-over pages on cancellation.
- **Self-Serve Portal (`POST /api/billing/portal`):** Mints a live Dodo Customer Portal URL on `/credits` so Agency subscribers cancel, update cards, or pull receipts in one click.

---

## 4. Deployment & Verification Pipeline

- **Web (`a11ypdf-web`):** Pushing `web/**` to `origin/main` triggers `.github/workflows/deploy-web.yml` on `ubuntu-latest` → runs `pnpm typecheck`, `pnpm test` (`41/41`), remote D1 migrations (`wrangler d1 migrations apply a11ypdf-db --remote`), OpenNext build + deploy (`pnpm deploy`), and syncs production Worker secrets from GitHub Secrets. **Never run `pnpm deploy` locally from Windows** (prevents bundling untracked local scratch routes).
- **Engine (`a11ypdf-engine`):** Pushing `pdf-engine/**` triggers `.github/workflows/deploy-pdf-engine.yml` → builds Docker image, runs full pytest + 10-PDF zero-error `veraPDF` corpus inside Docker, and deploys to Cloudflare Containers.
- **Indexing:** After marketing/SEO deploys, run `node web/scripts/ping-indexnow.mjs` to notify Bing & ChatGPT Search of all `81` URLs in `https://pdftoua.com/sitemap.xml`.

---

## 5. Seven Critical Engineering Invariants (Never Regress)

1. **No module-scope Cloudflare bindings:** Always resolve `env` / `D1` / `R2` per-request via `getCloudflareContext({ async: true })` + React `cache()` in `web/src/lib/cf/bindings.ts` (prevents cross-request I/O crashes in Workers).
2. **Sole `H1` & valid TOC order:** Never emit duplicate `= {ast.title}` when Page 1 already carries a matching `H1`, and never place TOC `H2` before `H1` (`FIRST_HEADING_NOT_H1`).
3. **1:1 Typst / AcroForm widget alignment:** Never draw static Typst border strokes on interactive checkboxes/radios when `widget_specs` is active; always anchor markers via `#place(top + left, dx: -inset_x, dy: -inset_y)`.
4. **Zero literal `____` blanks:** Always emit `/Artifact` rules/boxes (`_TYPST_BLANK_BOX` / `.fill-blank`), never underscore runs that screen readers chant aloud.
5. **100% static marketing routes:** Never import `<input type="file">`, `browser-check`, or `/api/documents` inside `web/src/app/(marketing)/**` or `web/src/components/marketing/**` (enforced by `web/tests/p2_free_check.test.ts` and `web/tests/seo_quality.test.ts`). Every marketing CTA routes cleanly to `/fix`.
6. **Zero self-certified compliance certificate PDFs:** Report exact automated ISO 14289-1 check counts + digital word/number fidelity counts and direct users to verify the 47 human Matterhorn checks in Review Studio.
7. **Zero hallucinated visible form labels & zero tab/space list padding:** Synthesized accessible names must use `hide_label=True` (populating only PDF `/TU` and HTML `<label>`/`aria-label`), and nested lists must use structural Typst `#enum`/`#list` hanging indents (never `\t` or literal spaces).
