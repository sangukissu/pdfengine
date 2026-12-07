"""
Rigorous Real-PDF + Synthetic Compliance Test Suite covering PAC 2026, WCAG 2.1/2.2 AA,
NVDA/JAWS/VoiceOver screen-reader structure, multi-column reading order, complex tables,
interactive PDF/UA-1 AcroForm widgets, internal links, fill-in blanks, language of parts,
and Tier-3 binary-search URL isolation.
"""

from __future__ import annotations

import asyncio
import re
from pathlib import Path
from typing import Any

import pikepdf
import pymupdf as fitz
import pytest

from app import extractor, postprocess
from app.column_layout import (
    COLUMN_INVERSION_THRESHOLD,
    compute_column_inversion_rate,
    detect_native_column_zones,
    sort_page_dict_blocks_by_columns,
)
from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.compiler_typst import generate_typst_source
from app.extractor import RawPageBlock, RawPageExtraction, RawTextRun, extract_pdf_to_ast
from app.normalizer import normalize_ast
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import (
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
    VeraPdfFailedRule,
    VeraPdfSummary,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
SAMPLE_DIR = REPO_ROOT / "sample-pdfs"
WILD_DIR = REPO_ROOT / "wild-test-pdfs"


def _run(coro):
    return asyncio.run(coro)


def _walk_struct_elements(node: Any, out: list[pikepdf.Dictionary]) -> None:
    if isinstance(node, pikepdf.Dictionary):
        if "/S" in node:
            out.append(node)
        k = node.get("/K")
        if k is not None:
            _walk_struct_elements(k, out)
    elif isinstance(node, pikepdf.Array):
        for item in node:
            _walk_struct_elements(item, out)


# ==============================================================================
# 1. MULTI-COLUMN READING-ORDER DETECTION & CROPPED-ZONE RECOVERY GATE (REAL PDFs)
# ==============================================================================


def test_multicolumn_detection_real_pdfs_and_zero_false_positives() -> None:
    multi_targets = [
        (SAMPLE_DIR / "02-multicolumn-report-with-chart.pdf", 0),
        (WILD_DIR / "16_arxiv_resnet_1512_03385.pdf", 0),
        (WILD_DIR / "17_arxiv_ligo_1602_03837.pdf", 0),
    ]
    for pdf_path, page_idx in multi_targets:
        if not pdf_path.exists():
            pytest.skip(f"Missing fixture: {pdf_path}")
        with fitz.open(str(pdf_path)) as doc:
            page = doc[page_idx]
            layout = detect_native_column_zones(page)
            assert layout is not None, f"Expected multi-column detection on {pdf_path.name} p{page_idx + 1}"
            assert layout.num_columns >= 2
            assert len(layout.zones) >= 2

            # Clean column-major blocks must score ~0.0 inversion
            good_blocks = [
                ParagraphBlock(id=f"g{i}", page=page_idx + 1, runs=[TextRun(text=" ".join(z.words))])
                for i, z in enumerate(layout.zones)
                if z.words
            ]
            good_inv = compute_column_inversion_rate(layout, good_blocks)
            assert good_inv <= COLUMN_INVERSION_THRESHOLD, f"{pdf_path.name}: good order scored {good_inv}"

            # Interleaved row-by-row chunks across Column 0 and Column 1 must score well above threshold
            col0 = [z for z in layout.zones if z.kind == "column" and z.col_index == 0]
            col1 = [z for z in layout.zones if z.kind == "column" and z.col_index == 1]
            assert col0 and col1
            w0, w1 = list(col0[0].words), list(col1[0].words)
            interleaved: list[str] = []
            step = 8
            for k in range(0, max(len(w0), len(w1)), step):
                interleaved.extend(w0[k : k + step])
                interleaved.extend(w1[k : k + step])
            bad_blocks = [ParagraphBlock(id="bad", page=page_idx + 1, runs=[TextRun(text=" ".join(interleaved))])]
            bad_inv = compute_column_inversion_rate(layout, bad_blocks)
            assert bad_inv > 0.25, f"{pdf_path.name}: scrambled order only scored {bad_inv}"

    # Zero false positives on single-column / table / form PDFs
    single_targets = [
        (WILD_DIR / "01_syllabus_sfasu_biol2361.pdf", 0),
        (WILD_DIR / "07_budget_longbeach_fy27.pdf", 0),
        (WILD_DIR / "13_form_uscourts_ao88_acroform.pdf", 0),
    ]
    for pdf_path, page_idx in single_targets:
        if not pdf_path.exists():
            continue
        with fitz.open(str(pdf_path)) as doc:
            layout = detect_native_column_zones(doc[page_idx])
            assert layout is None, f"False positive multi-column detection on {pdf_path.name} p{page_idx + 1}"


def test_multicolumn_inversion_gate_triggers_zone_crop_recovery(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    resnet_pdf = WILD_DIR / "16_arxiv_resnet_1512_03385.pdf"
    if not resnet_pdf.exists():
        pytest.skip("Missing wild-test-pdfs/16_arxiv_resnet_1512_03385.pdf")

    with fitz.open(str(resnet_pdf)) as doc:
        p1 = doc[0]
        layout = detect_native_column_zones(p1)
        assert layout is not None

    col0_words = [w for z in layout.zones if z.kind == "column" and z.col_index == 0 for w in z.words]
    col1_words = [w for z in layout.zones if z.kind == "column" and z.col_index == 1 for w in z.words]
    spanning_words = [w for z in layout.zones if z.kind == "spanning" for w in z.words]

    # Build a deliberately scrambled Pass-1 response that keeps 100% word recall (defeating bag-of-words!)
    scrambled: list[str] = list(spanning_words)
    step = 7
    for i in range(0, max(len(col0_words), len(col1_words)), step):
        scrambled.extend(col0_words[i : i + step])
        scrambled.extend(col1_words[i : i + step])

    calls: list[dict[str, Any]] = []

    async def _fake_gemini_page(
        client: Any,
        model: str,
        page_num: int,
        png_bytes: bytes,
        native_text: str | None,
        native_links: list[tuple[str, str]],
        **kwargs: Any,
    ) -> RawPageExtraction:
        num_cols = int(kwargs.get("num_text_columns", 1) or 1)
        calls.append({"page": page_num, "num_cols": num_cols, "native_len": len(native_text or "")})
        if num_cols >= 2:
            # Pass 1: return 100%-recall row-scrambled text across columns!
            return RawPageExtraction(
                detected_title="Deep Residual Learning for Image Recognition",
                detected_lang="en",
                blocks=[RawPageBlock(type="paragraph", runs=[RawTextRun(text=" ".join(scrambled))])],
            )
        # Zone re-extraction pass: return the clean clipped zone native text verbatim
        txt = (native_text or "").strip() or "Zone content"
        return RawPageExtraction(
            detected_title=None,
            detected_lang="en",
            blocks=[RawPageBlock(type="paragraph", runs=[RawTextRun(text=txt)])],
        )

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key=None: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", _fake_gemini_page)

    ast, _min_rec, _figs = _run(
        extract_pdf_to_ast(
            resnet_pdf,
            work_dir=tmp_path,
            filename="16_arxiv_resnet_1512_03385.pdf",
            page_range_start=1,
            page_range_end=1,
        )
    )

    # Pass 1 saw num_cols=2, triggered inversion gate, and called Gemini for each cropped zone (num_cols=1)
    assert any(c["num_cols"] >= 2 for c in calls), "Pass 1 should have received multi-column hint"
    zone_calls = [c for c in calls if c["num_cols"] == 1]
    assert len(zone_calls) >= 2, f"Expected cropped zone re-extraction calls, got {calls}"

    final_inv = compute_column_inversion_rate(layout, ast.blocks)
    assert final_inv <= COLUMN_INVERSION_THRESHOLD, f"Recovered reading order still inverted: {final_inv}"


# ==============================================================================
# 2. TABLES: FORM-PROMPT CONVERSION, >= 1 <TD> INVARIANT, H43 ID/HEADERS, FLATTEN_SPANS
# ==============================================================================


def test_degenerate_form_prompt_table_converts_to_form_fields_and_nonform_table_has_td(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="AO 88 Subpoena Form Box Test",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Appearance Details"),
            # Exact AO 88 pattern that previously produced /TH=3 /TD=0!
            TableBlock(
                id="t_formbox",
                header_rows=2,
                rows=[
                    [
                        TableCell(text="Place:", is_header=True),
                        TableCell(text="Courtroom No.:", is_header=True),
                    ],
                    [
                        TableCell(text="Date and Time:", is_header=True, colspan=2),
                    ],
                ],
            ),
            # Non-form table whose header_rows accidentally equals len(rows)
            TableBlock(
                id="t_allheader",
                header_rows=2,
                rows=[
                    [TableCell(text="Department", is_header=True), TableCell(text="Budget", is_header=True)],
                    [TableCell(text="Parks & Recreation", is_header=True), TableCell(text="$1,420,000", is_header=True)],
                ],
            ),
        ],
    )
    norm = normalize_ast(ast)

    # 1. t_formbox must become 3 FormFieldBlocks!
    form_fields = [b for b in norm.blocks if isinstance(b, FormFieldBlock)]
    labels = [f.label for f in form_fields]
    assert "Place" in labels and "Courtroom No." in labels and "Date and Time" in labels

    # 2. t_allheader must have header_rows clamped to 1 and >= 1 non-header data cell
    tables = [b for b in norm.blocks if isinstance(b, TableBlock)]
    assert len(tables) == 1
    assert tables[0].header_rows == 1
    assert any(not c.is_header for c in tables[0].rows[1])

    # 3. Compile to PDF/UA-1 + PAC/WCAG check -> 0 errors, real interactive widgets + valid table
    pdf_path, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0, f"veraPDF failed: {vp.failed_rules}"
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"
    assert pac.widgets_count >= 3
    assert pac.tables_count == 1


def test_complex_multilevel_merged_table_h43_html_pdf_and_flatten_spans(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="FY2026 Quarterly Revenue by Region",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Regional Breakdown"),
            TableBlock(
                id="t_complex",
                caption="Quarterly revenue ($M) by fiscal year and region.",
                header_rows=2,
                rows=[
                    [
                        TableCell(text="Region", is_header=True, rowspan=2),
                        TableCell(text="FY2025", is_header=True, colspan=2),
                        TableCell(text="FY2026", is_header=True, colspan=2),
                    ],
                    [
                        TableCell(text="Q1", is_header=True),
                        TableCell(text="Q2", is_header=True),
                        TableCell(text="Q1", is_header=True),
                        TableCell(text="Q2", is_header=True),
                    ],
                    [
                        TableCell(text="North", is_header=True),
                        TableCell(text="12.4"),
                        TableCell(text="13.1"),
                        TableCell(text="14.2"),
                        TableCell(text="15.0"),
                    ],
                    [
                        TableCell(text="South", is_header=True),
                        TableCell(text="9.8"),
                        TableCell(text="10.2"),
                        TableCell(text="11.5"),
                        TableCell(text="12.1"),
                    ],
                ],
            ),
        ],
    )

    # HTML must wire W3C H43 explicit id + headers on complex merged table
    html_doc, _ = compile_wcag_html(ast)
    assert 'id="t1-h-0-1"' in html_doc
    assert 'headers="' in html_doc
    # Check a data cell references its parent group header, sub-header, and row header
    assert re.search(r'<td[^>]+headers="[^"]*t1-h-0-1[^"]*t1-h-1-1[^"]*t1-h-2-0[^"]*"', html_doc)

    # PDF must pass veraPDF ua1 AND PAC/WCAG checks with valid /TH /TD structure
    pdf_path, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0, f"veraPDF failed: {vp.failed_rules}"
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"
    assert pac.tables_count == 1

    # Non-destructive flatten_table_spans must propagate parent group header labels across all spanned cols
    flat = normalize_ast(ast, flatten_table_spans=True)
    flat_tbl = next(b for b in flat.blocks if isinstance(b, TableBlock))
    row0_texts = [c.text for c in flat_tbl.rows[0]]
    row1_texts = [c.text for c in flat_tbl.rows[1]]
    assert row0_texts.count("FY2025") == 2, f"Expected FY2025 propagated across both cols, got {row0_texts}"
    assert row0_texts.count("FY2026") == 2, f"Expected FY2026 propagated across both cols, got {row0_texts}"
    assert row1_texts[1:] == ["Q1", "Q2", "Q1", "Q2"]


# ==============================================================================
# 3. INTERACTIVE PDF/UA-1 ACROFORM WIDGETS (SYNTHETIC ALL-TYPES + REAL FORMS)
# ==============================================================================


def test_interactive_acroform_widgets_all_types_verapdf_and_pac_clean(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Comprehensive Accessible Form Verification",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Applicant Details"),
            ParagraphBlock(
                id="p_intro",
                runs=[TextRun(text="Complete all required fields for the __________ District of __________.")],
            ),
            FormFieldBlock(id="f_text", field_name="full_name", label="Full Name", field_type="text", required=True),
            FormFieldBlock(
                id="f_date",
                field_name="filing_date",
                label="Filing Date",
                field_type="date",
                help_text="Format: YYYY-MM-DD",
            ),
            FormFieldBlock(
                id="f_single_chk",
                field_name="sworn_statement",
                label="I declare under penalty of perjury that this is true",
                field_type="checkbox",
                required=True,
            ),
            FormFieldBlock(
                id="f_multi_chk",
                field_name="delivery_methods",
                label="Notification Preferences",
                field_type="checkbox",
                options=["Email", "Certified Mail", "SMS"],
            ),
            FormFieldBlock(
                id="f_radio",
                field_name="hearing_type",
                label="Hearing Format",
                field_type="radio",
                options=["In Person", "Video Conference"],
            ),
            FormFieldBlock(
                id="f_select",
                field_name="county",
                label="County",
                field_type="select",
                options=["Alameda", "Contra Costa", "San Francisco"],
            ),
            FormFieldBlock(
                id="f_textarea",
                field_name="statement",
                label="Detailed Statement",
                field_type="textarea",
            ),
            FormFieldBlock(
                id="f_sig",
                field_name="applicant_sig",
                label="Signature",
                field_type="signature",
                required=True,
            ),
        ],
    )

    pdf_path, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0, f"veraPDF failed: {vp.failed_rules}"
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"
    # 1 text + 1 date + 1 single chk + 3 multi chk + 2 radio kids + 1 select + 1 textarea + 1 sig = 11 widgets!
    assert pac.widgets_count >= 11, f"Expected >= 11 interactive widgets, got {pac.widgets_count}"

    # Deep pikepdf inspection: AcroForm /DR embedded TrueType font, /TU, /AP, /F&4, /Form->/OBJR, /Tabs /S
    with pikepdf.open(str(pdf_path)) as pdf:
        acro = pdf.Root.get("/AcroForm")
        assert acro is not None, "Missing /AcroForm dictionary"
        assert not bool(acro.get("/NeedAppearances", False)), "/NeedAppearances must not be True"
        dr_fonts = acro.get("/DR", {}).get("/Font", {})
        assert len(dr_fonts) >= 1, "Missing /AcroForm /DR /Font"
        has_embedded_ttf = False
        for _fname, fobj in dr_fonts.items():
            fd = fobj.get("/FontDescriptor")
            if fd is not None and ("/FontFile2" in fd or "/FontFile3" in fd):
                has_embedded_ttf = True
        assert has_embedded_ttf, "/AcroForm /DR /Font must embed TrueType font bytes"

        for page in pdf.pages:
            assert str(page.get("/Tabs")) == "/S", "Every page must set /Tabs /S"

        elems: list[pikepdf.Dictionary] = []
        _walk_struct_elements(pdf.Root.get("/StructTreeRoot"), elems)
        form_tags = [e for e in elems if str(e.get("/S")) == "/Form"]
        assert len(form_tags) >= 11, f"Expected >= 11 <Form> structure elements, got {len(form_tags)}"

    # PyMuPDF text check: zero A11YFLD marker leakage, zero raw ____ runs
    with fitz.open(str(pdf_path)) as fdoc:
        full_text = "\n".join(p.get_text("text") for p in fdoc)
        assert "A11YFLD" not in full_text, "Invisible A11YFLD marker leaked into PDF text!"
        assert "____" not in full_text, "Raw underscore fill-in blanks leaked into PDF prose!"

    # Script-free HTML & Web Form checks
    html_doc, _ = compile_wcag_html(ast)
    assert 'role="img" aria-label="blank"' in html_doc
    assert "____" not in html_doc
    wf_html = compile_accessible_web_form(ast)
    assert "<script" not in wf_html.lower()
    assert "<fieldset>" in wf_html
    assert 'aria-label="Judicial district"' in wf_html
    assert 'aria-label="For the District of"' in wf_html
    assert "Complete all required fields" in wf_html
    assert "____" not in wf_html


def test_real_government_acroform_pdfs_end_to_end(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Run offline deterministic extraction on real government form PDFs (no network call needed)
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")

    targets = [
        SAMPLE_DIR / "03-acroform-permit.pdf",
        WILD_DIR / "13_form_uscourts_ao88_acroform.pdf",
    ]
    for src_pdf in targets:
        if not src_pdf.exists():
            continue
        work = tmp_path / src_pdf.stem
        work.mkdir(parents=True, exist_ok=True)
        ast, _rec, _figs = _run(extract_pdf_to_ast(src_pdf, work_dir=work, filename=src_pdf.name))
        out_pdf, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(ast, work))
        assert vp.is_compliant and vp.failed_checks == 0, f"{src_pdf.name} veraPDF failed: {vp.failed_rules}"
        pac = audit_and_heal_pac_wcag_pdf(out_pdf, heal=False)
        assert pac.is_clean, f"{src_pdf.name} PAC issues: {pac.issues}"
        assert pac.widgets_count >= 1, f"{src_pdf.name} expected interactive widgets, got 0"


# ==============================================================================
# 4. BLOCKQUOTE, INTERNAL #PAGE-N LINKS, LANGUAGE OF PARTS, ALT-TEXT HYGIENE, TIER-3 BINARY SEARCH
# ==============================================================================


def test_blockquote_internal_links_lang_of_parts_and_alt_hygiene(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Semantic Accessibility Verification Suite",
        lang="en",
        has_toc=True,
        blocks=[
            HeadingBlock(id="h1", level=2, text="Overview", page=1),
            ParagraphBlock(
                id="p1",
                page=1,
                runs=[
                    TextRun(text="Jump directly to "),
                    TextRun(text="Appendix on page 2", href="#page-2"),
                    TextRun(text=" or visit "),
                    TextRun(text="https://www.w3.org/WAI/standards-guidelines/wcag/", href="https://www.w3.org/WAI/standards-guidelines/wcag/"),
                    TextRun(text=". Broken jump: "),
                    TextRun(text="missing page 99", href="#page-99"),
                    TextRun(text=". French phrase: "),
                    TextRun(text="liberté, égalité, fraternité", lang="fr"),
                    TextRun(text=". Greek phrase: "),
                    TextRun(text="δημοκρατία"),
                    TextRun(text=". Short math variable: "),
                    TextRun(text="α + β = γ"),
                ],
            ),
            QuoteBlock(
                id="q1",
                page=1,
                runs=[TextRun(text="The power of the Web is in its universality.")],
                attribution="Tim Berners-Lee",
            ),
            FigureBlock(
                id="fig_bad_prefix",
                page=1,
                alt_text="Image of annual revenue chart showing 12% growth.",
                caption="Figure 1: Annual Revenue",
            ),
            FigureBlock(
                id="fig_generic",
                page=1,
                alt_text="chart_01.png",
                caption="Figure 2: Monthly trend",
            ),
            HeadingBlock(id="h2", level=2, text="Appendix", page=2),
            ParagraphBlock(
                id="p2",
                page=2,
                runs=[TextRun(text="Destination content on page 2.")],
            ),
        ],
    )

    norm = normalize_ast(ast)

    # 1. Alt-text hygiene
    f_prefix = next(b for b in norm.blocks if isinstance(b, FigureBlock) and b.id == "fig_bad_prefix")
    assert not f_prefix.alt_text.lower().startswith("image of")
    assert "annual revenue chart" in f_prefix.alt_text.lower()

    f_generic = next(b for b in norm.blocks if isinstance(b, FigureBlock) and b.id == "fig_generic")
    assert f_generic.needs_human_alt_review is True

    # 2. WCAG 3.1.2 foreign script detection: >= 6 Greek letters gets lang="el"; short math "α + β = γ" does NOT!
    p1 = next(b for b in norm.blocks if isinstance(b, ParagraphBlock) and b.id == "p1")
    greek_run = next(r for r in p1.runs if "δημοκρατία" in r.text)
    math_run = next(r for r in p1.runs if "α + β" in r.text)
    assert greek_run.lang == "el"
    assert math_run.lang is None

    # 3. HTML output: page anchors, valid #page-2 link, unwrapped #page-99, lang attributes, blockquote
    html_doc, _ = compile_wcag_html(norm)
    assert 'id="page-2"' in html_doc
    assert 'href="#page-2"' in html_doc
    assert 'href="#page-99"' not in html_doc
    assert 'lang="fr"' in html_doc
    assert 'lang="el"' in html_doc
    assert "<blockquote>" in html_doc

    # 4. Typst + PDF output: /BlockQuote tag, internal #page-2 destination link, enriched bare-URL /Contents, veraPDF + PAC clean
    typ_src = generate_typst_source(norm, work_dir=tmp_path)
    assert "<page-2>" in typ_src
    assert "#link(<page-2>)" in typ_src
    assert "#link(<page-99>)" not in typ_src
    assert "#quote(block: true)" in typ_src
    assert 'lang: "fr"' in typ_src

    pdf_path, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0, f"veraPDF failed: {vp.failed_rules}"
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"
    assert pac.blockquotes_count == 1, f"Expected 1 /BlockQuote struct element, got {pac.blockquotes_count}"

    with fitz.open(str(pdf_path)) as fdoc:
        all_links = [lk for page in fdoc for lk in (page.get_links() or [])]
        assert any(lk.get("uri") for lk in all_links), "Expected external URI link"
        assert any(
            lk.get("page") is not None or lk.get("nameddest") for lk in all_links
        ), f"Expected internal #page-2 destination link, got {all_links}"


def test_tier3_binary_search_isolates_only_bad_url(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    good_urls = [
        "https://example.org/one",
        "https://example.org/two",
        "https://example.org/three",
    ]
    bad_url = "https://bad.example.org/broken-annot"
    ast = DocumentAST(
        title="Binary Search Link Isolation Test",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="References"),
            ParagraphBlock(
                id="p1",
                runs=[
                    TextRun(text="Link 1", href=good_urls[0]),
                    TextRun(text=", "),
                    TextRun(text="Broken Link", href=bad_url),
                    TextRun(text=", "),
                    TextRun(text="Link 2", href=good_urls[1]),
                ],
            ),
            ListBlock(
                id="l1",
                items=[ListItem(runs=[TextRun(text="Link 3", href=good_urls[2])])],
            ),
        ],
    )

    final_stripped: list[set[str]] = []

    async def _fake_compile_and_validate(
        norm_ast: DocumentAST,
        work_dir: Path,
        figure_local_paths: Any,
        *,
        use_a11y_extras: bool,
        downgraded_math_ids: set[str],
        flatten_table_spans: bool,
        strip_urls: set[str] | None,
        strip_all_links: bool,
    ):
        pdf = work_dir / "accessible.pdf"
        pdf.write_bytes(b"%PDF-1.7\n%%EOF")
        stripped = set(strip_urls or set())
        final_stripped.append(stripped)
        if strip_all_links or bad_url in stripped:
            vp = VeraPdfSummary(is_compliant=True, passed_rules=100, failed_rules_count=0, passed_checks=200, failed_checks=0)
        else:
            vp = VeraPdfSummary(
                is_compliant=False,
                passed_rules=99,
                failed_rules_count=1,
                passed_checks=199,
                failed_checks=1,
                failed_rules=[
                    VeraPdfFailedRule(
                        specification="ISO 14289-1:2014",
                        clause="7.18.5",
                        test_number=1,
                        description="Link annotation missing Contents",
                        plain_english="Link annotation missing Contents",
                        failed_checks=1,
                    )
                ],
            )
        return pdf, vp, "// typ"

    monkeypatch.setattr(postprocess, "_compile_and_validate", _fake_compile_and_validate)

    _pdf, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0
    assert repair_used is True
    # Final accepted compile call must strip ONLY bad_url, preserving all 3 healthy URLs!
    assert final_stripped[-1] == {bad_url}, f"Expected only {bad_url} stripped, got {final_stripped[-1]}"
