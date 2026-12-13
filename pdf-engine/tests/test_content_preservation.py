"""Content preservation tests. Structural validators cannot see these losses."""
from __future__ import annotations

import asyncio
from pathlib import Path

import pymupdf as fitz
import pytest
from PIL import Image

from app import extractor
from app.compiler_html import compile_wcag_html
from app.fidelity import recount_fidelity
from app.normalizer import extract_plain_text_from_blocks, numeric_recall_from_text, word_recall_from_text
from app.schemas import FigureBlock, FormFieldBlock, PageMeta, ParagraphBlock, TableBlock, TableCell, TextRun
from app.triage import triage_pdf


def make_pdf(tmp_path: Path, *lines: str) -> Path:
    path = tmp_path / "source.pdf"
    with fitz.open() as doc:
        for text in lines:
            page = doc.new_page(width=360, height=480)
            if text:
                page.insert_text((65, 235), text)
        doc.save(path)
    return path


def mock_vision(monkeypatch, responses):
    async def read(client, model, page_num, *args, **kwargs):
        return extractor.RawPageExtraction(blocks=responses[page_num])

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "fake")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", read)


@pytest.mark.parametrize("line", ["2027", "ID-004218", "FY 2026"])
def test_body_identifiers_survive_but_blank_and_footer_only_pages_are_skipped(tmp_path, monkeypatch, line):
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    path = make_pdf(tmp_path, line, "")
    with fitz.open(path) as doc:
        doc.new_page(width=360, height=480).insert_text((150, 470), "Page 3")
        doc.saveIncr()
    assert triage_pdf(path).blank_page_numbers == [2, 3]
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))
    assert line in extract_plain_text_from_blocks(ast.blocks)


def test_widget_only_page_is_not_a_blank_separator(tmp_path, monkeypatch):
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    path = make_pdf(tmp_path, "")
    with fitz.open(path) as doc:
        widget = fitz.Widget()
        widget.field_type = fitz.PDF_WIDGET_TYPE_TEXT
        widget.field_name = "recipient"
        widget.field_label = "Recipient"
        widget.rect = fitz.Rect(60, 160, 260, 190)
        doc[0].add_widget(widget)
        doc.saveIncr()
    assert triage_pdf(path).can_remediate
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))
    assert any(isinstance(b, FormFieldBlock) for b in ast.blocks)


def test_short_page_missing_from_vision_recovers_trusted_text(tmp_path, monkeypatch):
    mock_vision(monkeypatch, {1: [], 2: []})
    path = make_pdf(tmp_path, "Balance due $245", "Final deadline Friday")
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))
    html, _ = compile_wcag_html(ast)
    assert "$245" in html and "Friday" in html
    assert ast.flagged_pages == [1, 2]


def test_empty_ocr_after_retries_cannot_be_delivered_as_success(tmp_path, monkeypatch):
    mock_vision(monkeypatch, {1: [{"type": "paragraph", "text": "Overview"}], 2: []})
    path = make_pdf(tmp_path, "Overview", "")
    with fitz.open(path) as doc:
        page = doc[1]
        page.insert_image(page.rect, stream=doc[0].get_pixmap().tobytes())
        doc.saveIncr()
    with pytest.raises(ValueError, match="page 2"):
        asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))


def test_exhausted_strip_recovery_cannot_drop_scanned_content(tmp_path, monkeypatch):
    async def refused(*args, **kwargs):
        raise extractor.GeminiRecitationError("refused")

    mock_vision(monkeypatch, {})
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", refused)
    monkeypatch.setattr(extractor, "RECITATION_MAX_DEPTH", 0)
    monkeypatch.setattr(extractor.settings, "GEMINI_FALLBACK_MODEL", "")
    path = make_pdf(tmp_path, "Page has content", "")
    with fitz.open(path) as doc:
        page = doc[1]
        page.insert_image(page.rect, stream=doc[0].get_pixmap().tobytes())
        doc.saveIncr()
    with pytest.raises(ValueError, match="no reliable text layer"):
        asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path, preview_page=2))


def test_sparse_recall_measures_real_counts_and_repeated_amounts():
    assert word_recall_from_text("Do not enter", "") == (0.0, 3, 0, ["do", "not", "enter"])
    assert numeric_recall_from_text("$320 $320", "$320") == (0.5, 2, 1, ["320"])
    meta = PageMeta(page=1, word_recall=1.0, numeric_recall=1.0)
    body = ParagraphBlock(id="total", page=1, runs=[TextRun(text="Total $600")])
    recount_fidelity([meta], [body], {1: "Total $900"}, None, 1)
    assert meta.numeric_recall == 0 and meta.low_recall_warning


@pytest.mark.parametrize("kind", [None, "chart", "diagram", "photo", "map"])
def test_distinct_images_in_same_template_slot_survive(tmp_path, monkeypatch, kind):
    path = make_pdf(tmp_path, "First report", "Second report", "Third report")
    with fitz.open(path) as doc:
        for i, page in enumerate(doc):
            png = tmp_path / f"{i}.png"
            Image.new("RGB", (120, 120), ("red", "green", "blue")[i]).save(png)
            page.insert_image(fitz.Rect(90, 96, 180, 192), filename=str(png))
        doc.saveIncr()
    mock_vision(monkeypatch, {
        i: [{"type": "paragraph", "text": title},
            {"type": "figure", "figure_kind": kind, "bbox": [200, 250, 400, 500], "alt_text": title}]
        for i, title in enumerate(["First report", "Second report", "Third report"], 1)
    })
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))
    figures = [b for b in ast.blocks if isinstance(b, FigureBlock) and not b.is_decorative]
    assert len(figures) == 3
    assert len({Path(b.local_path).read_bytes() for b in figures}) == 3
    assert compile_wcag_html(ast)[0].count("<img ") == 3


def test_unrelated_tables_of_same_width_keep_their_own_column_headers():
    def table(page, left, right):
        return TableBlock(id=f"t{page}", page=page, header_rows=1, rows=[
            [TableCell(text=left), TableCell(text=right)],
            [TableCell(text="June"), TableCell(text="41")],
        ])
    tables = [table(1, "Month", "Revenue"), table(2, "Month", "Headcount")]
    assert len(extractor._stitch_cross_page_blocks(tables)) == 2


def test_reflowed_continuation_counts_once_and_never_masks_a_missing_number():
    def measured(first, second):
        meta = [PageMeta(page=n, word_recall=1.0) for n in (1, 2)]
        merged = ParagraphBlock(id="joined", page=1, runs=[TextRun(text="Payment due on Friday by noon $350")])
        recount_fidelity(meta, [merged], {1: first, 2: second}, None, 1)
        return meta

    first, second = measured("Payment due on", "Friday by noon $350")
    assert first.word_recall == second.word_recall == second.numeric_recall == 1
    assert not second.low_recall_warning
    first, second = measured("Payment due on Friday by noon $350", "Friday by noon $350")
    assert first.numeric_recall == 1 and second.numeric_recall == 0
    assert second.low_recall_warning


def test_production_never_silently_switches_to_local_test_extraction(tmp_path, monkeypatch):
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(extractor.settings, "ENVIRONMENT", "production")
    with pytest.raises(RuntimeError, match="temporarily unavailable"):
        asyncio.run(extractor.extract_pdf_to_ast(make_pdf(tmp_path, "Report"), tmp_path))


def test_blank_only_range_never_exports_placeholder(tmp_path, monkeypatch):
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    path = make_pdf(tmp_path, "Overview", "")
    with pytest.raises(ValueError, match="No readable content"):
        asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path, preview_page=2))


def test_truncation_splits_the_image_instead_of_retrying_the_same_request(tmp_path, monkeypatch):
    from types import SimpleNamespace

    calls = []

    def generate(**kwargs):
        calls.append(kwargs)
        result = extractor.RawPageExtraction(blocks=[{"type": "paragraph", "text": f"Part {len(calls)}"}])
        reason = "MAX_TOKENS" if len(calls) == 1 else "STOP"
        return SimpleNamespace(parsed=result, candidates=[SimpleNamespace(finish_reason=reason)])

    client = SimpleNamespace(models=SimpleNamespace(generate_content=generate))
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "fake")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: client)
    with fitz.open() as doc:
        page = doc.new_page(width=360, height=480)
        page.insert_text((40, 120), "Part 2")
        page.insert_text((40, 360), "Part 3")
        doc.save(tmp_path / "dense.pdf")
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(tmp_path / "dense.pdf", tmp_path))
    assert len(calls) == 3
    assert ast.flagged_pages == [1]
    text = extract_plain_text_from_blocks(ast.blocks)
    assert "Part 1" not in text and "Part 2" in text and "Part 3" in text


def test_missing_stored_image_stops_compile(monkeypatch):
    from fastapi import HTTPException
    from app import main
    from app.schemas import CompileRequest, DocumentAST

    async def missing(*args, **kwargs):
        raise OSError("missing")

    monkeypatch.setattr(main, "_download_to_file", missing)
    ast = DocumentAST(title="Report", blocks=[
        FigureBlock(id="plot", page=3, image_r2_key="figures/plot.png", alt_text="Monthly sales")
    ])
    req = CompileRequest(document_id="test", ast=ast, asset_read_prefix_url="https://example.test/")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(main.compile_endpoint(req))
    assert "saved image from page 3" in exc.value.detail
