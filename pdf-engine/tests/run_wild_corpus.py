from __future__ import annotations

import argparse
import asyncio
import ctypes
import gc
import io
import json
import os
import sys
import tempfile
import time
import traceback
import zipfile
from pathlib import Path
from typing import Any

import pymupdf as fitz

# Ensure pdf-engine/ is on sys.path
TESTS_DIR = Path(__file__).resolve().parent
ENGINE_DIR = TESTS_DIR.parent
REPO_DIR = ENGINE_DIR.parent
WILD_DIR = REPO_DIR / "wild-test-pdfs"
MANIFEST_PATH = TESTS_DIR / "wild_corpus_manifest.json"
RESULTS_JSON_PATH = WILD_DIR / "wild_audit_results.json"
REMEDIATE_JSON_PATH = WILD_DIR / "wild_remediate_results.json"

if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from app.auditor import audit_pdf_file
from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.config import settings
from app.extractor import extract_pdf_to_ast
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.postprocess import build_and_verify_zero_error_pdf, build_bundle_zip
from app.schemas import FigureBlock, FormFieldBlock


def _get_rss_mb() -> tuple[float, float]:
    """Returns (current_rss_mb, peak_rss_mb) for this Python process."""
    if os.name == "nt":
        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", ctypes.c_ulong),
                ("PageFaultCount", ctypes.c_ulong),
                ("PeakWorkingSetSize", ctypes.c_size_t),
                ("WorkingSetSize", ctypes.c_size_t),
                ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPagedPoolUsage", ctypes.c_size_t),
                ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                ("PagefileUsage", ctypes.c_size_t),
                ("PeakPagefileUsage", ctypes.c_size_t),
            ]

        counters = PROCESS_MEMORY_COUNTERS()
        counters.cb = ctypes.sizeof(counters)
        k32 = ctypes.windll.kernel32
        psapi = ctypes.windll.psapi
        k32.GetCurrentProcess.restype = ctypes.c_void_p
        psapi.GetProcessMemoryInfo.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(PROCESS_MEMORY_COUNTERS),
            ctypes.c_ulong,
        ]
        psapi.GetProcessMemoryInfo.restype = ctypes.c_int
        hproc = k32.GetCurrentProcess()
        if psapi.GetProcessMemoryInfo(hproc, ctypes.byref(counters), counters.cb):
            return (
                counters.WorkingSetSize / (1024 * 1024),
                counters.PeakWorkingSetSize / (1024 * 1024),
            )
        return 0.0, 0.0
    else:
        import resource
        ru = resource.getrusage(resource.RUSAGE_SELF)
        peak_mb = ru.ru_maxrss / 1024.0
        return peak_mb, peak_mb


def _count_ast_links(ast) -> int:
    count = 0
    for blk in ast.blocks:
        for run in getattr(blk, "runs", None) or []:
            if getattr(run, "href", None):
                count += 1
        for item in getattr(blk, "items", None) or []:
            runs = getattr(item, "runs", item) if not isinstance(item, list) else item
            for run in runs:
                if getattr(run, "href", None):
                    count += 1
    return count


def _check_pdf_links_and_overflow(pdf_path: Path) -> tuple[int, int, float]:
    """Returns (link_count, overflow_pages, max_overflow_pt)."""
    doc = fitz.open(str(pdf_path), filetype="pdf")
    link_count = 0
    overflow_pages = 0
    max_overflow_pt = 0.0
    try:
        for page in doc:
            pw = float(page.rect.width)
            try:
                link_count += len([
                    lk for lk in (page.get_links() or [])
                    if lk.get("uri") or lk.get("page") is not None or lk.get("nameddest")
                ])
            except Exception:
                pass
            page_over = 0.0
            try:
                pdict = page.get_text("dict") or {}
                for blk in pdict.get("blocks", []):
                    if blk.get("type") != 0:
                        continue
                    for line in blk.get("lines", []):
                        for span in line.get("spans", []):
                            if not (span.get("text") or "").strip():
                                continue
                            bbox = span.get("bbox")
                            if bbox and len(bbox) == 4:
                                over = float(bbox[2]) - (pw - 10.0)
                                if over > page_over:
                                    page_over = over
            except Exception:
                pass
            if page_over > 0.0:
                overflow_pages += 1
                if page_over > max_overflow_pt:
                    max_overflow_pt = page_over
    finally:
        doc.close()
    return link_count, overflow_pages, round(max_overflow_pt, 1)


async def run_corpus(*, remediate: bool = False, only_ids: set[str] | None = None) -> int:
    if not MANIFEST_PATH.exists():
        print(f"ERROR: Manifest not found at {MANIFEST_PATH}", file=sys.stderr)
        return 2

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    if only_ids:
        manifest = [m for m in manifest if m["id"] in only_ids]

    mode_label = "LIVE AUDIT + FULL REMEDIATION (Typst + veraPDF)" if remediate else "LIVE AUDIT"
    print(f"=== A11yPDF Real-World Wild PDF Corpus {mode_label} ({len(manifest)} PDFs) ===", flush=True)
    print(
        f"Typst: {settings.TYPST_BIN} | veraPDF CLI: {settings.VERAPDF_CLI_BIN} | "
        f"JAVA_HOME: {settings.JAVA_HOME} | GEMINI_API_KEY: {bool(settings.GEMINI_API_KEY)}",
        flush=True,
    )
    print(flush=True)

    results: list[dict[str, Any]] = []
    remediate_results: list[dict[str, Any]] = []
    crashes = 0
    remediate_failures = 0
    mismatches = 0

    for idx, entry in enumerate(manifest, start=1):
        pdf_path = WILD_DIR / entry["local_filename"]
        rec: dict[str, Any] = {
            "idx": idx,
            "id": entry["id"],
            "category": entry["category"],
            "local_filename": entry["local_filename"],
            "source_url": entry["source_url"],
            "expected_tier": entry["expected_tier"],
            "page_count_manifest": entry["page_count"],
            "size_kb": round(entry["size_bytes"] / 1024.0, 1),
        }

        if not pdf_path.exists():
            rec["status"] = "MISSING"
            rec["error"] = f"File not found: {pdf_path}"
            results.append(rec)
            crashes += 1
            print(f"[{idx:02d}/{len(manifest)}] {entry['id']}: MISSING FILE", flush=True)
            continue

        gc.collect()
        rss_before, _ = _get_rss_mb()
        t0 = time.perf_counter()
        report = None
        try:
            report = await audit_pdf_file(pdf_path)
            elapsed = time.perf_counter() - t0
            rss_after, rss_peak = _get_rss_mb()

            triage = report.triage
            vp = report.verapdf
            ally_passed = sum(1 for c in report.canvas_ally_checks if c.passed)
            ally_total = len(report.canvas_ally_checks)
            ally_failed_keys = [c.key for c in report.canvas_ally_checks if not c.passed]

            actual_tier = triage.tier if triage else "none"
            tier_match = actual_tier == entry["expected_tier"]
            if not tier_match:
                mismatches += 1

            rec.update(
                {
                    "status": "OK",
                    "elapsed_s": round(elapsed, 2),
                    "rss_before_mb": round(rss_before, 1),
                    "rss_after_mb": round(rss_after, 1),
                    "rss_peak_mb": round(rss_peak, 1),
                    "page_count": report.page_count,
                    "tier": actual_tier,
                    "tier_match": tier_match,
                    "mode": triage.mode if triage else "none",
                    "can_remediate": triage.can_remediate if triage else False,
                    "categories": triage.detected_categories if triage else [],
                    "score_0_100": report.score_0_100,
                    "verapdf_compliant": vp.is_compliant,
                    "verapdf_failed_checks": vp.failed_checks,
                    "verapdf_failed_rules": vp.failed_rules_count,
                    "verapdf_skipped": report.verapdf_skipped_reason,
                    "ally_passed": ally_passed,
                    "ally_total": ally_total,
                    "ally_failed": ally_failed_keys,
                    "scripts": triage.detected_scripts if triage else [],
                    "unsupported_scripts": triage.has_unsupported_scripts if triage else False,
                    "max_table_cols": triage.max_table_cols_estimate if triage else 0,
                    "scanned_pages": report.scanned_pages,
                    "is_scanned": report.is_scanned,
                    "is_tagged": report.is_tagged,
                    "has_xfa": report.has_xfa,
                    "has_signatures": report.has_signatures,
                    "is_owner_restricted": report.is_owner_restricted,
                    "is_form_pdf": report.is_form_pdf,
                    "is_flat_form": triage.is_flat_form if triage else False,
                    "form_fields": triage.form_field_count_estimate if triage else 0,
                    "mojibake_pages": triage.mojibake_page_numbers if triage else [],
                    "dirty_ocr_pages": triage.dirty_ocr_page_numbers if triage else [],
                    "vector_text_pages": triage.vector_text_page_numbers if triage else [],
                    "rotated_pages": triage.rotated_page_numbers if triage else [],
                    "two_up_pages": triage.two_up_page_numbers if triage else [],
                    "map_pages": triage.map_page_numbers if triage else [],
                    "blank_pages": triage.blank_page_numbers if triage else [],
                    "recommended_preview_page": triage.recommended_preview_page if triage else 1,
                    "warning_codes": [w.code for w in report.warnings],
                    "triage_warnings": triage.warnings if triage else [],
                    "verapdf_top_clauses": [
                        f"{r.clause}({r.failed_checks})" for r in vp.failed_rules[:5]
                    ],
                }
            )
            vp_str = (
                f"SKIP({report.verapdf_skipped_reason})"
                if report.verapdf_skipped_reason
                else f"fail={vp.failed_checks}({vp.failed_rules_count}r)"
            )
            flag = "" if tier_match else f" [TIER_DIFF exp={entry['expected_tier']}]"
            print(
                f"[{idx:02d}/{len(manifest)}] {entry['id']:30s} | {report.page_count:3d}p | "
                f"{elapsed:5.2f}s | RSS={rss_after:5.1f}MB | {actual_tier:6s}/{rec['mode']:24s} | "
                f"vPDF={vp_str:24s} | Ally={ally_passed}/{ally_total} | cols={rec['max_table_cols']:2d} | "
                f"scripts={','.join(rec['scripts'])}{flag}",
                flush=True,
            )
        except Exception as exc:
            elapsed = time.perf_counter() - t0
            rss_after, rss_peak = _get_rss_mb()
            crashes += 1
            tb = traceback.format_exc()
            rec.update(
                {
                    "status": "CRASH",
                    "elapsed_s": round(elapsed, 2),
                    "rss_after_mb": round(rss_after, 1),
                    "rss_peak_mb": round(rss_peak, 1),
                    "error": f"{type(exc).__name__}: {exc}",
                    "traceback": tb,
                }
            )
            print(
                f"[{idx:02d}/{len(manifest)}] {entry['id']:30s} | CRASH ({elapsed:.2f}s): {type(exc).__name__}: {exc}",
                flush=True,
            )
        results.append(rec)

        # Optional Phase 2: Full End-to-End Remediation + Live Typst 0.15.1 + veraPDF v1.30.4 Verification
        if remediate and report is not None and report.triage is not None:
            rrec: dict[str, Any] = {
                "idx": idx,
                "id": entry["id"],
                "category": entry["category"],
                "tier": report.triage.tier,
                "mode": report.triage.mode,
                "page_count": report.page_count,
                "before_failed": report.verapdf.failed_checks,
            }
            if not report.triage.can_remediate:
                rrec["status"] = "SKIPPED_RED"
                remediate_results.append(rrec)
                print(
                    f"    -> [REMEDIATE] SKIPPED (Red-blocked: {report.triage.mode})",
                    flush=True,
                )
                continue

            page_start = 1
            page_end = min(report.page_count, 50)
            t_rem = time.perf_counter()
            try:
                with tempfile.TemporaryDirectory(prefix=f"wild_{entry['id']}_") as td:
                    work_dir = Path(td)
                    ast, min_word_recall, figs_cropped = await extract_pdf_to_ast(
                        pdf_path,
                        work_dir,
                        filename=entry["local_filename"],
                        page_range_start=page_start,
                        page_range_end=page_end,
                    )
                    fig_paths: dict[str, Path] = {}
                    for blk in ast.blocks:
                        if isinstance(blk, FigureBlock) and blk.local_path:
                            lp = Path(blk.local_path)
                            if lp.exists():
                                fig_paths[blk.id] = lp

                    out_pdf, vp_after, repair_used, out_sha = await build_and_verify_zero_error_pdf(
                        ast, work_dir, figure_local_paths=fig_paths
                    )
                    html_str, canvas_html_str = compile_wcag_html(ast, figure_local_paths=fig_paths)
                    canvas_has_base64 = "data:image/" in canvas_html_str

                    has_form = ast.document_mode == "web_form" or any(
                        isinstance(b, FormFieldBlock) for b in ast.blocks
                    )
                    webform_str = compile_accessible_web_form(ast) if has_form else None
                    webform_has_script = bool(webform_str and "<script" in webform_str.lower())

                    zip_bytes = build_bundle_zip(
                        pdf_bytes=out_pdf.read_bytes(),
                        html_bytes=html_str.encode("utf-8"),
                        canvas_html_bytes=canvas_html_str.encode("utf-8"),
                        webform_html_bytes=webform_str.encode("utf-8") if webform_str else None,
                        figure_local_paths=fig_paths,
                    )
                    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
                        zip_names = zf.namelist()

                    ast_links = _count_ast_links(ast)
                    pdf_links, overflow_pages, max_over_pt = _check_pdf_links_and_overflow(out_pdf)
                    pac_report = audit_and_heal_pac_wcag_pdf(out_pdf, heal=False)
                    num_recalls = [
                        m.numeric_recall for m in ast.pages_meta if m.numeric_recall is not None
                    ]
                    min_num_recall = min(num_recalls) if num_recalls else None

                    rem_elapsed = time.perf_counter() - t_rem
                    _, peak_rss = _get_rss_mb()

                    zero_err = bool(vp_after.is_compliant and vp_after.failed_checks == 0)
                    pac_ok = pac_report.is_clean
                    checks_ok = zero_err and pac_ok and (not canvas_has_base64) and (not webform_has_script)
                    if not checks_ok:
                        remediate_failures += 1

                    rrec.update(
                        {
                            "status": "PASS" if checks_ok else "FAIL",
                            "pages_remediated": f"{page_start}-{page_end}",
                            "elapsed_s": round(rem_elapsed, 2),
                            "peak_rss_mb": round(peak_rss, 1),
                            "blocks": len(ast.blocks),
                            "figures": figs_cropped,
                            "after_compliant": vp_after.is_compliant,
                            "after_failed": vp_after.failed_checks,
                            "after_clauses": [
                                f"{r.clause}({r.failed_checks})" for r in vp_after.failed_rules[:5]
                            ],
                            "pac_clean": pac_ok,
                            "pac_issues": [f"{i.code}({i.severity}): {i.message}" for i in pac_report.issues[:5]],
                            "pac_stats": pac_report.stats,
                            "widgets": pac_report.widgets_count,
                            "repair_used": repair_used,
                            "ast_links": ast_links,
                            "pdf_links": pdf_links,
                            "overflow_pages": overflow_pages,
                            "max_overflow_pt": max_over_pt,
                            "min_word_recall": round(min_word_recall, 3) if min_word_recall is not None else None,
                            "min_num_recall": round(min_num_recall, 3) if min_num_recall is not None else None,
                            "canvas_base64": canvas_has_base64,
                            "webform_built": webform_str is not None,
                            "webform_script": webform_has_script,
                            "zip_files": len(zip_names),
                            "zip_kb": round(len(zip_bytes) / 1024.0, 1),
                        }
                    )
                    print(
                        f"    -> [REMEDIATE] {rrec['status']:4s} ({page_start}-{page_end}p, {rem_elapsed:5.2f}s) | "
                        f"vPDF {rrec['before_failed']}->{vp_after.failed_checks} | PAC={'OK' if pac_ok else f'ERR({len(pac_report.issues)})'} | "
                        f"wgt={rrec['widgets']} | repair={repair_used} | "
                        f"links={ast_links}->{pdf_links} | over={overflow_pages}p({max_over_pt}pt) | "
                        f"wRec={rrec['min_word_recall']} nRec={rrec['min_num_recall']} | "
                        f"canvasB64={canvas_has_base64} webForm={rrec['webform_built']} zip={rrec['zip_kb']}KB",
                        flush=True,
                    )
                    if not pac_ok:
                        for iss in pac_report.issues[:5]:
                            print(f"       [PAC] {iss.code} ({iss.severity}): {iss.message}", flush=True)
            except Exception as exc:
                rem_elapsed = time.perf_counter() - t_rem
                _, peak_rss = _get_rss_mb()
                remediate_failures += 1
                rrec.update(
                    {
                        "status": "CRASH",
                        "pages_remediated": f"{page_start}-{page_end}",
                        "elapsed_s": round(rem_elapsed, 2),
                        "peak_rss_mb": round(peak_rss, 1),
                        "error": f"{type(exc).__name__}: {exc}",
                        "traceback": traceback.format_exc(),
                    }
                )
                print(
                    f"    -> [REMEDIATE] CRASH ({rem_elapsed:.2f}s): {type(exc).__name__}: {exc}",
                    flush=True,
                )
            remediate_results.append(rrec)

    RESULTS_JSON_PATH.write_text(json.dumps(results, indent=2), encoding="utf-8")
    if remediate:
        REMEDIATE_JSON_PATH.write_text(json.dumps(remediate_results, indent=2), encoding="utf-8")

    # Print clean Markdown Audit Results Table
    print("\n### Real-World Wild PDF Live Audit Results Table\n")
    print(
        "| # | ID | Category | Pages | Size | Time | Peak RSS | Tier / Mode | veraPDF Failed | Ally | Score | Cols | Scripts | Key Flags |"
    )
    print(
        "|---:|---|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---|---|"
    )
    for r in results:
        if r["status"] != "OK":
            print(
                f"| {r['idx']} | `{r['id']}` | {r['category']} | {r['page_count_manifest']} | {r['size_kb']} KB | "
                f"{r.get('elapsed_s', 0):.2f}s | {r.get('rss_peak_mb', 0):.1f} MB | **CRASH** | — | — | — | — | — | `{r.get('error', '')}` |"
            )
            continue

        vp_cell = (
            f"SKIP (`{r['verapdf_skipped']}`)"
            if r["verapdf_skipped"]
            else f"{r['verapdf_failed_checks']} ({r['verapdf_failed_rules']}r)"
        )
        flags: list[str] = []
        if not r["tier_match"]:
            flags.append(f"exp={r['expected_tier']}")
        if r["scanned_pages"]:
            flags.append(f"scan={r['scanned_pages']}p")
        if r["dirty_ocr_pages"]:
            flags.append(f"dirtyOCR={len(r['dirty_ocr_pages'])}p")
        if r["mojibake_pages"]:
            flags.append(f"moji={len(r['mojibake_pages'])}p")
        if r["vector_text_pages"]:
            flags.append(f"vec={len(r['vector_text_pages'])}p")
        if r["rotated_pages"]:
            flags.append(f"rot={len(r['rotated_pages'])}p")
        if r["two_up_pages"]:
            flags.append(f"2up={len(r['two_up_pages'])}p")
        if r["map_pages"]:
            flags.append(f"map={len(r['map_pages'])}p")
        if r["has_xfa"]:
            flags.append("XFA")
        if r["has_signatures"]:
            flags.append("SIG")
        if r["is_owner_restricted"]:
            flags.append("OWNER_LOCK")
        if r["form_fields"]:
            flags.append(f"form={r['form_fields']}")
        if r["is_tagged"]:
            flags.append("tagged")
        scripts_str = ",".join(r["scripts"]) or "—"
        print(
            f"| {r['idx']} | `{r['id']}` | {r['category']} | {r['page_count']} | {r['size_kb']} KB | "
            f"{r['elapsed_s']:.2f}s | {r['rss_peak_mb']:.1f} MB | **{r['tier']}** / `{r['mode']}` | "
            f"{vp_cell} | {r['ally_passed']}/{r['ally_total']} | {r['score_0_100']} | {r['max_table_cols']} | "
            f"{scripts_str} | {', '.join(flags) or '—'} |"
        )

    if remediate and remediate_results:
        print("\n### Real-World Wild PDF End-to-End Remediation Verification Table\n")
        print(
            "| # | ID | Range | Time | Peak RSS | Before → After veraPDF | Repair | Links (AST→PDF) | Overflow | Recall (W/N) | Canvas B64 | WebForm | ZIP | Status |"
        )
        print(
            "|---:|---|---|---:|---:|---|---|---|---:|---|---|---|---|---|"
        )
        for rr in remediate_results:
            if rr["status"] == "SKIPPED_RED":
                print(
                    f"| {rr['idx']} | `{rr['id']}` | — | — | — | RED (`{rr['mode']}`) | — | — | — | — | — | — | — | SKIP (Red) |"
                )
            elif rr["status"] == "CRASH":
                print(
                    f"| {rr['idx']} | `{rr['id']}` | {rr.get('pages_remediated', '—')} | {rr.get('elapsed_s', 0):.2f}s | "
                    f"{rr.get('peak_rss_mb', 0):.1f} MB | {rr['before_failed']} → CRASH | — | — | — | — | — | — | — | **CRASH**: `{rr.get('error', '')[:80]}` |"
                )
            else:
                w_rec = f"{rr['min_word_recall']:.2f}" if rr["min_word_recall"] is not None else "—"
                n_rec = f"{rr['min_num_recall']:.2f}" if rr["min_num_recall"] is not None else "—"
                wf = (
                    f"{'FAIL(script)' if rr['webform_script'] else 'OK(0 script)'}"
                    if rr["webform_built"]
                    else "—"
                )
                print(
                    f"| {rr['idx']} | `{rr['id']}` | {rr['pages_remediated']} | {rr['elapsed_s']:.2f}s | "
                    f"{rr['peak_rss_mb']:.1f} MB | **{rr['before_failed']} → {rr['after_failed']}** | "
                    f"{'Yes' if rr['repair_used'] else 'No'} | {rr['ast_links']} → {rr['pdf_links']} | "
                    f"{rr['overflow_pages']}p ({rr['max_overflow_pt']}pt) | {w_rec}/{n_rec} | "
                    f"{'FAIL' if rr['canvas_base64'] else '0'} | {wf} | {rr['zip_kb']} KB ({rr['zip_files']}f) | **{rr['status']}** |"
                )

    print(
        f"\nSummary: audit={len(results) - crashes}/{len(results)} OK (crashes={crashes}, tier_diffs={mismatches})"
        + (
            f" | remediate_failures={remediate_failures}"
            if remediate
            else ""
        )
    )
    return 1 if (crashes > 0 or remediate_failures > 0) else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Run A11yPDF live audit & remediation on real web PDFs.")
    parser.add_argument(
        "--remediate",
        action="store_true",
        help="Also run full end-to-end remediation (Typst 0.15.1 + veraPDF v1.30.4 + HTML/Canvas/WebForm/ZIP) on all Green/Yellow PDFs.",
    )
    parser.add_argument(
        "--only",
        type=str,
        default="",
        help="Comma-separated list of manifest IDs to run (default: all).",
    )
    args = parser.parse_args()
    only_ids = {s.strip() for s in args.only.split(",") if s.strip()} or None
    return asyncio.run(run_corpus(remediate=args.remediate, only_ids=only_ids))


if __name__ == "__main__":
    raise SystemExit(main())
