# PDFtoUA (PDFtoUA.com) — Replace Broken Public PDFs with WCAG 2.1 AA Web Pages & PDF/UA-1

Self-serve document accessibility SaaS built on a **Pure Cloudflare Stack** (**Workers + OpenNext + D1 + R2 + Containers + Better Auth + Dodo Payments MoR**) — zero Supabase required.

Passes all **87 automated ISO 14289-1 (PDF/UA-1)** checks + built-in **Side-by-Side Review Studio** to verify reading order, tables, and alt text in ~2 minutes. Exports rebuilt **PDF/UA-1**, standalone script-free **WCAG 2.1 AA HTML**, **Canvas LMS snippets**, and **HTML5 web forms**.

---

## Canonical Documentation

- **[`docs/CONVERSION_QUALITY.md`](./docs/CONVERSION_QUALITY.md)** — Public PDF stress test, known limits and how to compare releases without paid API calls.
- **[`docs/PRODUCT_AND_POSITIONING.md`](./docs/PRODUCT_AND_POSITIONING.md)** — Who we are, positioning, 4 ranked self-serve buyer segments (and who we skip), pricing ladder, 90-day GTM/GEO playbook, and the full 81-URL SEO audit matrix.
- **[`docs/SYSTEM_ARCHITECTURE.md`](./docs/SYSTEM_ARCHITECTURE.md)** — End-to-end architecture, 7-stage remediation pipeline, D1 schema & migrations (`0001`–`0005`), Dodo Payments MoR webhook architecture, 14-day retention & instant deletion, and the 7 Critical Invariants.
- **[`docs/COMPLIANCE_GUIDELINES.md`](./docs/COMPLIANCE_GUIDELINES.md)** — ISO 14289-1 / Matterhorn 1.1 / WCAG 2.1 AA matrix, FTC honesty rules, FERPA/HIPAA boundaries, and pre-payment disclosures.
- **[`CHANGELOG.md`](./CHANGELOG.md)** — Authoritative engineering changelog and critical regression invariants.

---

## Repository Structure

- `pdf-engine/` — Private **Cloudflare Container** Worker (`a11ypdf-engine`, `standard-1`: 4 GiB RAM, scale-to-zero) bundling Python 3.12 FastAPI, `PyMuPDF`, `pikepdf`, **Paid Gemini Vision API**, **Typst `0.15.1` (`--pdf-standard ua-1`)**, and **`veraPDF v1.30.4` (`ISO 14289-1`)** REST daemon.
- `web/` — Cloudflare Worker (`a11ypdf-web`) running Next.js 16 + `@opennextjs/cloudflare` + Better Auth on Cloudflare D1 (`a11ypdf-db`) + private Cloudflare R2 (`a11ypdf-docs`) + Dodo Payments MoR (`1 free doc <=5p`, packs `$24/$89/$349/$899`, Agency `$49/mo`) + Side-by-Side Review Studio + `81` static edge-cached marketing, trust, legal, and SEO URLs (`sitemap.ts`).
- `.github/workflows/deploy-pdf-engine.yml` — Builds Docker image, runs full `pdf-engine` pytest + 10-PDF zero-error `veraPDF` suite inside Docker, and deploys `pdf-engine/` to Cloudflare Containers.
- `.github/workflows/deploy-web.yml` — Runs `pnpm typecheck`, `pnpm test`, remote D1 migrations (`0001`–`0005`), OpenNext build + Cloudflare Workers deploy, and syncs production Worker secrets from GitHub Secrets on `main` pushes touching `web/**`.

---

## 1. Run Locally on Windows (Zero Docker, Zero External DB Needed)

### Terminal 1 — Start local PDF Engine (`:8080`)
```powershell
cd e:\tutorial\new-saas-idea\pdf-engine
# Optional: set $env:GEMINI_API_KEY="AIza..." for full Vision OCR
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080
```

### Terminal 2 — Start Next.js Web App (`:3000`)
```powershell
cd e:\tutorial\new-saas-idea\web
pnpm dev
```
- Local D1 (`node:sqlite`) auto-applies migrations `0001`–`0005` into `.data/a11ypdf.sqlite`.
- Local R2 bucket auto-stores files in `.data/r2/`.
- 6-digit Better Auth Email OTP sign-in codes print directly in the `pnpm dev` terminal.
- Buying any pack or Agency plan in dev mode (without Dodo keys) grants local test credits immediately.

---

## 2. Run Automated Tests

```powershell
# PDF engine tests (triage, structure fidelity, zero-error ISO 14289-1 corpus)
cd e:\tutorial\new-saas-idea\pdf-engine
.\.venv\Scripts\python.exe -m pytest -v

# Web D1 atomic credit ledger, free-doc trial anti-abuse, Dodo webhooks, R2 signing, SEO & build checks
cd e:\tutorial\new-saas-idea\web
pnpm typecheck
pnpm test
pnpm build
```

---

## 3. Production Deployment (Cloudflare via GitHub Actions)

> **Important:** Always deploy `web/` by pushing to `origin/main` so `.github/workflows/deploy-web.yml` builds cleanly on `ubuntu-latest` without bundling any untracked local experimental files.

- **Web Worker (`a11ypdf-web`) GitHub Secrets synced on deploy:**
  - `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`
  - `ENGINE_SHARED_SECRET`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`
  - `DODO_PAYMENTS_MODE=live`, `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_SECRET`
  - `DODO_PRODUCT_PACK_60`, `DODO_PRODUCT_PACK_300`, `DODO_PRODUCT_PACK_1500`, `DODO_PRODUCT_PACK_5000`, `DODO_PRODUCT_AGENCY_MONTHLY` (plus optional legacy `DODO_PRODUCT_PAGE` & `DODO_PRODUCT_PACK_6000` for in-flight webhooks)
  - Optional OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
- **Engine Worker (`a11ypdf-engine`) Secrets:** `ENGINE_SHARED_SECRET`, `GEMINI_API_KEY`, `GEMINI_PRIMARY_MODEL`, `GEMINI_FALLBACK_MODEL`.
- **Dodo Webhook URL:** `https://pdftoua.com/api/webhooks/dodo` (events: `payment.succeeded`, `payment.refunded`, `refund.succeeded`, `subscription.active`, `subscription.renewed`, `subscription.cancelled`, `subscription.expired`, `subscription.on_hold`, `subscription.failed`).
- **Notify Bing & ChatGPT Search after SEO updates:**
  ```powershell
  node web/scripts/ping-indexnow.mjs
  ```
