# Launches both A11yPDF local services on Windows (zero Docker, zero external DB needed)
# 1) PDF Engine FastAPI (:8080) using local Typst 0.15.1 + veraPDF 1.30.4 + PyMuPDF + pikepdf
# 2) Next.js Web App (:3000) using local SQLite (auto-migrated from web/migrations) + .data/r2/

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'e:\tutorial\new-saas-idea\pdf-engine'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'e:\tutorial\new-saas-idea\web'; pnpm dev"
Write-Host "Started PDF Engine (http://127.0.0.1:8080) and Web App (http://localhost:3000)."
