"""Phase 1 (P0) verification suite for pdf-engine triage, text quality, auditor & security.

Exercises every Red/Yellow/Green triage rule against the deterministic Layer-1
synthetic torture fixtures (`fixtures_torture.py`), plus:
  - O(1) >150p rejection latency (<200ms)
  - 24x36 ANSI D & >1.5MB /Form XObject maps skipping veraPDF with low RSS
  - Canvas Ally tightened checks (DisplayDocTitle, StructTree headings >=3p, mojibake/vector fail)
  - WebP thumbnail upload via asset_upload_prefix_url (zero base64 data URI)
  - Streaming 55 MB cap (both Content-Length and chunked mid-stream -> HTTP 413)
  - Production fail-closed `verify_secret()`
  - veraPDF REST non-200 RuntimeError (no silent fallthrough)
"""

from __future__ import annotations

import asyncio
import ctypes
import sys
import time
from ctypes import wintypes
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
import pikepdf
import pymupdf as fitz
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app import auditor, main, verapdf_client
from app.auditor import audit_pdf_file
from app.config import settings
from app.main import _download_to_file, app, verify_secret
from app.schemas import VeraPdfSummary
from app.text_quality import (
    analyze_page_text_quality,
    strip_repeated_headers_footers_and_watermarks,
)
from app.triage import triage_pdf, triage_pdf_with_context
from tests.fixtures_torture import TortureFixtures, build_all_torture_fixtures


def _run(coro):
    return asyncio.run(coro)


def _get_process_rss_mb() -> float:
    """Return current process RSS in MiB (cross-platform Windows + POSIX)."""
    if sys.platform == "win32":
        class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("cb", wintypes.DWORD),
                ("PageFaultCount", wintypes.DWORD),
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
        hproc = ctypes.windll.kernel32.GetCurrentProcess()
        ok = ctypes.windll.psapi.GetProcessMemoryInfo(hproc, ctypes.byref(counters), counters.cb)
        if ok:
            return counters.WorkingSetSize / (1024 * 1024)
        return 0.0
    import resource

    usage = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    # macOS reports bytes, Linux reports KiB
    return usage / (1024 * 1024) if sys.platform == "darwin" else usage / 1024.0


@pytest.fixture(scope="module")
def torture(tmp_path_factory: pytest.TempPathFactory) -> TortureFixtures:
    out_dir = tmp_path_factory.mktemp("torture_suite")
    return build_all_torture_fixtures(out_dir)


def _mock_noncompliant_verapdf(monkeypatch: pytest.MonkeyPatch) -> list[Path]:
    """Patch validate_pdf_ua1 to record invocations and return a fast non-compliant summary."""
    called: list[Path] = []

    async def _fake_validate(pdf_path: Path) -> VeraPdfSummary:
        called.append(pdf_path)
        return VeraPdfSummary(
            is_compliant=False,
            passed_rules=10,
            failed_rules_count=2,
            passed_checks=40,
            failed_checks=5,
            failed_rules=[],
        )

    monkeypatch.setattr(auditor, "validate_pdf_ua1", _fake_validate)
    return called


# ==============================================================================
# 1. RED-TIER PRE-SPEND TRIAGE RULES (0 CREDITS, NEVER HTTP 500)
# ==============================================================================


def test_red_corrupt_truncated_and_zero_page_skip_verapdf(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    vp_calls = _mock_noncompliant_verapdf(monkeypatch)

    # Corrupt truncated PDF -> Red corrupt_pdf, skips veraPDF, never raises
    rep_corrupt = _run(audit_pdf_file(torture.corrupt_truncated))
    assert rep_corrupt.triage is not None
    assert rep_corrupt.triage.tier == "red"
    assert rep_corrupt.triage.mode == "corrupt_pdf"
    assert rep_corrupt.triage.can_remediate is False
    assert rep_corrupt.verapdf_skipped_reason == "corrupt_pdf"
    assert any(w.code == "CORRUPT_PDF" for w in rep_corrupt.warnings)

    # 0-page PDF -> Red empty_pdf, skips veraPDF
    rep_empty = _run(audit_pdf_file(torture.zero_page))
    assert rep_empty.triage is not None
    assert rep_empty.triage.tier == "red"
    assert rep_empty.triage.mode == "empty_pdf"
    assert rep_empty.triage.can_remediate is False
    assert rep_empty.page_count == 0
    assert rep_empty.verapdf_skipped_reason == "empty_pdf"
    assert any(w.code == "EMPTY_PDF" for w in rep_empty.warnings)

    assert len(vp_calls) == 0, f"veraPDF should have been skipped, got calls: {vp_calls}"


def test_red_oversized_180p_fast_o1_under_200ms(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    vp_calls = _mock_noncompliant_verapdf(monkeypatch)

    t0 = time.perf_counter()
    rep = _run(audit_pdf_file(torture.oversized_packet_180p))
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    assert rep.triage is not None
    assert rep.triage.tier == "red"
    assert rep.triage.mode == "page_limit_exceeded"
    assert rep.triage.can_remediate is False
    assert rep.page_count == 180
    assert rep.verapdf_skipped_reason == "page_limit_exceeded"
    assert len(vp_calls) == 0
    assert elapsed_ms < 200.0, f"180p O(1) Red triage took {elapsed_ms:.1f}ms (must be <200ms)"


def test_red_xfa_only_form_and_pdf_portfolio(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)

    # XFA-only dynamic form with empty /Fields + "Please wait..."
    rep_xfa = _run(audit_pdf_file(torture.xfa_only_form))
    assert rep_xfa.triage is not None
    assert rep_xfa.triage.tier == "red"
    assert rep_xfa.triage.mode == "xfa_unsupported"
    assert rep_xfa.triage.can_remediate is False
    assert rep_xfa.has_xfa is True
    assert any(w.code == "XFA_FORM" for w in rep_xfa.warnings)

    # PDF Portfolio (/Collection in catalog)
    rep_port = _run(audit_pdf_file(torture.pdf_portfolio))
    assert rep_port.triage is not None
    assert rep_port.triage.tier == "red"
    assert rep_port.triage.mode == "portfolio_unsupported"
    assert rep_port.triage.can_remediate is False
    assert rep_port.has_portfolio is True
    assert any(w.code == "PORTFOLIO_PDF" for w in rep_port.warnings)


def test_red_user_encrypted_vs_yellow_owner_restricted(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    vp_calls = _mock_noncompliant_verapdf(monkeypatch)

    # User-password encrypted -> Red, skips veraPDF
    rep_user = _run(audit_pdf_file(torture.user_encrypted))
    assert rep_user.triage is not None
    assert rep_user.triage.tier == "red"
    assert rep_user.triage.mode == "user_encrypted_unsupported"
    assert rep_user.triage.can_remediate is False
    assert rep_user.is_encrypted is True
    assert rep_user.verapdf_skipped_reason == "user_encrypted"
    assert len(vp_calls) == 0

    # Owner-password copy-locked (PDF_PERM_ACCESSIBILITY=0) -> Yellow requires_owner_ack
    rep_owner = _run(audit_pdf_file(torture.owner_copy_locked))
    assert rep_owner.triage is not None
    assert rep_owner.triage.tier == "yellow"
    assert rep_owner.triage.can_remediate is True
    assert rep_owner.triage.requires_owner_ack is True
    assert rep_owner.is_owner_restricted is True
    assert any(w.code == "OWNER_RESTRICTED" for w in rep_owner.warnings)


def test_red_blueprint_and_dense_form_xobject_map_skip_verapdf_with_low_rss(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    vp_calls = _mock_noncompliant_verapdf(monkeypatch)

    rss_before = _get_process_rss_mb()

    # 9a: 24x36 ANSI D blueprint with 15,000 vector paths inside /Form XObject
    rep_bp = _run(audit_pdf_file(torture.ansi_d_blueprint_xobject))
    assert rep_bp.triage is not None
    assert rep_bp.triage.tier == "red"
    assert rep_bp.triage.mode == "map_blueprint_unsupported"
    assert rep_bp.triage.can_remediate is False
    assert rep_bp.triage.map_page_numbers == [1]
    assert rep_bp.verapdf_skipped_reason == "map_blueprint_unsupported"

    # 9b: Letter-sized map whose compressed /Form XObject stream exceeds 1.5 MB
    rep_dense = _run(audit_pdf_file(torture.dense_letter_map_xobject))
    assert rep_dense.triage is not None
    assert rep_dense.triage.tier == "red"
    assert rep_dense.triage.mode == "map_blueprint_unsupported"
    assert rep_dense.triage.can_remediate is False
    assert rep_dense.triage.map_page_numbers == [1]
    assert rep_dense.verapdf_skipped_reason == "map_blueprint_unsupported"

    rss_after = _get_process_rss_mb()
    rss_delta = rss_after - rss_before
    assert len(vp_calls) == 0, "veraPDF must be skipped for Red map/blueprint PDFs"
    assert rss_delta < 80.0, f"Map triage RSS spike too high: +{rss_delta:.1f} MiB"
    if rss_after > 0:
        assert rss_after < 450.0, f"Process RSS unexpectedly high after O(1) map triage: {rss_after:.1f} MiB"


def test_red_all_blank_pdf(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _mock_noncompliant_verapdf(monkeypatch)
    blank_pdf = tmp_path / "all_blank.pdf"
    doc = fitz.open()
    doc.new_page(width=612, height=792)
    doc.new_page(width=612, height=792)
    doc.save(blank_pdf)
    doc.close()

    rep = _run(audit_pdf_file(blank_pdf))
    assert rep.triage is not None
    assert rep.triage.tier == "red"
    assert rep.triage.mode == "all_blank_pdf"
    assert rep.triage.can_remediate is False
    assert rep.triage.blank_page_numbers == [1, 2]


# ==============================================================================
# 2. YELLOW & GREEN TRIAGE RULES + TEXT QUALITY ON TORTURE FIXTURES
# ==============================================================================


def test_yellow_mojibake_dirty_ocr_and_canva_vector_text(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)

    # 1. Broken ToUnicode CMap -> untrusted_mojibake, Canvas Ally not_scanned & fonts_links fail
    with fitz.open(torture.broken_tounicode) as d:
        pq1 = analyze_page_text_quality(d, d[0], 1)
        assert pq1.trust == "untrusted_mojibake"
    rep1 = _run(audit_pdf_file(torture.broken_tounicode))
    assert rep1.triage is not None
    assert rep1.triage.tier == "yellow"
    assert rep1.triage.mojibake_page_numbers == [1]
    assert any(c.key == "not_scanned" and not c.passed for c in rep1.canvas_ally_checks)
    assert any(c.key == "fonts_links" and not c.passed for c in rep1.canvas_ally_checks)
    assert any(w.code == "MOJIBAKE_TEXT" for w in rep1.warnings)

    # 2. Dirty invisible Xerox OCR (render_mode=3 over scan) -> untrusted_dirty_ocr
    with fitz.open(torture.dirty_invisible_ocr) as d:
        pq2 = analyze_page_text_quality(d, d[0], 1)
        assert pq2.trust == "untrusted_dirty_ocr"
        assert pq2.invisible_char_ratio >= 0.8
    rep2 = _run(audit_pdf_file(torture.dirty_invisible_ocr))
    assert rep2.triage is not None
    assert rep2.triage.tier == "yellow"
    assert rep2.triage.dirty_ocr_page_numbers == [1]
    assert any(c.key == "not_scanned" and not c.passed for c in rep2.canvas_ally_checks)
    assert any(w.code == "SCANNED_PDF" for w in rep2.warnings)

    # 3. Canva vector-outlined text (0 chars, 0 imgs, >=100 paths) -> none_vector_text, reflow_layout_notice
    with fitz.open(torture.canva_vector_text) as d:
        pq3 = analyze_page_text_quality(d, d[0], 1)
        assert pq3.trust == "none_vector_text"
    rep3 = _run(audit_pdf_file(torture.canva_vector_text))
    assert rep3.triage is not None
    assert rep3.triage.tier == "yellow"
    assert rep3.triage.mode == "reflow_layout_notice"
    assert rep3.triage.vector_text_page_numbers == [1]
    assert any(c.key == "not_scanned" and not c.passed for c in rep3.canvas_ally_checks)
    assert any(w.code == "VECTOR_OUTLINED_TEXT" for w in rep3.warnings)


def test_yellow_65p_packet_blank_pages_watermark_and_smart_preview_page(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)

    rep = _run(audit_pdf_file(torture.mixed_packet_65p))
    assert rep.triage is not None
    assert rep.page_count == 65
    assert rep.triage.tier == "yellow"
    assert rep.triage.mode == "large_packet_split"
    assert rep.triage.can_remediate is True
    assert rep.triage.max_pages_per_job == 50
    assert rep.triage.blank_page_numbers == [10, 20, 30, 40, 50, 60]
    assert rep.triage.recommended_preview_page >= 2, "Should skip sparse cover page 1"
    assert rep.scanned_pages >= 10
    assert any(w.code == "LARGE_PACKET" for w in rep.warnings)
    assert any(w.code == "SCANNED_PDF" for w in rep.warnings)

    # Verify diagonal watermark & running headers/footers/Bates are stripped cleanly
    with fitz.open(torture.mixed_packet_65p) as d:
        cleaned, stripped = strip_repeated_headers_footers_and_watermarks(d, list(range(10)))
        assert "DRAFT" not in cleaned[2]
        assert "WESTBROOK-000002" not in cleaned[2]
        assert "Regular Council Agenda Packet" not in cleaned[2]
        assert any("DRAFT" in s for s in stripped[2])
        assert any("Regular Council Agenda Packet" in s for s in stripped[2])
        assert "Agenda Item #2" in cleaned[2]


def test_yellow_forms_wide_table_slides_rotated_two_up_and_multilingual(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)

    # Interactive AcroForm -> Yellow web_form_hybrid
    rep_acro = _run(audit_pdf_file(torture.interactive_acroform))
    assert rep_acro.triage is not None
    assert rep_acro.triage.tier == "yellow"
    assert rep_acro.triage.mode == "web_form_hybrid"
    assert rep_acro.is_form_pdf is True
    assert rep_acro.triage.form_field_count_estimate >= 6
    assert any(w.code == "INTERACTIVE_FORM" for w in rep_acro.warnings)

    # Flat printable form (____, ballot box, signature) -> Yellow web_form_hybrid + is_flat_form
    rep_flat = _run(audit_pdf_file(torture.flat_printable_form))
    assert rep_flat.triage is not None
    assert rep_flat.triage.tier == "yellow"
    assert rep_flat.triage.mode == "web_form_hybrid"
    assert rep_flat.triage.is_flat_form is True
    assert rep_flat.triage.form_field_count_estimate >= 4
    assert any(w.code == "FLAT_FORM" for w in rep_flat.warnings)

    # 14-column wide financial budget -> Yellow wide_table_landscape
    t_wide = triage_pdf(torture.wide_financial_budget_14col)
    assert t_wide.tier == "yellow"
    assert t_wide.mode == "wide_table_landscape"
    assert t_wide.max_table_cols_estimate >= 12

    # 16:9 PowerPoint deck -> Yellow slide_deck_rebuild
    t_slides = triage_pdf(torture.powerpoint_16_9_deck)
    assert t_slides.tier == "yellow"
    assert t_slides.mode == "slide_deck_rebuild"

    # 90-deg pixel-rotated scan (/Rotate 0) -> detected in rotated_page_numbers
    t_rot = triage_pdf(torture.rotated_scans)
    assert t_rot.tier == "yellow"
    assert 1 in t_rot.rotated_page_numbers

    # 2-up landscape spread -> Yellow two_up_split_reflow
    t_twoup = triage_pdf(torture.two_up_spread_scan)
    assert t_twoup.tier == "yellow"
    assert t_twoup.mode == "two_up_split_reflow"
    assert 1 in t_twoup.two_up_page_numbers

    # Multilingual 6 scripts -> all 6 supported scripts detected, has_unsupported_scripts=False
    t_multi = triage_pdf(torture.multilingual_6_scripts)
    assert t_multi.tier == "green"
    for expected_script in ("Latin", "Arabic", "Hebrew", "CJK", "Cyrillic", "Devanagari"):
        assert expected_script in t_multi.detected_scripts, (
            f"Expected script {expected_script} in {t_multi.detected_scripts}"
        )
    assert t_multi.has_unsupported_scripts is False


def test_green_iso_leading_offset_pdf_audits_cleanly(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)
    rep = _run(audit_pdf_file(torture.leading_offset_pdf))
    assert rep.triage is not None
    assert rep.triage.tier == "green"
    assert rep.triage.mode == "standard_rebuild"
    assert rep.triage.can_remediate is True
    assert rep.page_count == 2


# ==============================================================================
# 3. TIGHTENED CANVAS ALLY CHECKS & WEBP PREFIX THUMBNAIL UPLOADS
# ==============================================================================


def test_canvas_ally_requires_display_doc_title_and_struct_headings_for_3p(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Build a 3-page tagged PDF WITH Title + Lang, WITHOUT DisplayDocTitle and WITHOUT /H* headings
    pdf_path = tmp_path / "tagged_no_headings_no_display_title.pdf"
    doc = fitz.open()
    for i in range(1, 4):
        p = doc.new_page(width=612, height=792)
        p.insert_text((72, 72), f"Page {i} body text with enough characters to be digital prose." * 4, fontsize=11)
    raw = doc.tobytes()
    doc.close()

    with pikepdf.open(pdf_path if False else __import__("io").BytesIO(raw)) as pdf:
        pdf.Root["/Lang"] = pikepdf.String("en")
        pdf.Root["/MarkInfo"] = pikepdf.Dictionary({"/Marked": True})
        pdf.Root["/ViewerPreferences"] = pikepdf.Dictionary({"/DisplayDocTitle": False})
        p_elem = pdf.make_indirect(pikepdf.Dictionary({"/Type": pikepdf.Name("/StructElem"), "/S": pikepdf.Name("/P")}))
        doc_elem = pdf.make_indirect(
            pikepdf.Dictionary({"/Type": pikepdf.Name("/StructElem"), "/S": pikepdf.Name("/Document"), "/K": pikepdf.Array([p_elem])})
        )
        pdf.Root["/StructTreeRoot"] = pdf.make_indirect(
            pikepdf.Dictionary({"/Type": pikepdf.Name("/StructTreeRoot"), "/K": doc_elem})
        )
        pdf.docinfo["/Title"] = "Report Without DisplayDocTitle"
        pdf.save(pdf_path)

    async def _fake_pass(_path: Path) -> VeraPdfSummary:
        return VeraPdfSummary(is_compliant=True, passed_rules=50, failed_rules_count=0, passed_checks=100, failed_checks=0)

    monkeypatch.setattr(auditor, "validate_pdf_ua1", _fake_pass)
    rep = _run(audit_pdf_file(pdf_path))
    checks = {c.key: c for c in rep.canvas_ally_checks}
    assert checks["title"].passed is False, "DisplayDocTitle=False must fail Canvas Ally title check"
    assert checks["headings"].passed is False, "Tagged >=3p PDF with zero heading tags must fail headings check"
    assert rep.score_0_100 < 100


def test_audit_uploads_webp_thumbnails_via_prefix_and_omits_base64(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    _mock_noncompliant_verapdf(monkeypatch)
    uploaded: dict[str, tuple[bytes, str]] = {}

    async def _fake_put(url: str, data: bytes, content_type: str = "image/webp") -> bool:
        qs = parse_qs(urlparse(url).query)
        subkey = qs.get("subkey", [""])[0]
        uploaded[subkey] = (data, content_type)
        return True

    monkeypatch.setattr(auditor, "_upload_thumbnail_bytes", _fake_put)
    rep = _run(
        audit_pdf_file(
            torture.mixed_packet_65p,
            asset_upload_prefix_url="https://example.test/api/internal/r2?token=tok123",
        )
    )
    assert rep.page1_thumbnail_data_uri is None, "Must omit base64 thumbnail when prefix URL is provided"
    assert rep.page1_thumbnail_path == "pages/p001.webp"
    assert rep.recommended_preview_thumbnail_path is not None
    assert rep.recommended_preview_thumbnail_path.startswith("pages/p")
    assert "pages/p001.webp" in uploaded
    assert uploaded["pages/p001.webp"][1] == "image/webp"
    assert uploaded["pages/p001.webp"][0][:4] == b"RIFF"


# ==============================================================================
# 4. SECURITY: STREAMING 55 MB CAP, PROD FAIL-CLOSED VERIFY_SECRET, VERAPDF REST
# ==============================================================================


def test_download_to_file_enforces_streaming_55mb_cap(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert settings.MAX_PDF_DOWNLOAD_BYTES == 55 * 1024 * 1024

    # Case A: Declared Content-Length > 55 MiB rejected immediately with HTTP 413
    class _DeclaredOversizeClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> "_DeclaredOversizeClient":
            return self

        async def __aexit__(self, *args: Any) -> None:
            return None

        def stream(self, method: str, url: str) -> Any:
            class _Resp:
                headers = {"content-length": str(56 * 1024 * 1024)}

                async def __aenter__(self) -> "_Resp":
                    return self

                async def __aexit__(self, *args: Any) -> None:
                    return None

                def raise_for_status(self) -> None:
                    return None

                async def aiter_bytes(self, chunk_size: int = 65536):
                    yield b"%PDF-1.7\n"

            return _Resp()

    monkeypatch.setattr(main.httpx, "AsyncClient", _DeclaredOversizeClient)
    dest_a = tmp_path / "declared_over.pdf"
    with pytest.raises(HTTPException) as exc_a:
        _run(_download_to_file("https://example.test/big.pdf", dest_a))
    assert exc_a.value.status_code == 413
    assert not dest_a.exists()

    # Case B: Chunked transfer WITHOUT Content-Length exceeding 55 MiB mid-stream -> HTTP 413 & file cleaned
    class _ChunkedOversizeClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> "_ChunkedOversizeClient":
            return self

        async def __aexit__(self, *args: Any) -> None:
            return None

        def stream(self, method: str, url: str) -> Any:
            class _Resp:
                headers: dict[str, str] = {}

                async def __aenter__(self) -> "_Resp":
                    return self

                async def __aexit__(self, *args: Any) -> None:
                    return None

                def raise_for_status(self) -> None:
                    return None

                async def aiter_bytes(self, chunk_size: int = 65536):
                    # Stream 56 x 1 MiB chunks -> must abort right after crossing 55 MiB
                    one_mb = b"A" * (1024 * 1024)
                    for _ in range(56):
                        yield one_mb

            return _Resp()

    monkeypatch.setattr(main.httpx, "AsyncClient", _ChunkedOversizeClient)
    dest_b = tmp_path / "chunked_over.pdf"
    with pytest.raises(HTTPException) as exc_b:
        _run(_download_to_file("https://example.test/chunked.pdf", dest_b))
    assert exc_b.value.status_code == 413
    assert not dest_b.exists(), "Partial oversized download must be deleted on HTTP 413"


def test_prod_fail_closed_verify_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    # Production with empty secret MUST fail closed (401)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "ENGINE_SHARED_SECRET", "")
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("ENGINE_SHARED_SECRET", "")

    with pytest.raises(HTTPException) as exc_empty:
        verify_secret(x_engine_secret=None)
    assert exc_empty.value.status_code == 401

    client = TestClient(app)
    r_audit = client.post(
        "/audit",
        json={"document_id": "doc-1", "source_url": "https://example.test/a.pdf"},
    )
    assert r_audit.status_code == 401

    # Production with configured secret rejects missing/wrong header and accepts matching header
    monkeypatch.setattr(settings, "ENGINE_SHARED_SECRET", "super-secret-prod-token")
    monkeypatch.setenv("ENGINE_SHARED_SECRET", "super-secret-prod-token")

    with pytest.raises(HTTPException) as exc_bad:
        verify_secret(x_engine_secret="wrong-token")
    assert exc_bad.value.status_code == 401

    verify_secret(x_engine_secret="super-secret-prod-token")  # Must not raise

    # Development with empty secret permits local dev calls
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "ENGINE_SHARED_SECRET", "")
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("ENGINE_SHARED_SECRET", "")
    verify_secret(x_engine_secret=None)  # Must not raise


def test_verapdf_rest_non_200_raises_explicit_runtime_error(
    torture: TortureFixtures, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "VERAPDF_REST_URL", "http://127.0.0.1:9999")

    async def _always_ready(_url: str, max_wait_s: float = 25.0) -> bool:
        return True

    class _ErrorRestClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> "_ErrorRestClient":
            return self

        async def __aexit__(self, *args: Any) -> None:
            return None

        async def post(self, *args: Any, **kwargs: Any) -> Any:
            class _Resp:
                status_code = 500
                text = "JVM OutOfMemoryError: Java heap space"

            return _Resp()

    monkeypatch.setattr(verapdf_client, "_wait_for_rest_daemon", _always_ready)
    monkeypatch.setattr(verapdf_client.httpx, "AsyncClient", _ErrorRestClient)

    with pytest.raises(RuntimeError, match="HTTP 500.*OutOfMemoryError"):
        _run(verapdf_client.validate_pdf_ua1(torture.leading_offset_pdf))
