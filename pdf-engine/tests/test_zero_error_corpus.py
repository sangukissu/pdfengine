from __future__ import annotations

import asyncio
import re
from html.parser import HTMLParser
from pathlib import Path

import pymupdf as fitz
import pytest
from PIL import Image, ImageDraw

from app.auditor import audit_pdf_file
from app.compiler_html import compile_wcag_html
from app.extractor import extract_pdf_to_ast
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.postprocess import apply_pdf_ua1_postprocess, build_and_verify_zero_error_pdf
from app.schemas import (
    CodeBlock,
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    MathBlock,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)
from app.verapdf_client import validate_pdf_ua1


def _run(coro):
    return asyncio.run(coro)


class _WcagHtmlInspector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.html_lang: str | None = None
        self.has_title = False
        self.has_main = False
        self.has_skip_link = False
        self.headings: list[int] = []
        self.imgs_missing_alt: int = 0
        self.tables_count: int = 0
        self.th_with_scope: int = 0
        self.math_aria_labels: int = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = dict(attrs)
        if tag == "html":
            self.html_lang = ad.get("lang")
        elif tag == "title":
            self.has_title = True
        elif tag == "main":
            self.has_main = True
        elif tag == "a" and ad.get("href") == "#main-content":
            self.has_skip_link = True
        elif re.match(r"^h[1-6]$", tag):
            self.headings.append(int(tag[1]))
        elif tag == "img":
            if not (ad.get("alt") or "").strip():
                self.imgs_missing_alt += 1
        elif tag == "table":
            self.tables_count += 1
        elif tag == "th" and ad.get("scope") in ("col", "row"):
            self.th_with_scope += 1
        elif ad.get("role") == "math" and (ad.get("aria-label") or "").strip():
            self.math_aria_labels += 1


def _assert_wcag_html_valid(html_text: str, expect_table: bool = False, expect_math: bool = False) -> None:
    insp = _WcagHtmlInspector()
    insp.feed(html_text)
    assert insp.html_lang and len(insp.html_lang) >= 2, "Missing <html lang>"
    assert insp.has_title, "Missing <title>"
    assert insp.has_main, "Missing <main> landmark"
    assert insp.has_skip_link, "Missing skip-to-main-content link"
    assert insp.headings and insp.headings[0] == 1, f"Must start with H1, got {insp.headings}"
    assert insp.headings.count(1) == 1, f"Must have exactly one H1, got {insp.headings}"
    for prev, cur in zip(insp.headings, insp.headings[1:]):
        assert cur <= prev + 1, f"Skipped heading level in HTML: H{prev} -> H{cur}"
    assert insp.imgs_missing_alt == 0, "Found <img> without alt text"
    if expect_table:
        assert insp.tables_count >= 1 and insp.th_with_scope >= 1, "Table missing <th scope>"
    if expect_math:
        assert insp.math_aria_labels >= 1, "Math missing role=math aria-label"


def _make_sample_chart_png(path: Path) -> Path:
    img = Image.new("RGB", (600, 320), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 580, 300], outline=(30, 41, 59), width=3)
    draw.rectangle([80, 180, 160, 270], fill=(29, 78, 216))
    draw.rectangle([220, 120, 300, 270], fill=(15, 118, 110))
    draw.rectangle([360, 70, 440, 270], fill=(180, 83, 9))
    draw.text((80, 35), "Quarterly Compliance Progress (2026-2027)", fill=(15, 23, 42))
    img.save(path, format="PNG")
    return path


def _make_untagged_scanned_pdf(path: Path) -> Path:
    img = Image.new("RGB", (1200, 1600), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((80, 80), "HIST 201: Modern World History Syllabus (Scanned Copy)", fill=(0, 0, 0))
    draw.text((80, 160), "Instructor: Dr. Jane Doe | Fall 2026", fill=(0, 0, 0))
    scan_png = path.with_suffix(".png")
    img.save(scan_png, format="PNG")

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_image(page.rect, filename=str(scan_png))
    doc.save(path)
    doc.close()
    scan_png.unlink(missing_ok=True)
    return path


def _make_acroform_pdf(path: Path) -> Path:
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 72), "Municipal Permit Application Form", fontsize=16)
    page.insert_text((72, 110), "Applicant Full Name:", fontsize=11)
    widget = fitz.Widget()
    widget.field_name = "applicant_name"
    widget.field_type = fitz.PDF_WIDGET_TYPE_TEXT
    widget.rect = fitz.Rect(200, 96, 450, 120)
    page.add_widget(widget)
    doc.save(path)
    doc.close()
    return path


def _make_digital_multicolumn_pdf(path: Path, chart_png: Path) -> Path:
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((50, 60), "City Accessibility Readiness Report 2027", fontsize=18)
    left_col = (
        "Under the United States Department of Justice ADA Title II rule, public entities "
        "serving populations of fifty thousand or more must conform to WCAG 2.1 Level AA "
        "by April 26, 2027. Public documents including agendas, reports, and syllabi require "
        "structured headings, table headers, and alternative text."
    )
    right_col = (
        "Departments that convert legacy PDF archives into semantic HTML and PDF/UA-1 "
        "tagged documents eliminate screen-reader barriers while avoiding manual Acrobat "
        "remediation costs of five to twenty-five dollars per page."
    )
    page.insert_textbox(fitz.Rect(50, 95, 290, 320), left_col, fontsize=11)
    page.insert_textbox(fitz.Rect(315, 95, 560, 320), right_col, fontsize=11)
    page.insert_image(fitz.Rect(70, 350, 520, 580), filename=str(chart_png))
    doc.save(path)
    doc.close()
    return path


def test_01_scanned_pdf_audit_and_zero_error_rebuild(tmp_path: Path) -> None:
    scanned = _make_untagged_scanned_pdf(tmp_path / "scanned-syllabus.pdf")
    audit = _run(audit_pdf_file(scanned))

    assert audit.is_scanned is True
    assert audit.verapdf.is_compliant is False
    assert audit.verapdf.failed_checks > 0
    assert any(c.key == "not_scanned" and not c.passed for c in audit.canvas_ally_checks)
    assert any(w.code == "SCANNED_PDF" for w in audit.warnings)

    ast = DocumentAST(
        title="HIST 201: Modern World History Syllabus",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Course Overview"),
            ParagraphBlock(
                id="p1",
                runs=[TextRun(text="Instructor: Dr. Jane Doe. Office Hours: Tuesdays 2-4 PM.")],
            ),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Failed rules: {vp.failed_rules}"
    assert vp.failed_checks == 0, f"Failed checks: {vp.failed_checks} | {vp.failed_rules}"
    assert repair_used is False

    html_doc, _ = compile_wcag_html(ast)
    _assert_wcag_html_valid(html_doc)


def test_02_digital_extraction_and_word_recall_zero_errors(tmp_path: Path) -> None:
    chart = _make_sample_chart_png(tmp_path / "chart.png")
    src = _make_digital_multicolumn_pdf(tmp_path / "report.pdf", chart)

    ast, min_recall, figs_count = _run(extract_pdf_to_ast(src, tmp_path, filename="report.pdf"))
    assert min_recall is not None and min_recall >= 0.95, f"Word recall too low: {min_recall}"
    assert figs_count >= 1, "Expected embedded chart figure to be cropped"

    fig_map = {
        b.id: Path(b.local_path)
        for b in ast.blocks
        if isinstance(b, FigureBlock) and b.local_path
    }
    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path, figure_local_paths=fig_map))
    assert vp.is_compliant is True, f"Failed rules: {vp.failed_rules}"
    assert vp.failed_checks == 0
    html_doc, _ = compile_wcag_html(ast, figure_local_paths=fig_map)
    _assert_wcag_html_valid(html_doc)


def test_03_complex_table_with_colspan_rowspan_and_ragged_rows(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Department Budget & Grading Table",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Quarterly Allocation"),
            TableBlock(
                id="t1",
                caption="Table 1: FY2027 Accessibility Budget Breakdown",
                header_rows=2,
                has_row_headers=True,
                rows=[
                    [
                        TableCell(text="Department", rowspan=2),
                        TableCell(text="Budget Allocation (USD)", colspan=2),
                    ],
                    [
                        TableCell(text="Q1-Q2"),
                        TableCell(text="Q3-Q4"),
                    ],
                    [
                        TableCell(text="Academic Affairs"),
                        TableCell(text="$12,500"),
                        TableCell(text="$14,000"),
                    ],
                    # Intentionally ragged row to verify normalizer regularity
                    [
                        TableCell(text="Public Works"),
                        TableCell(text="$8,200"),
                    ],
                ],
            ),
        ],
    )
    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Table PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    html_doc, _ = compile_wcag_html(ast)
    _assert_wcag_html_valid(html_doc, expect_table=True)


def test_04_figures_with_alt_text_and_decorative_filtering(tmp_path: Path) -> None:
    chart = _make_sample_chart_png(tmp_path / "quarterly.png")
    ast = DocumentAST(
        title="Visual Accessibility Report",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Compliance Trends"),
            FigureBlock(
                id="fig-1",
                local_path=str(chart),
                alt_text="Bar chart showing quarterly ADA Title II compliance rising from 35 percent in Q1 to 92 percent in Q3.",
                caption="Figure 1: Quarterly compliance progress.",
                is_decorative=False,
            ),
            FigureBlock(
                id="fig-decor",
                local_path=str(chart),
                alt_text="",
                is_decorative=True,
            ),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(
        build_and_verify_zero_error_pdf(ast, tmp_path, figure_local_paths={"fig-1": chart})
    )
    assert vp.is_compliant is True, f"Figure PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    assert repair_used is False
    html_doc, _ = compile_wcag_html(ast, figure_local_paths={"fig-1": chart})
    _assert_wcag_html_valid(html_doc)


def test_05_stem_math_equations_and_adjacent_lists(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="PHYS 102 Thermodynamics & Calculus Worksheet",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Key Formulas"),
            ListBlock(
                id="l1",
                ordered=True,
                items=[
                    [TextRun(text="Review the quadratic formula below before Lab 3.")],
                    [TextRun(text="Verify matrix determinant bounds for system stability.")],
                ],
            ),
            MathBlock(
                id="m1",
                latex=r"x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}",
                spoken_alt="x equals negative b plus or minus the square root of b squared minus 4 a c, divided by 2 a",
            ),
            MathBlock(
                id="m2",
                latex=r"\begin{pmatrix} a & b \\ c & d \end{pmatrix}",
                spoken_alt="2 by 2 matrix with top row a, b and bottom row c, d",
            ),
            ListBlock(
                id="l2",
                ordered=False,
                items=[
                    [TextRun(text="Show all intermediate derivatives.")],
                ],
            ),
        ],
    )
    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"STEM Math PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    html_doc, _ = compile_wcag_html(ast)
    _assert_wcag_html_valid(html_doc, expect_math=True)


def test_06_hyperlinks_tabs_fix_and_typst_special_char_escaping(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Municipal Agenda #42: $100k Budget & Special Characters [Draft]",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Resources & Links (*Important*)"),
            ParagraphBlock(
                id="p1",
                runs=[
                    TextRun(text="Read the DOJ rule at "),
                    TextRun(text="ADA.gov Title II Portal", href="https://www.ada.gov/resources/2024-03-08-web-rule/"),
                    TextRun(text=" or email "),
                    TextRun(text="clerk@city.gov", href="mailto:clerk@city.gov"),
                    TextRun(text=" with budget codes #104, $500_total, <draft>, @all, [A/B], ~approx, `raw`, and \\backslash."),
                ],
            ),
            QuoteBlock(
                id="q1",
                runs=[TextRun(text="Public comment closes at 5:00 PM — all residents are welcome.", italic=True)],
            ),
            CodeBlock(
                id="c1",
                language="bash",
                code='curl -X GET "https://example.gov/api?id=1#top" # test $VAR',
            ),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Links/escaping PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    assert repair_used is False
    html_doc, canvas_html = compile_wcag_html(ast)
    _assert_wcag_html_valid(html_doc)
    assert "ADA.gov Title II Portal" in canvas_html


def test_07_rich_lists_with_inline_formatting_and_links(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Student Onboarding Checklist",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Required Steps"),
            ListBlock(
                id="l1",
                ordered=True,
                items=[
                    [
                        TextRun(text="Log into ", bold=False),
                        TextRun(text="Canvas LMS", bold=True, href="https://canvas.instructure.com"),
                        TextRun(text=" and check "),
                        TextRun(text="Syllabus.pdf", code=True),
                        TextRun(text="."),
                    ],
                    [
                        TextRun(text="Submit accommodation forms ", italic=True),
                        TextRun(text="before Friday 5 PM", bold=True),
                        TextRun(text="."),
                    ],
                ],
            ),
            ListBlock(
                id="l2",
                ordered=False,
                items=[
                    [TextRun(text="Screen readers supported: NVDA, JAWS, VoiceOver.")],
                    [TextRun(text="Contrast ratio exceeds WCAG 2.1 AA 4.5:1 minimum.")],
                ],
            ),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Lists PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    assert repair_used is False


def test_08_multilingual_utf8_accents_and_language_tag(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Guía de Accesibilidad Digital — Comunicación Pública",
        lang="es",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Introducción y Requisitos Legales"),
            ParagraphBlock(
                id="p1",
                runs=[
                    TextRun(
                        text="Los documentos públicos en español, français (éducation, façade, œuvre) y Deutsch (Straße, Überprüfung) deben cumplir con ISO 14289-1."
                    )
                ],
            ),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Multilingual PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    assert repair_used is False
    html_doc, _ = compile_wcag_html(ast)
    assert '<html lang="es">' in html_doc
    _assert_wcag_html_valid(html_doc)


def test_09_dirty_heading_hierarchy_and_empty_blocks_normalized(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="   ",  # Blank title -> fallback to source_filename
        source_filename="Board_Minutes_Nov_2026.pdf",
        lang="invalid lang!!!",  # Bad lang -> fallback to "en"
        blocks=[
            HeadingBlock(id="h-empty", level=1, text="   "),
            HeadingBlock(id="h-dup", level=1, text="Board Minutes Nov 2026"),
            HeadingBlock(id="h-skip-1", level=5, text="Call to Order"),
            HeadingBlock(id="h-skip-2", level=6, text="Roll Call Details"),
            ParagraphBlock(id="p-empty", runs=[TextRun(text="   ")]),
            ParagraphBlock(id="p-real", runs=[TextRun(text="All five board members were present.")]),
        ],
    )
    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True, f"Dirty headings PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    assert repair_used is False
    html_doc, _ = compile_wcag_html(ast)
    _assert_wcag_html_valid(html_doc)


def test_10_acroform_detection_and_interactive_form_pdf_zero_errors(tmp_path: Path) -> None:
    form_pdf = _make_acroform_pdf(tmp_path / "permit-form.pdf")
    audit = _run(audit_pdf_file(form_pdf))
    assert audit.is_form_pdf is True
    assert any(w.code == "INTERACTIVE_FORM" for w in audit.warnings)

    # Compile a full interactive AcroForm PDF/UA-1 form and verify 0 veraPDF + 0 PAC/WCAG errors.
    ast = DocumentAST(
        title="Municipal Permit Application (Accessible Edition)",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Applicant Information"),
            FormFieldBlock(id="f1", field_name="applicant_name", label="Full Legal Name", field_type="text", required=True),
            FormFieldBlock(id="f2", field_name="agree", label="I certify that this information is accurate", field_type="checkbox", required=True),
            FormFieldBlock(id="f3", field_name="permit_type", label="Permit Type", field_type="radio", options=["Residential", "Commercial"]),
            FormFieldBlock(id="f4", field_name="district", label="District", field_type="select", options=["North", "South", "East"]),
            FormFieldBlock(id="f5", field_name="notes", label="Project Description", field_type="textarea"),
        ],
    )
    out_dir = tmp_path / "out"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_pdf, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, out_dir))
    assert vp.is_compliant is True, f"Interactive AcroForm PDF/UA failed: {vp.failed_rules}"
    assert vp.failed_checks == 0
    pac = audit_and_heal_pac_wcag_pdf(out_pdf, heal=False)
    assert pac.is_clean, f"Interactive AcroForm PAC issues: {pac.issues}"
    assert pac.stats["widgets"] >= 6
