"""The production image supplies English tessdata. Unit tests also run without it."""
import os

import pymupdf as fitz
import pytest

from app.scan_readback import ScanReadback, _read
from app.schemas import PageMeta, ParagraphBlock, TextRun


def _sample(text):
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((55, 135), text, fontsize=14)
    paragraph = ParagraphBlock(id="a", runs=[TextRun(text=text)])
    meta = PageMeta(page=1, is_scanned=True, text_layer_trust="untrusted_dirty_ocr")
    return doc, page, paragraph, meta


def test_real_rendered_readback():
    if not os.environ.get("TESSDATA_PREFIX"):
        pytest.skip("Set TESSDATA_PREFIX to the English model directory for the renderer test")
    doc, page, _, _ = _sample("Boarding begins at 12:45 tomorrow")
    box = page.search_for("12:45")[0]
    for dpi in (190, 270):
        assert _read(page, box, dpi, os.environ["TESSDATA_PREFIX"]) == "12:45"
    doc.close()


@pytest.mark.parametrize("readings,expected", [
    (["12:45", "12:45"], "12:45"), (["12:45", "12:46"], "12:(O)"),
    (["11:45"], "12:(O)"), ([None], "12:(O)"),
])
def test_disagreement_and_legible_digits_are_protected(monkeypatch, readings, expected):
    doc, page, block, meta = _sample("Meet at 12:(O) or 15:30.")
    reader = ScanReadback()
    reader.data = "mock"
    monkeypatch.setattr("app.scan_readback._read", lambda *_: readings.pop(0))
    reader.check(page, [block], meta)
    assert block.runs[0].text == f"Meet at {expected} or 15:30."
    assert not readings and reader.remaining == 63
    assert meta.text_layer_trust == "untrusted_dirty_ocr" and meta.numeric_recall is None
    assert expected in meta.review_warnings[0]
    doc.close()


def test_no_renderer_or_budget_and_duplicate_matches_leave_text_intact(monkeypatch):
    doc, page, block, meta = _sample("12:(O) and 12:(O) and 13:(O)")
    reader = ScanReadback()
    reader.data = "mock"
    reader.remaining = 1
    calls = []

    def broken(*args):
        calls.append(args)
        raise RuntimeError("unavailable")

    monkeypatch.setattr("app.scan_readback._read", broken)
    reader.check(page, [block], meta)
    reader.check(page, [block], meta)
    assert reader.remaining == 0 and len(calls) == 1
    assert block.runs[0].text.endswith("13:(O)") and "3 suspicious" in meta.review_warnings[0]
    doc.close()


def test_clean_and_widely_damaged_readings_on_image_only_pages():
    doc, page, block, meta = _sample("Take bus 42 from Bay A. " * 12)
    meta.text_layer_trust = "none_scanned"
    reader = ScanReadback()
    reader.check(page, [block], meta)
    assert not meta.low_recall_warning
    block.runs[0].text = "Dist)rbed p|aces wiTh many illegible wo;ds. " * 12
    reader.check(page, [block], meta)
    assert meta.low_recall_warning and "entire page" in meta.review_warnings[0]
    doc.close()


def test_trusted_text_code_and_links_are_never_substituted():
    doc, page, block, meta = _sample("12:(O)")
    reader = ScanReadback()
    meta.is_scanned = False
    reader.check(page, [block], meta)
    meta.is_scanned = True
    block.runs[0].code = True
    reader.check(page, [block], meta)
    assert reader.remaining == 64 and not meta.review_warnings
    doc.close()
