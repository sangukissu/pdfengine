from __future__ import annotations

import asyncio
import json
import os
import subprocess
import time
from pathlib import Path
from typing import Any

import httpx

from app.config import settings
from app.schemas import VeraPdfFailedRule, VeraPdfSummary

CLAUSE_PLAIN_ENGLISH: dict[str, str] = {
    "5": "Missing PDF/UA-1 identification metadata in the document XMP stream.",
    "6.1": "Basic PDF file syntax or header does not conform to PDF/UA-1.",
    "6.2": "Document catalog is missing required accessibility entries.",
    "6.7": "Document metadata is incomplete (missing Title or DisplayDocTitle setting).",
    "7.1": "Document is not properly tagged or contains untagged content not marked as Artifact.",
    "7.2": "Document language (/Lang) or logical reading order / structure tree is invalid.",
    "7.3": "Graphics or figures are missing required alternative text (/Alt).",
    "7.4": "Heading levels are missing, empty, or skip hierarchy levels (e.g., H1 to H3).",
    "7.5": "Data table is missing proper header tags (<TH>), scope, or regular row/column structure.",
    "7.6": "List structure (<L>, <LI>, <Lbl>, <LBody>) is malformed.",
    "7.7": "Mathematical formula (<Formula>) is missing required screen-reader alternative text.",
    "7.9": "Notes or footnotes do not follow accessible structure rules.",
    "7.10": "Optional content / layers lack accessibility metadata.",
    "7.11": "Embedded files or attachments lack descriptions.",
    "7.15": "XObjects or form fragments are improperly tagged.",
    "7.18": "Links, form fields, or annotations are missing accessible descriptions or page tab order (/Tabs /S).",
    "7.20": "XFA / dynamic forms are not permitted in PDF/UA-1.",
    "7.21": "Embedded fonts are missing required Unicode mappings (ToUnicode CMap) or glyph embeddings.",
}


def clause_to_plain_english(clause: str, fallback: str) -> str:
    if clause in CLAUSE_PLAIN_ENGLISH:
        return CLAUSE_PLAIN_ENGLISH[clause]
    parts = clause.split(".")
    if len(parts) >= 2:
        prefix = f"{parts[0]}.{parts[1]}"
        if prefix in CLAUSE_PLAIN_ENGLISH:
            return CLAUSE_PLAIN_ENGLISH[prefix]
    if parts and parts[0] in CLAUSE_PLAIN_ENGLISH:
        return CLAUSE_PLAIN_ENGLISH[parts[0]]
    return fallback


def _parse_verapdf_payload(raw: dict[str, Any]) -> VeraPdfSummary:
    """
    Handles BOTH:
    1) verapdf CLI `--format json` output: { "report": { "jobs": [ { "validationResult": [...] } ] } }
    2) verapdf/rest `/api/validate/ua1` JSON output: { "compliant": bool, "details": { ... } } OR wrapped report.
    """
    val_result: dict[str, Any] | None = None

    if "report" in raw and isinstance(raw["report"], dict):
        jobs = raw["report"].get("jobs") or []
        if jobs and isinstance(jobs, list):
            vr = jobs[0].get("validationResult")
            if isinstance(vr, list) and vr:
                val_result = vr[0]
            elif isinstance(vr, dict):
                val_result = vr
    elif "validationResult" in raw:
        vr = raw["validationResult"]
        val_result = vr[0] if isinstance(vr, list) and vr else vr
    elif "compliant" in raw and "details" in raw:
        val_result = raw

    if not val_result:
        raise ValueError(f"Unrecognized veraPDF JSON payload keys: {list(raw.keys())}")

    is_compliant = bool(val_result.get("compliant", False))
    details = val_result.get("details") or {}
    passed_rules = int(details.get("passedRules", 0))
    failed_rules_count = int(details.get("failedRules", 0))
    passed_checks = int(details.get("passedChecks", 0))
    failed_checks = int(details.get("failedChecks", 0))

    raw_summaries = details.get("ruleSummaries") or []
    failed_rules: list[VeraPdfFailedRule] = []
    for item in raw_summaries:
        status = str(item.get("ruleStatus", "FAILED")).upper()
        f_checks = int(item.get("failedChecks", 0))
        if status == "PASSED" and f_checks == 0:
            continue
        clause = str(item.get("clause", "unknown"))
        desc = str(item.get("description", "PDF/UA-1 compliance rule failed."))
        failed_rules.append(
            VeraPdfFailedRule(
                specification=str(item.get("specification", "ISO 14289-1")),
                clause=clause,
                test_number=int(item.get("testNumber", 1)),
                description=desc,
                plain_english=clause_to_plain_english(clause, desc),
                failed_checks=max(f_checks, 1),
            )
        )

    # Defensive consistency check
    if failed_checks > 0 or len(failed_rules) > 0:
        is_compliant = False

    return VeraPdfSummary(
        engine="veraPDF",
        profile=str(val_result.get("profileName", "PDF/UA-1 (ISO 14289-1)")),
        is_compliant=is_compliant,
        passed_rules=passed_rules,
        failed_rules_count=failed_rules_count or len(failed_rules),
        passed_checks=passed_checks,
        failed_checks=failed_checks,
        failed_rules=failed_rules,
    )


async def _wait_for_rest_daemon(base_url: str, max_wait_s: float = 25.0) -> bool:
    deadline = time.monotonic() + max_wait_s
    async with httpx.AsyncClient(timeout=3.0) as client:
        while time.monotonic() < deadline:
            try:
                r = await client.get(f"{base_url.rstrip('/')}/api/info")
                if r.status_code == 200:
                    return True
            except Exception:
                pass
            await asyncio.sleep(0.5)
    return False


async def validate_pdf_ua1(pdf_path: Path) -> VeraPdfSummary:
    """
    Validates a PDF against ISO 14289-1 (PDF/UA-1) using either:
    1) Local persistent veraPDF REST daemon (production Cloudflare Container), OR
    2) Local veraPDF Greenfield CLI (`verapdf -f ua1 --format json`) on Windows/dev.
    """
    rest_url = settings.VERAPDF_REST_URL
    if rest_url:
        ready = await _wait_for_rest_daemon(rest_url, max_wait_s=25.0)
        if not ready:
            raise RuntimeError(
                f"veraPDF REST daemon at {rest_url} did not become ready within 25s."
            )
        async with httpx.AsyncClient(timeout=90.0) as client:
            with pdf_path.open("rb") as fh:
                files = {"file": (pdf_path.name, fh, "application/pdf")}
                resp = await client.post(
                    f"{rest_url.rstrip('/')}/api/validate/ua1",
                    files=files,
                    headers={"Accept": "application/json"},
                )
            if resp.status_code != 200:
                body_preview = (resp.text or "").strip()[:500]
                raise RuntimeError(
                    f"veraPDF REST daemon returned HTTP {resp.status_code}: {body_preview}"
                )
            return _parse_verapdf_payload(resp.json())

    cli_bin = settings.VERAPDF_CLI_BIN
    if not cli_bin:
        raise RuntimeError(
            "Neither VERAPDF_REST_URL nor local veraPDF CLI is available. "
            "Cannot certify PDF/UA-1 compliance without real veraPDF."
        )

    env = os.environ.copy()
    if settings.JAVA_HOME:
        env["JAVA_HOME"] = settings.JAVA_HOME
        java_bin = str(Path(settings.JAVA_HOME) / "bin")
        env["PATH"] = f"{java_bin}{os.pathsep}{env.get('PATH', '')}"

    cmd = [cli_bin, "-f", "ua1", "--format", "json", str(pdf_path)]

    def _run_cli() -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env=env,
            timeout=120,
        )

    proc = await asyncio.to_thread(_run_cli)
    # veraPDF CLI exits with code 0 (compliant) OR code 1 (non-compliant PDF, still valid JSON!)
    stdout = (proc.stdout or "").strip()
    if not stdout:
        raise RuntimeError(
            f"veraPDF CLI returned empty output (exit={proc.returncode}): {proc.stderr}"
        )

    # Strip any accidental JVM notice lines before the opening '{'
    first_brace = stdout.find("{")
    if first_brace < 0:
        raise RuntimeError(
            f"veraPDF CLI output is not JSON (exit={proc.returncode}): {stdout[:400]} | stderr={proc.stderr[:400]}"
        )
    payload = json.loads(stdout[first_brace:])
    return _parse_verapdf_payload(payload)
