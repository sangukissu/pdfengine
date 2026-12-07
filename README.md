# A11yPDF — Zero-Error PDF/UA-1 & WCAG 2.1 AA Accessibility Fixer

Pure Cloudflare stack (**Workers + OpenNext + D1 + R2 + Containers + Better Auth + Dodo Payments**) — zero Supabase required.

## Repository Structure

- `pdf-engine/` — Dedicated **Cloudflare Container** Worker (`standard-1`: 4 GiB RAM, scale-to-zero) bundling Python 3.12 FastAPI, `PyMuPDF`, `pikepdf`, **Typst `0.15.1` (`--pdf-standard ua-1`)**, and **`veraPDF v1.30.4` (`ISO 14289-1`)** REST daemon.
- `web/` — Next.js 16 + `@opennextjs/cloudflare` + Better Auth 1.7.7 on Cloudflare D1 + Cloudflare R2 + Dodo Payments + Split-Screen Review Studio + 19 Launch SEO Pages.
- `.github/workflows/deploy-pdf-engine.yml` — Automated CI verification (runs 10-PDF `0`-error `veraPDF` suite inside Docker) & deploys `pdf-engine/` to Cloudflare Containers with **zero local Docker required**.

---

## 1. Run Locally on Windows (Zero Docker, Zero External DB Needed)

### Terminal 1 — Start local PDF Engine (`:8080`)
```powershell
cd e:\tutorial\new-saas-idea\pdf-engine
# Optional: set $env:GEMINI_API_KEY="AIza..." for full Vision OCR (works offline on digital PDFs too)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080
```

### Terminal 2 — Start Next.js Web App (`:3000`)
```powershell
cd e:\tutorial\new-saas-idea\web
pnpm dev
```
- Local D1 (`node:sqlite`) auto-applies `migrations/0001_init.sql` into `.data/a11ypdf.sqlite`.
- Local R2 bucket auto-stores files in `.data/r2/`.
- 6-digit Better Auth Email OTP sign-in codes print directly in the `pnpm dev` terminal!
- Buying any credit pack in dev mode (without Dodo keys) grants local test credits instantly so you can test the entire paid flow in 10 seconds.

---

## 2. Run Automated Tests

```powershell
# 10-PDF 0-error veraPDF ISO 14289-1 corpus stress test
cd e:\tutorial\new-saas-idea\pdf-engine
.\.venv\Scripts\python.exe -m pytest tests/test_zero_error_corpus.py -v

# Web D1 atomic credit ledger, Dodo webhook HMAC, R2 signing, AST tests & build
cd e:\tutorial\new-saas-idea\web
pnpm test
pnpm typecheck
pnpm build
```

---

## 3. Deploy to Cloudflare Production (Zero Local Docker Required)

1. **Create D1 database & R2 bucket (one-time):**
   ```powershell
   cd e:\tutorial\new-saas-idea\web
   npx wrangler d1 create a11ypdf-db
   # Paste the returned database_id into web/wrangler.jsonc
   pnpm db:migrate:remote
   npx wrangler r2 bucket create a11ypdf-docs
   ```
2. **Deploy `pdf-engine/` to Cloudflare Containers via GitHub Actions:**
   - Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` to GitHub repository secrets.
   - Push to `main` (or trigger `.github/workflows/deploy-pdf-engine.yml` manually).
   - Set secrets on `a11ypdf-engine` Worker in Cloudflare Dashboard: `ENGINE_SHARED_SECRET`, `GEMINI_API_KEY`, `GEMINI_PRIMARY_MODEL` (`gemini-3.5-flash-lite` or `gemini-2.5-flash`), `GEMINI_FALLBACK_MODEL` (`gemini-3.8-flash` or `gemini-2.5-pro`).
3. **Deploy `web/` to Cloudflare Workers:**
   - Add runtime secrets from `web/.env.example` to `a11ypdf-web` in Cloudflare Dashboard (use the SAME `ENGINE_SHARED_SECRET`, plus `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `DODO_PAYMENTS_MODE=live`, `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_SECRET`, `DODO_PRODUCT_PAGE`, and the 4 `DODO_PRODUCT_PACK_*` IDs).
   - Point Dodo Payments webhook URL to `https://your-domain.com/api/webhooks/dodo`.
   - Deploy:
     ```powershell
     cd e:\tutorial\new-saas-idea\web
     pnpm deploy
     ```
