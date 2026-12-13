"""Reusable offline smoke test. Run from pdf-engine, see docs/CONVERSION_QUALITY.md."""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import sys
import tempfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pymupdf as fitz

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.config import settings
from app.delivery_audit import audit_delivery
from app.extractor import extract_pdf_to_ast
from app.normalizer import numeric_recall_from_text, word_recall_from_text
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import FigureBlock, FormFieldBlock
from app.triage import triage_pdf


async def sample(path: Path, work: Path, limit: int, result: dict) -> None:
    settings.GEMINI_API_KEY = ""
    settings.ENVIRONMENT = "development"
    triage = triage_pdf(path)
    result.update(tier=triage.tier, mode=triage.mode)
    if not triage.can_remediate:
        result["status"] = "blocked"
        return
    with fitz.open(path) as doc:
        count = min(limit, len(doc))
        source = "\n".join(doc[i].get_text() for i in range(count))
    result["sampled"] = count
    ast, _, _ = await extract_pdf_to_ast(path, work, path.name, page_range_start=1, page_range_end=count)
    figures = {b.id: Path(b.local_path) for b in ast.blocks if isinstance(b, FigureBlock) and b.local_path}
    result.update(
        review=ast.flagged_pages,
        untrusted=[m.page for m in ast.pages_meta if not m.is_blank and m.text_layer_trust != "high"],
        review_notes=[m.page for m in ast.pages_meta if m.review_warnings],
    )
    html, canvas = compile_wcag_html(ast, figure_local_paths=figures)
    form = ""
    if any(isinstance(b, FormFieldBlock) for b in ast.blocks):
        form = compile_accessible_web_form(ast, figure_local_paths=figures)
    pdf, vp, _, _ = await build_and_verify_zero_error_pdf(ast, work, figure_local_paths=figures)
    result["delivery"] = audit_delivery(path, pdf, html, canvas, form, ast, end=count).model_dump()
    pac = audit_and_heal_pac_wcag_pdf(pdf, heal=False)
    with fitz.open(pdf) as doc:
        output = "\n".join(page.get_text() for page in doc)
        result["overflow"] = [
            page.number + 1 for page in doc
            if any(w[0] < -1 or w[2] > page.rect.width + 1 for w in page.get_text("words", clip=fitz.INFINITE_RECT()))
        ]
    # This independent read-back includes running headers, list labels and page
    # numbers. Deltas warrant inspection, not a claim of semantic equivalence.
    result.update(
        words=word_recall_from_text(source, output)[0],
        numbers=numeric_recall_from_text(source, output)[0],
        widgets=pac.widgets_count,
        figures=pac.stats.get("figures", 0),
        failed_checks=vp.failed_checks,
        pac_issues=[issue.code for issue in pac.issues],
    )
    structural = vp.is_compliant and vp.failed_checks == 0 and pac.is_clean
    static = "<script" not in (html + canvas + form).lower() and "data:image/" not in canvas
    result["status"] = "built" if structural and static else "failed"


def probe(job: tuple[Path, int]) -> dict:
    path, limit = job
    result = {"file": path.name, "status": "error"}
    try:
        with path.open("rb") as stream:
            result["sha256"] = hashlib.file_digest(stream, "sha256").hexdigest()
        with tempfile.TemporaryDirectory() as tmp:
            asyncio.run(sample(path, Path(tmp), limit, result))
    except Exception as exc:
        result["error"] = type(exc).__name__
        print(f"{path.name}: {exc!s}"[:300], file=sys.stderr)
    return result


def regressions(previous: dict, current: dict) -> list[str]:
    if previous["status"] != current["status"]:
        return [] if current["status"] == "built" and previous["status"] in ("error", "failed") else ["status"]
    if current["status"] != "built":
        return []
    if previous["sampled"] != current["sampled"]:
        return ["different sample"]
    losses = [k for k in ("words", "numbers", "widgets", "figures") if current[k] < previous[k]]
    if set(current["overflow"]) - set(previous.get("overflow", [])):
        losses.append("overflow")
    if "delivery" in previous:
        def findings(row):
            return {(f["code"], p, fmt) for f in row["delivery"]["findings"]
                    for p in f["pages"] for fmt in (f["outputs"] or ["source"])}
        if findings(current) - findings(previous):
            losses.append("new review findings")
        if current["delivery"]["pages_compared"] < previous["delivery"]["pages_compared"]:
            losses.append("fewer pages compared")
    return losses


def main() -> int:
    parser = argparse.ArgumentParser(description="Triage PDFs and check rebuilt samples without external calls.")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--pages", type=int, default=3)
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--baseline", type=Path)
    args = parser.parse_args()
    paths = sorted(p for p in args.folder.rglob("*") if p.is_file() and p.suffix.lower() == ".pdf")
    if not paths or not 1 <= args.pages <= settings.MAX_PAGES_V1 or args.workers < 1:
        parser.error("Provide PDFs, a valid page count per job and at least one worker.")
    before = {}
    if args.baseline:
        before = {r["sha256"]: r for r in map(json.loads, args.baseline.read_text(encoding="utf8").splitlines())}
    counts = Counter()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("x", encoding="utf8") as out, ProcessPoolExecutor(args.workers) as pool:
        for result in pool.map(probe, ((p, args.pages) for p in paths)):
            old = before.pop(result.get("sha256"), None)
            if old and (losses := regressions(old, result)):
                result["inspect"] = losses
                counts["inspect"] += 1
            counts[result["status"]] += 1
            print(json.dumps(result), file=out, flush=True)
    print(dict(counts), "Missing baseline inputs", len(before))
    return int(bool(before or counts["failed"] or counts["error"] or counts["inspect"]))


if __name__ == "__main__":
    raise SystemExit(main())
