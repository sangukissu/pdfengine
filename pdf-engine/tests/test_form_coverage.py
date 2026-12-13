"""Evidence-backed form recovery and review notes on ambiguous readings."""
from __future__ import annotations

import asyncio
from pathlib import Path

import pikepdf
import pymupdf as fitz

from app import extractor
from app.compiler_html import compile_accessible_web_form
from app.postprocess import build_and_verify_zero_error_pdf
from app.fidelity import flag_flattened_grids
from app.form_coverage import recover_printed_fields
from app.schemas import FormFieldBlock, PageMeta, ParagraphBlock, TableBlock, TableCell, TextRun
from app.source_layer import prepare_page_widgets_in_memory


def _application(tmp_path: Path) -> Path:
    path = tmp_path / "registration.pdf"
    with fitz.open() as doc:
        page = doc.new_page()
        page.insert_text((65, 113), "___ Region ___")
        for name, x, y in [("Region", 60, 96), ("Coordinator", 60, 170), ("Manager", 310, 170)]:
            w = fitz.Widget()
            w.rect = fitz.Rect(x, y, x + 180, y + 22)
            w.field_name = name
            w.field_label = name
            if name == "Region":
                w.field_type = fitz.PDF_WIDGET_TYPE_COMBOBOX
                w.choice_values = ["North", "South", "East", "West"]
            else:
                w.field_type = fitz.PDF_WIDGET_TYPE_TEXT
                page.insert_text((x + 27, y + 34), name)
            page.add_widget(w)
        doc.save(path)
    return path


def _read(tmp_path, monkeypatch, blocks):
    async def vision(*args, **kwargs):
        return extractor.RawPageExtraction(blocks=blocks)

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "fake")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", vision)
    return asyncio.run(extractor.extract_pdf_to_ast(_application(tmp_path), tmp_path))[0]


def test_native_dropdown_and_adjacent_captions_survive_in_pdf_and_html(tmp_path, monkeypatch):
    ast = _read(tmp_path, monkeypatch, [
        {"type": "paragraph", "text": "___ Region ___"},
        {"type": "paragraph", "runs": [{"text": "Coordinator"}, {"text": "Manager"}]},
    ])
    fields = [b for b in ast.blocks if isinstance(b, FormFieldBlock)]
    assert [b.label for b in fields] == ["Region", "Coordinator", "Manager"]
    assert not ast.pages_meta[0].review_warnings
    html = compile_accessible_web_form(ast)
    assert html.count("<select ") == 1 and html.count("<input ") == 2
    assert all(f">{choice}</option>" in html for choice in fields[0].options)
    pdf, vp, _, _ = asyncio.run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant
    with pikepdf.open(pdf) as doc:
        saved = list(doc.Root.AcroForm.Fields)
        widgets = [a for page in doc.pages for a in page.Annots if a.Subtype == "/Widget"]
        assert len(saved) == len(widgets) == 3
        assert {x.objgen for x in saved} == {x.objgen for x in widgets}
        assert list(map(str, saved[0].Opt)) == ["North", "South", "East", "West"]
        assert [str(x.TU) for x in saved] == [b.label for b in fields]


def test_partial_form_without_caption_evidence_flags_the_page_instead_of_guessing(tmp_path, monkeypatch):
    ast = _read(tmp_path, monkeypatch, [
        {"type": "form_field", "label": "Manager"},
        {"type": "paragraph", "text": "Coordinator and Region"},
    ])
    assert [b.label for b in ast.blocks if isinstance(b, FormFieldBlock)] == ["Manager"]
    assert ast.flagged_pages == [1]
    assert any("missing" in note for note in ast.pages_meta[0].review_warnings)


def test_caption_and_placeholder_for_one_dropdown_do_not_create_two_fields(tmp_path):
    with fitz.open(_application(tmp_path)) as doc:
        page = doc[0]
        page.insert_text((15, 111), "Area:")
        specs = [s for _, s in prepare_page_widgets_in_memory(doc, [1])[1]]
        blocks = [
            ParagraphBlock(id="caption", page=1, runs=[TextRun(text="Area:")]),
            ParagraphBlock(id="choice", page=1, runs=[TextRun(text="___ Region ___")]),
        ]
        recover_printed_fields(blocks, specs, page.get_text("words"), page.get_text())
    assert sum(isinstance(b, FormFieldBlock) for b in blocks) == 1
    assert isinstance(blocks[0], ParagraphBlock)


def test_table_with_nested_numbers_needs_review_even_with_perfect_recall():
    pages = [PageMeta(page=page, word_recall=1.0, numeric_recall=1.0) for page in (1, 2)]
    flag_flattened_grids(pages, [
        TableBlock(id="grid", page=1, rows=[[TableCell(text="A B C\n3 7 9\n4 8 10")]]),
        TableBlock(id="data", page=2, rows=[[TableCell(text="Cost\n$450")]]),
    ])
    assert pages[0].review_warnings and not pages[1].review_warnings
