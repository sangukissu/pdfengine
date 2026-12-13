"""Read-back tests use real, locally generated files and never call a model."""
import asyncio
import shutil

import pikepdf
import pymupdf as fitz
import pytest
from fastapi import HTTPException

from app import main
from app.acroform_ua1 import FormWidgetSpec
from app.delivery_audit import audit_delivery
from app.compiler_html import compile_wcag_html
from app.normalizer import extract_plain_text_from_blocks, normalize_ast
from app.postprocess import build_and_verify_zero_error_pdf
from app.export_inventory import ExportIntegrityError, verify_saved_widgets
from app.schemas import CompileRequest, DocumentAST, ParagraphBlock, TableBlock, TableCell, TextRun


def make(path, *pages):
    with fitz.open() as doc:
        for content in pages:
            page = doc.new_page()
            if content:
                page.insert_text((60, 150), content)
        doc.save(path)
    return path


def test_punctuation_in_separate_font_runs_keeps_its_meaning(tmp_path):
    from app.export_inventory import read_html, read_pdf

    runs = [TextRun(text=s, italic=i % 2 == 1)
            for i, s in enumerate(["Rate 0", ".", "001", ",", " total 1", ",", "250", ".", "75", "."])]
    ast = normalize_ast(DocumentAST(title="Amounts", blocks=[ParagraphBlock(id="body", runs=runs)]))
    phrase = "Rate 0.001, total 1,250.75."
    assert phrase in extract_plain_text_from_blocks(ast.blocks)
    html, _ = compile_wcag_html(ast)
    assert phrase in "".join(read_html(html).text)
    pdf, _, _, _ = asyncio.run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert phrase in "".join(read_pdf(pdf).text)


def test_signed_numbers_reflow_and_selected_range(tmp_path):
    original = make(tmp_path / "src.pdf", "Private 515", "Cost -$500 $500 $500", "Tax 008%")
    merged = make(tmp_path / "result.pdf", "Tax 008%\nCost $500 $500")
    text = "<p>Cost -$500 $500 $500</p><p>Tax 008%</p>"
    report = audit_delivery(original, merged, text, text, "", DocumentAST(title="Costs"), start=2, end=3)
    assert report.pages_compared == 2
    assert [f.model_dump() for f in report.findings] == [{"code": "numbers", "pages": [2], "outputs": ["pdf"]}]
    assert "500" not in report.model_dump_json()
    assert "Private" not in report.model_dump_json()


def test_raised_power_is_preserved_and_math_is_flagged_before_and_after_extraction(tmp_path, monkeypatch):
    from app import extractor
    from app.triage import triage_pdf

    path = tmp_path / "equation.pdf"
    with fitz.open() as doc:
        page = doc.new_page()
        line = "Test value equals 10"
        page.insert_text((60, 150), line, fontsize=12)
        page.insert_text((60 + fitz.get_text_length(line, fontsize=12), 145), "-8", fontsize=8)
        page.insert_text((60, 230), "This line is ordinary text with 12 digits.", fontsize=12)
        doc.save(path)
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    result = triage_pdf(path)
    assert "math_notation" in result.detected_categories and result.tier == "yellow"
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(path, tmp_path))
    assert ast.flagged_pages == [1] and "powers" in ast.pages_meta[0].review_warnings[0]
    html, _ = compile_wcag_html(ast)
    assert "<sup>-8</sup>" in html and "<sup>12" not in html


def test_sign_alone_and_ordered_list_numbering(tmp_path):
    src = make(tmp_path / "src.pdf", "4. Total -500\n5. Final 005")
    html = '<ol><li value="4">Total 500</li><li>Final 005</li></ol>'
    report = audit_delivery(src, src, html, html.replace(" 500", " -500"), "", DocumentAST(title="Ledger"))
    assert [f.model_dump() for f in report.findings] == [{"code": "numbers", "pages": [1], "outputs": ["html"]}]


def test_repeated_amount_cannot_be_credited_to_two_pages(tmp_path):
    src = make(tmp_path / "src.pdf", "A payment 675", "B payment 675")
    pdf = make(tmp_path / "out.pdf", "A payment B payment 675")
    html = "A payment 675 B payment 675"
    report = audit_delivery(src, pdf, html, html, "", DocumentAST(title="Ledger"))
    assert report.findings[0].pages == [1, 2]
    assert report.findings[0].outputs == ["pdf"]


def test_blank_is_separate_from_scan_and_missing_links(tmp_path):
    src = make(tmp_path / "src.pdf", "Contact us", "", "")
    with fitz.open(src) as doc:
        doc[0].insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(60, 130, 145, 153),
                            "uri": "https://example.com/contact"})
        page = doc[2]
        page.insert_image(page.rect, stream=doc[0].get_pixmap().tobytes())
        doc.saveIncr()
    html = '<a href="https://example.com/contact">Contact us</a>'
    report = audit_delivery(src, src, html, "Contact us", "", DocumentAST(title="Contact"))
    assert report.pages_compared == report.pages_blank == 1
    assert {(f.code, tuple(f.pages), tuple(f.outputs)) for f in report.findings} == {
        ("unreadable", (3,), ()), ("links", (1,), ("canvas",)),
    }


def test_swapped_table_values_have_perfect_counts_but_wrong_columns(tmp_path):
    src = make(tmp_path / "src.pdf", "North South\n100 200")
    table = TableBlock(id="t", rows=[[TableCell(text=c) for c in row] for row in (("North","South"), ("100","200"))])
    good = "<table><tr><th>North</th><th>South</th></tr><tr><td>100</td><td>200</td></tr></table>"
    bad = good.replace("100</td><td>200", "200</td><td>100")
    report = audit_delivery(src, src, bad, good, "", DocumentAST(title="Regions", blocks=[table]))
    assert [f.model_dump() for f in report.findings] == [
        {"code": "tables", "pages": [1], "outputs": ["pdf", "html"]}
    ]


def test_saved_widget_tree_and_choices_are_checked_independently(tmp_path):
    src = make(tmp_path / "src.pdf", "Recipient")
    spec = FormWidgetSpec(marker_id="k", field_name="region", tooltip="Region", field_type="select",
                          options=("One", "Two"))
    with fitz.open(src) as doc:
        w = fitz.Widget()
        w.field_name = "region"
        w.field_type = fitz.PDF_WIDGET_TYPE_COMBOBOX
        w.rect = fitz.Rect(55, 180, 215, 205)
        w.choice_values = ["One", "Two"]
        doc[0].add_widget(w)
        doc.saveIncr()
    verify_saved_widgets(src, [spec])
    with pikepdf.open(src) as doc:
        doc.Root.AcroForm.Fields[0].Opt = pikepdf.Array(["Two", "One"])
        doc.save(tmp_path / "swapped.pdf")
        doc.Root.AcroForm.Fields = pikepdf.Array()
        doc.save(tmp_path / "orphan.pdf")
    with pytest.raises(ExportIntegrityError, match="choices"):
        verify_saved_widgets(tmp_path / "swapped.pdf", [spec])
    with pytest.raises(ExportIntegrityError, match="control"):
        verify_saved_widgets(tmp_path / "orphan.pdf", [spec])
    report = audit_delivery(src, tmp_path / "swapped.pdf", "Recipient", "Recipient", "", DocumentAST(title="Area"))
    findings = {f.code: f.outputs for f in report.findings}
    assert findings["fields"] == ["form"]
    assert findings["choices"] == ["pdf", "form"]


def test_real_compile_checks_original_before_upload_and_reports_only_page_numbers(tmp_path, monkeypatch):
    src = make(tmp_path / "src.pdf", "Outside selection 20", "Budget $501")
    events, uploads = [], []

    async def fetch(url, path):
        shutil.copyfile(src, path)

    async def callback(url, secret, payload):
        events.append(payload)

    async def upload(url, data, content_type):
        uploads.append(content_type)

    monkeypatch.setattr(main, "_download_to_file", fetch)
    monkeypatch.setattr(main, "_send_progress_callback", callback)
    monkeypatch.setattr(main, "_upload_bytes", upload)
    req = CompileRequest(document_id="demo", source_url="local", callback_url="local", page_range_start=2,
                         page_range_end=2, output_upload_urls={"pdf": "local"},
                         ast=DocumentAST(title="Expenses", blocks=[
                             ParagraphBlock(id="amount", page=2, runs=[TextRun(text="Budget $502")])]))
    resp = asyncio.run(main.compile_endpoint(req))
    assert resp.verified_zero_errors and uploads == ["application/pdf"]
    assert resp.delivery_audit.pages_compared == 1
    assert events[-1]["delivery_audit"] == resp.delivery_audit.model_dump()
    assert events[-1]["delivery_audit"]["findings"][0]["pages"] == [2]
    assert "501" not in str(events[-1]["delivery_audit"])
    req.source_sha256 = "0" * 64
    with pytest.raises(HTTPException):
        asyncio.run(main.compile_endpoint(req))
    assert events[-1]["event"] == "compile_failed" and events[-1]["error_code"] == "EXPORT_INTEGRITY"
    assert uploads == ["application/pdf"]
