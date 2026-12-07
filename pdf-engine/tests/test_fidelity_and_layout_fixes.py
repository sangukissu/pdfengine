from __future__ import annotations

import asyncio
from pathlib import Path

from PIL import Image

from app.compiler_html import compile_wcag_html
from app.compiler_typst import (
    _compute_figure_size_args_typst,
    _compute_figure_width_typst,
    generate_typst_source,
)
from app.normalizer import (
    compute_numeric_hallucinations,
    normalize_ast,
    strip_decorative_ascii_borders,
)
from app.postprocess import build_and_verify_zero_error_pdf
from app.preprocess import deduplicate_repeated_logos_and_stamps
from app.schemas import (
    DocumentAST,
    FigureBlock,
    HeadingBlock,
    ParagraphBlock,
    TableBlock,
    TableCell,
    TextRun,
)


def test_corner_stamp_and_thin_bar_auto_marked_decorative(tmp_path: Path) -> None:
    blocks = [
        # Bottom-left ERIC corner watermark on page 1 of a 13-page doc
        FigureBlock(
            id="p1-eric",
            page=1,
            bbox=[930.0, 15.0, 985.0, 105.0],
            alt_text="ERIC logo",
        ),
        # Thin black horizontal scanner line artifact
        FigureBlock(
            id="p3-bar",
            page=3,
            bbox=[620.0, 140.0, 635.0, 860.0],
            alt_text="Horizontal rule",
        ),
        # Genuine center cover illustration (large, centered)
        FigureBlock(
            id="p2-cover",
            page=2,
            bbox=[260.0, 180.0, 740.0, 820.0],
            alt_text="Illustration of community archive records",
        ),
        # Small Key Bank sponsor logo centered near bottom (NOT a corner stamp -> kept, sized proportionally)
        FigureBlock(
            id="p13-keybank",
            page=13,
            bbox=[855.0, 355.0, 905.0, 465.0],
            alt_text="Key Bank of New York logo",
        ),
    ]
    marked = deduplicate_repeated_logos_and_stamps(blocks, total_pages=13)
    assert marked == 2
    assert blocks[0].is_decorative is True  # ERIC corner stamp removed
    assert blocks[1].is_decorative is True  # Thin scanner bar removed
    assert blocks[2].is_decorative is False  # Cover illustration preserved
    assert blocks[3].is_decorative is False  # Sponsor logo preserved


def test_proportional_figure_width_prevents_logo_blowup(tmp_path: Path) -> None:
    small_logo_path = tmp_path / "keybank.png"
    Image.new("RGB", (130, 65), color=(255, 255, 255)).save(small_logo_path)

    large_chart_path = tmp_path / "chart.png"
    Image.new("RGB", (1400, 900), color=(240, 244, 248)).save(large_chart_path)

    small_fig = FigureBlock(
        id="p13-logo",
        page=13,
        bbox=[855.0, 355.0, 905.0, 465.0],  # 11% of page width
        alt_text="Key Bank logo",
    )
    large_fig = FigureBlock(
        id="p2-chart",
        page=2,
        bbox=[200.0, 80.0, 700.0, 920.0],  # 84% of page width
        alt_text="Revenue chart",
    )

    small_w = float(_compute_figure_width_typst(small_fig, small_logo_path).replace("in", ""))
    large_w = float(_compute_figure_width_typst(large_fig, large_chart_path).replace("in", ""))
    assert small_w <= 1.25, f"Tiny logo was stretched too wide: {small_w}in"
    assert large_w >= 5.5, f"Large chart was shrunk too small: {large_w}in"

    # Small landscape logo must NOT emit `height: 7.2in` (which forces a 7.2in empty vertical box in Typst)
    _, small_args = _compute_figure_size_args_typst(small_fig, small_logo_path)
    assert "height:" not in small_args, f"Small logo must size height tightly, got: {small_args}"

    # Tall portrait graphic exceeding max height MUST keep `height: 7.2in, fit: "contain"`
    tall_path = tmp_path / "tall_diagram.png"
    Image.new("RGB", (800, 2200), color=(240, 244, 248)).save(tall_path)
    tall_fig = FigureBlock(id="p4-tall", page=4, bbox=[50.0, 100.0, 950.0, 900.0], alt_text="Tall workflow")
    _, tall_args = _compute_figure_size_args_typst(tall_fig, tall_path)
    assert 'height: 7.2in, fit: "contain"' in tall_args


def test_ascii_border_stripping_and_numeric_hallucination_detector() -> None:
    edrs = (
        "*********************************************************************** "
        "* Reproductions supplied by EDRS are the best that can be made * "
        "* from the original document. * "
        "***********************************************************************"
    )
    cleaned = strip_decorative_ascii_borders(edrs)
    assert "****" not in cleaned
    assert "Reproductions supplied by EDRS are the best that can be made" in cleaned
    assert strip_decorative_ascii_borders("********************") == ""

    native = "Total FY2026 budget allocation is $14,250 across 12 departments."
    good_blocks = [ParagraphBlock(id="b1", page=1, runs=[TextRun(text=native)])]
    bad_blocks = [
        ParagraphBlock(
            id="b1",
            page=1,
            runs=[TextRun(text="Total FY2026 budget allocation is $14,520 across 12 departments.")],
        )
    ]
    assert compute_numeric_hallucinations(native, good_blocks) == []
    assert "$14,520" in compute_numeric_hallucinations(native, bad_blocks)


def test_key_value_table_no_repeat_header_and_no_duplicate_toc_zero_verapdf_errors(tmp_path: Path) -> None:
    kv_rows = [
        [TableCell(text="TITLE"), TableCell(text="Documenting Community Organizations.")],
        [TableCell(text="INSTITUTION"), TableCell(text="Central New York Library Resources Council, Syracuse.")],
        [TableCell(text="PUB DATE"), TableCell(text="93")],
        [TableCell(text="ABSTRACT"), TableCell(text="This booklet offers an introduction to keeping history. " * 25)],
    ]
    ast = DocumentAST(
        title="Documenting Community Organizations",
        lang="en",
        has_toc=True,
        blocks=[
            TableBlock(id="t1", page=1, header_rows=1, has_row_headers=False, rows=kv_rows),
            HeadingBlock(id="h1", page=2, level=2, text="Contents"),
            ParagraphBlock(
                id="p1",
                page=2,
                runs=[TextRun(text="***************************************")],
            ),
            HeadingBlock(id="h2", page=3, level=2, text="Introduction"),
            ParagraphBlock(
                id="p2",
                page=3,
                runs=[TextRun(text="Organizations document their heritage for future generations.")],
            ),
        ],
    )

    norm = normalize_ast(ast)
    tbl = next(b for b in norm.blocks if isinstance(b, TableBlock))
    assert tbl.header_rows == 0
    assert tbl.has_row_headers is True
    # Pure asterisk border paragraph must be stripped
    assert all("****" not in "".join(r.text for r in b.runs) for b in norm.blocks if isinstance(b, ParagraphBlock))

    typ_src = generate_typst_source(norm, tmp_path)
    assert "#outline(" not in typ_src  # Suppressed because inline "Contents" heading exists
    assert "table.header(" not in typ_src  # Key-value table must NOT repeat Row 1 across pages
    assert 'pdf.header-cell(scope: "row"' in typ_src

    html_out, _ = compile_wcag_html(norm)
    assert "<thead>" not in html_out
    assert '<th scope="row">TITLE</th>' in html_out

    out_pdf, vp, repair_used, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert out_pdf.exists()
    assert vp.is_compliant is True, f"veraPDF errors: {vp}"
    assert vp.failed_checks == 0
    assert repair_used is False


def test_recitation_error_triggers_clean_split_and_clip_fallback(tmp_path: Path, monkeypatch) -> None:
    import pymupdf as fitz
    from app import extractor
    from app.extractor import GeminiRecitationError, extract_pdf_to_ast

    pdf_path = tmp_path / "recitation_book.pdf"
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 120), "Chapter One: Community Archives", fontsize=16)
    page.insert_text((72, 200), "Top half paragraph discussing preserving historical records for organizations.", fontsize=11)
    page.insert_text((72, 620), "Bottom quarter citation by James M. O'Toole on understanding archives.", fontsize=11)
    doc.save(str(pdf_path))
    doc.close()

    call_count = 0

    async def _mock_gemini(client, model, page_num, png_bytes, *args, **kwargs):
        nonlocal call_count
        call_count += 1
        # Simulate FinishReason.RECITATION on full page and every strip -> must recover via clip fallback!
        raise GeminiRecitationError(f"RECITATION on page {page_num}")

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", _mock_gemini)

    ast, _, _ = asyncio.run(extract_pdf_to_ast(pdf_path, tmp_path / "figs", filename="recitation_book.pdf"))
    # Must have attempted full page + splits (1 + 2 + 4 = 7 calls) and recovered ALL text via clip fallback!
    assert call_count >= 5
    full_text = " ".join(
        b.text if isinstance(b, HeadingBlock) else " ".join(r.text for r in getattr(b, "runs", []))
        for b in ast.blocks
    )
    assert "Community Archives" in full_text
    assert "O'Toole" in full_text



def test_auto_decorative_figure_stays_in_review_ast_but_not_in_output(tmp_path: Path) -> None:
    stamp = tmp_path / "stamp.png"
    Image.new("RGB", (120, 60), "white").save(stamp)
    ast = DocumentAST(
        title="Stamped report",
        lang="en",
        blocks=[
            ParagraphBlock(id="p1", page=1, runs=[TextRun(text="Body text of the report.")]),
            # Marked by the corner-stamp pass after cropping: a person must be able to see and undo it
            FigureBlock(id="f1", page=1, bbox=[900, 20, 960, 180], alt_text="", is_decorative=True, local_path=str(stamp)),
            # Marked by Gemini, never cropped: nothing to show, so it stays out as before
            FigureBlock(id="f2", page=1, alt_text="", is_decorative=True),
        ],
    )
    review = normalize_ast(ast, keep_decorative_figures=True)
    figs = [b for b in review.blocks if isinstance(b, FigureBlock)]
    assert [f.id for f in figs] == ["f1"]
    assert figs[0].is_decorative is True

    # The files never include it
    assert not any(isinstance(b, FigureBlock) for b in normalize_ast(review).blocks)
    assert "image(" not in generate_typst_source(review, tmp_path)
    html_out, _ = compile_wcag_html(review)
    assert "<img" not in html_out


def test_all_caps_data_table_keeps_its_heading_row() -> None:
    rows = [
        [TableCell(text="STATE"), TableCell(text="POPULATION 2020")],
        [TableCell(text="TEXAS"), TableCell(text="29,145,505")],
        [TableCell(text="OHIO"), TableCell(text="11,799,448")],
        [TableCell(text="IOWA"), TableCell(text="3,190,369")],
    ]
    ast = DocumentAST(
        title="Population by state",
        lang="en",
        blocks=[TableBlock(id="t1", page=1, header_rows=1, has_row_headers=False, rows=rows)],
    )
    tbl = next(b for b in normalize_ast(ast).blocks if isinstance(b, TableBlock))
    assert tbl.header_rows == 1
    assert tbl.has_row_headers is False


def test_recitation_strip_tries_fallback_model_before_text_layer(tmp_path: Path, monkeypatch) -> None:
    import pymupdf as fitz
    from app import extractor
    from app.extractor import RECITATION_MAX_DEPTH, GeminiRecitationError, extract_pdf_to_ast

    pdf_path = tmp_path / "recitation_book.pdf"
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 120), "Chapter One: Community Archives", fontsize=16)
    page.insert_text((72, 620), "Bottom quarter citation by James M. O'Toole on understanding archives.", fontsize=11)
    doc.save(str(pdf_path))
    doc.close()

    calls = {"primary": 0, "alt": 0}

    async def _mock_gemini(client, model, page_num, png_bytes, *args, **kwargs):
        if model == "alt-model":
            calls["alt"] += 1
            return extractor.RawPageExtraction(
                blocks=[extractor.RawPageBlock(type="paragraph", text="Clean words from the other model.")]
            )
        calls["primary"] += 1
        raise GeminiRecitationError(f"RECITATION on page {page_num}")

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(extractor.settings, "GEMINI_PRIMARY_MODEL", "primary-model")
    monkeypatch.setattr(extractor.settings, "GEMINI_FALLBACK_MODEL", "alt-model")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", _mock_gemini)

    ast, _, _ = asyncio.run(extract_pdf_to_ast(pdf_path, tmp_path / "figs", filename="recitation_book.pdf"))
    strips = 2**RECITATION_MAX_DEPTH
    assert calls["primary"] >= 1 + 2 + 4 + strips  # whole page, halves, quarters, eighths
    assert calls["alt"] >= strips  # every eighth got one try on the other model
    text = " ".join(" ".join(r.text for r in getattr(b, "runs", [])) for b in ast.blocks)
    assert "Clean words from the other model." in text
    assert "O'Toole" not in text  # the text layer was never needed


def _para_text(norm: DocumentAST, block_id: str) -> str:
    blk = next(b for b in norm.blocks if b.id == block_id)
    return "".join(r.text for r in blk.runs)


def test_meant_line_breaks_survive_in_pdf_and_html_and_copied_wrapping_reflows(tmp_path: Path) -> None:
    from app.schemas import ListBlock, ListItem

    address = "Keith E. Washburn, Executive Director\nCentral New York Library Resources Council\n763 Butternut Street\nSyracuse, NY 13208"
    ast = DocumentAST(
        title="Breaks",
        lang="en",
        blocks=[
            # An address: every break is meant (stray spaces and blank lines around breaks fold in).
            ParagraphBlock(id="addr", page=1, runs=[TextRun(text="\n" + address.replace("\n", " \n\n "))]),
            # Prose where the page's wrapping was copied: reflows, a hyphenated word closes up.
            ParagraphBlock(
                id="wrap",
                page=1,
                runs=[TextRun(text="Adequate records, well organized and readily\naccessible, can help avoid re-\ninventing the wheel and duplication\nof effort.")],
            ),
            # Verse whose lines start in lower case keeps its lines: they end on punctuation.
            ParagraphBlock(
                id="verse",
                page=1,
                runs=[TextRun(text="Keep the minutes, keep the rolls,\nkeep the letters and the scrolls;\nwhat the founders meant to say,\nlives in what we file today.")],
            ),
            # A break split over two runs, and a break inside a list item.
            ParagraphBlock(id="runs", page=1, runs=[TextRun(text="Jane Doe\n", bold=True), TextRun(text="Director")]),
            ListBlock(id="list", page=1, items=[ListItem(runs=[TextRun(text="Mary Smith\nArchivist")])]),
            TableBlock(id="t", page=1, header_rows=1, rows=[
                [TableCell(text="Contact"), TableCell(text="Role")],
                [TableCell(text="Mary Smith\nOnondaga Historical Association"), TableCell(text="Archivist")],
            ]),
        ],
    )
    norm = normalize_ast(ast)
    assert _para_text(norm, "addr") == address
    assert _para_text(norm, "wrap") == "Adequate records, well organized and readily accessible, can help avoid re-inventing the wheel and duplication of effort."
    assert _para_text(norm, "verse").count("\n") == 3
    assert _para_text(norm, "runs") == "Jane Doe\nDirector"

    typ_src = generate_typst_source(norm, tmp_path)
    assert "Executive Director \ Central New York" in typ_src
    assert "Mary Smith \ Archivist" in typ_src
    assert "Mary Smith \ Onondaga" in typ_src

    html_out, _ = compile_wcag_html(norm)
    assert "Executive Director<br>Central New York" in html_out
    assert "Mary Smith<br>Onondaga" in html_out

    out_pdf, vp, _, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant is True, f"veraPDF errors: {vp}"


def test_table_without_column_titles_never_gets_a_header_row(tmp_path: Path) -> None:
    names = [
        [TableCell(text="Lynn Fisher (CHAIR)"), TableCell(text="Tully Area Historical Society")],
        [TableCell(text="Jon Austin"), TableCell(text="Rome Historical Society")],
        [TableCell(text="Sharon Cooney"), TableCell(text="Lorenzo State Historic Site")],
    ]
    grid = [
        [TableCell(text="Albany"), TableCell(text="Buffalo"), TableCell(text="Cortland")],
        [TableCell(text="Ithaca"), TableCell(text="Oswego"), TableCell(text="Utica")],
    ]
    ast = DocumentAST(
        title="Committee",
        lang="en",
        blocks=[
            TableBlock(id="names", page=1, header_rows=0, has_row_headers=True, rows=names),
            TableBlock(id="grid", page=1, header_rows=0, has_row_headers=False, rows=grid),
        ],
    )
    norm = normalize_ast(ast)
    for tbl in (b for b in norm.blocks if isinstance(b, TableBlock)):
        assert tbl.header_rows == 0

    typ_src = generate_typst_source(norm, tmp_path)
    assert "table.header(" not in typ_src
    assert "[#strong[Albany]]" not in typ_src

    html_out, _ = compile_wcag_html(norm)
    assert "<thead>" not in html_out
    assert '<th scope="row">Lynn Fisher (CHAIR)</th>' in html_out
    assert "<td>Albany</td>" in html_out

    out_pdf, vp, _, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant is True, f"veraPDF errors: {vp}"
    assert vp.failed_checks == 0


def test_table_without_header_row_keeps_a_repeated_data_row_across_pages() -> None:
    from app.extractor import _stitch_cross_page_blocks

    row = [TableCell(text="Jon Austin"), TableCell(text="Rome Historical Society")]
    first = TableBlock(id="a", page=1, header_rows=0, has_row_headers=True, rows=[row, row])
    rest = TableBlock(id="b", page=2, header_rows=0, has_row_headers=True, rows=[row])
    stitched = _stitch_cross_page_blocks([first, rest])
    assert len(stitched) == 1
    assert len(stitched[0].rows) == 3


def test_calculus_symbols_compile_in_pinned_typst_without_repair(tmp_path: Path) -> None:
    """Typst 0.15.1 dropped `diff`, `sect`, `planck.reduce`, `plus.circle`, `lbrace`: ∂ in two equations
    used to fail the whole document (the repair pass only fixed the first one)."""
    from app.schemas import MathBlock

    latex = [
        r"\frac{\partial L}{\partial w} = w - \sum_j \alpha_j y_j x_j",
        r"\frac{\partial L}{\partial b} = 0",
        r"A \cap B \subseteq \bigcap_i A_i",
        r"E = \hbar \omega",
        r"x \oplus y \otimes z",
        r"S = \{x : x > 0\}",
    ]
    ast = DocumentAST(
        title="Calculus symbols",
        lang="en",
        blocks=[HeadingBlock(id="h", level=1, text="Calculus symbols")]
        + [MathBlock(id=f"m{i}", latex=s, spoken_alt=f"equation {i}") for i, s in enumerate(latex)],
    )
    norm = normalize_ast(ast)
    out_pdf, vp, repair_used, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"veraPDF errors: {vp}"
    assert repair_used is False


def test_math_repair_downgrades_each_failing_equation_in_turn(tmp_path: Path, monkeypatch) -> None:
    """Typst stops at the first bad equation, so repair must go round once per bad equation."""
    import app.postprocess as pp
    from app.schemas import MathBlock, VeraPdfSummary

    ast = DocumentAST(
        title="Three bad equations",
        lang="en",
        blocks=[MathBlock(id=f"bad{i}", latex="x", spoken_alt="x") for i in range(3)],
    )
    calls: list[set[str]] = []

    async def fake_compile(ast, work_dir, figure_local_paths, *, downgraded_math_ids, **_):
        calls.append(set(downgraded_math_ids))
        src = "\n".join(f"// @block:{b.id}\n$ x $" for b in ast.blocks)
        (work_dir / "accessible.typ").write_text(src, encoding="utf-8")
        pending = [b.id for b in ast.blocks if b.id not in downgraded_math_ids]
        if pending:
            line = src.splitlines().index(f"// @block:{pending[0]}") + 2
            raise RuntimeError(f"error: unknown variable: diff\n  accessible.typ:{line}:3")
        pdf = work_dir / "accessible.pdf"
        pdf.write_bytes(b"%PDF-1.7\n")
        return pdf, VeraPdfSummary(is_compliant=True), ""

    monkeypatch.setattr(pp, "_compile_and_validate", fake_compile)
    _, vp, repair_used, _ = asyncio.run(pp.build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and repair_used is True
    # One targeted round per equation: nothing downgraded that didn't fail.
    assert calls == [set(), {"bad0"}, {"bad0", "bad1"}, {"bad0", "bad1", "bad2"}]


# --- Forms and legal numbering: the page reads like the printed original --------------------


def _subpoena_like_pdf():
    """A small fillable form with the cases a court form has, built in memory."""
    import fitz

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 40), "AO 88 (Rev. 02/14) Subpoena to Appear", fontsize=8)
    page.insert_text((72, 70), "UNITED STATES DISTRICT COURT", fontsize=14)
    page.insert_text((72, 104), "Date:", fontsize=11)
    page.insert_text((72, 200), "PROOF OF SERVICE", fontsize=14)
    page.insert_text((96, 244), "I served the subpoena as follows:", fontsize=11)
    page.insert_text((96, 284), "I returned the subpoena unexecuted because:", fontsize=11)
    page.insert_text((72, 330), "(1) For a Trial, Hearing, or Deposition. A subpoena may command", fontsize=10)
    page.insert_text((90, 344), "(A) within 100 miles of where the person resides; or", fontsize=10)

    def add(kind, name, rect, tip, flags=0):
        w = fitz.Widget()
        w.field_type, w.field_name, w.rect, w.field_label, w.field_flags = kind, name, fitz.Rect(rect), tip, flags
        page.add_widget(w)

    add(fitz.PDF_WIDGET_TYPE_TEXT, "Plaintiff", (72, 120, 300, 150), "Name) of Plaintiff", 4096)
    add(fitz.PDF_WIDGET_TYPE_TEXT, "Officer_Date", (110, 92, 200, 108), "Format mm/dd/yyyy")
    add(fitz.PDF_WIDGET_TYPE_CHECKBOX, "Method", (76, 232, 90, 246), "Method of service")
    add(fitz.PDF_WIDGET_TYPE_CHECKBOX, "Method", (76, 272, 90, 286), "Method of service")
    add(fitz.PDF_WIDGET_TYPE_TEXT, "Served_1", (300, 232, 560, 248), "Left with person")
    add(fitz.PDF_WIDGET_TYPE_TEXT, "Served_2", (72, 250, 560, 266), "Left with person")
    add(fitz.PDF_WIDGET_TYPE_BUTTON, "Button.Print", (72, 700, 150, 720), "Opens Print Menu")
    return fitz.open(stream=doc.tobytes(), filetype="pdf")


def test_source_form_fields_are_complete_and_read_like_the_printed_form() -> None:
    from app.source_layer import widget_fields

    doc = _subpoena_like_pdf()
    fields = {sp["label"]: sp for _, sp in widget_fields(doc[0])}
    # The push button is not a field; the tooltip's stray ")" is gone.
    assert set(fields) == {"Name of Plaintiff", "Date", "Method of service", "Left with person"}
    assert fields["Name of Plaintiff"]["type"] == "textarea"  # multiline in the source
    # A format hint is not a label: the printed "Date:" is, and the browser's picker the format.
    assert fields["Date"]["type"] == "date" and fields["Date"]["help"] is None
    # Same-named checkboxes are one choice, captioned by the words printed beside each box.
    assert fields["Method of service"]["type"] == "radio"
    assert fields["Method of service"]["options"] == [
        "I served the subpoena as follows",
        "I returned the subpoena unexecuted because",
    ]
    # Two lines of one answer ("Served_1", "Served_2") are one answer box.
    assert fields["Left with person"]["type"] == "textarea"


def test_web_form_uses_the_source_fields_and_the_page_draws_the_read_ones(tmp_path: Path) -> None:
    from app.compiler_html import compile_accessible_web_form
    from app.schemas import FormFieldBlock
    from app.source_layer import add_source_fields

    doc = _subpoena_like_pdf()
    read = [
        HeadingBlock(id="h1", page=1, level=2, text="UNITED STATES DISTRICT COURT"),
        FormFieldBlock(id="f1", page=1, field_name="date", label="Date:", field_type="date"),
        HeadingBlock(id="h2", page=1, level=2, text="PROOF OF SERVICE"),
    ]
    blocks = add_source_fields(doc[0], 1, read, set())
    kinds = [(b.id, getattr(b, "source_field", None)) for b in blocks]
    # Each source field goes in front of the first heading printed below it.
    assert [k for k, _ in kinds][:4] == ["h1", "f1", "p1-src1", "p1-src2"]
    assert kinds[4][0] == "h2"

    ast = DocumentAST(title="Subpoena", lang="en", document_mode="web_form", blocks=blocks)
    form = compile_accessible_web_form(ast)
    assert 'name="Plaintiff"' in form and 'name="Method"' in form and 'name="Served_1"' in form
    assert 'name="date"' not in form  # the read field only draws the page
    assert "<legend>UNITED STATES DISTRICT COURT</legend>" in form

    typ = generate_typst_source(normalize_ast(ast), tmp_path)
    page_html, _ = compile_wcag_html(ast)
    for out in (typ, page_html):
        assert "Name of Plaintiff" not in out  # source copies never print
    # A field prints its label and a blank to fill in, never its type word.
    assert "#box(width: 12em)[Date] #box(width: 1fr" in typ
    assert "date —" not in typ and "Date:] date" not in typ
    assert ">Date</span> <span" in page_html and "</strong> date" not in page_html


def test_legal_outline_keeps_its_own_labels_and_depths(tmp_path: Path) -> None:
    from app.schemas import ListBlock, ListItem
    from app.source_layer import restore_list_labels

    def item(text: str, indent: int = 0, ordered: bool | None = None) -> ListItem:
        return ListItem(indent=indent, ordered=ordered, runs=[TextRun(text=text)])

    # As the reading returns it: "(1)" dropped, "(B)" and "(i)" nested one level too deep.
    blocks = [
        HeadingBlock(id="h", page=1, level=2, text="(c) Place of Compliance."),
        ListBlock(id="l1", page=1, ordered=True, items=[item("For a Trial, Hearing, or Deposition. A subpoena may command")]),
        ListBlock(
            id="l2",
            page=1,
            ordered=False,
            items=[
                item("(A) within 100 miles of where the person resides; or", 0, False),
                item("(B) within the state where the person resides, if the person", 1, False),
                item("(i) is a party or a party's officer; or", 2, False),
                item("(ii) is commanded to attend a trial.", 2, False),
            ],
        ),
        ParagraphBlock(id="stamp", page=1, runs=[TextRun(text="Monday, March 21, 2011")]),
    ]
    native = (
        "(c) Place of Compliance.\n"
        "(1) For a Trial, Hearing, or Deposition. A subpoena may command\n"
        "(A) within 100 miles of where the person resides; or\n"
    )
    assert restore_list_labels(blocks, native) == 1
    ast = DocumentAST(title="Rule 45", lang="en", blocks=blocks)
    norm = normalize_ast(ast)

    lists = [b for b in norm.blocks if isinstance(b, ListBlock)]
    assert len(lists) == 1, "the labelled list nests under its numbered item"
    outline = lists[0]
    assert outline.numbering == "(1)" and outline.items[0].number == 1
    assert [it.indent for it in outline.items] == [0, 1, 1, 2, 2]
    # The print stamp at the page edge is not the document.
    assert not any(isinstance(b, ParagraphBlock) and "2011" in "".join(r.text for r in b.runs) for b in norm.blocks)

    typ = generate_typst_source(norm, tmp_path)
    assert 'numbering: "(1)"' in typ
    assert 'numbering: "(A)"' in typ and 'numbering: "(i)"' in typ
    assert "enum.item(2)[within the state" in typ  # typed "(B)" promoted into real <Lbl> enum item
    page_html, _ = compile_wcag_html(ast)
    assert ">(1)</span> For a Trial" in page_html and page_html.count("list-style: none") >= 2

    out_pdf, vp, repair_used, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"veraPDF errors: {vp}"
    assert repair_used is False


def test_form_caption_noise_goes_and_the_form_number_comes_back() -> None:
    from app.schemas import FormFieldBlock
    from app.source_layer import restore_form_number

    blocks = [
        ParagraphBlock(
            id="d",
            page=1,
            runs=[TextRun(text="__________ District of __________")] + [TextRun(text=")") for _ in range(5)],
        ),
        ParagraphBlock(
            id="t",
            page=1,
            runs=[TextRun(text="I have also tendered to the witness the fees for one day, in the amount of $")],
        ),
        FormFieldBlock(
            id="f",
            page=1,
            field_name="amount",
            label="tendered to the witness the fees for one day, in the amount of $",
        ),
        ParagraphBlock(id="p", page=1, runs=[TextRun(text="My fees are $")]),
        FormFieldBlock(id="g", page=1, field_name="fees", label="My fees are $"),
    ]
    assert restore_form_number(blocks, "AO 88 (Rev. 02/14) Subpoena to Appear\nUNITED STATES", 1) is True
    assert restore_form_number(blocks, "AO 88 (Rev. 02/14) Subpoena to Appear", 1) is False  # once
    norm = normalize_ast(DocumentAST(title="Subpoena", lang="en", blocks=blocks))
    texts = ["".join(r.text for r in b.runs) for b in norm.blocks if isinstance(b, ParagraphBlock)]
    assert texts == ["AO 88 (Rev. 02/14)", "__________ District of __________", "I have also"]


# --- Page numbers, grounded links, native bold/italic (incl. tables), and dash-for-quote repair ---


def test_leaked_page_numbers_and_stripped_artifacts_are_removed() -> None:
    from app.source_layer import drop_stripped_page_artifacts

    # 1. Source-layer artifact cleanup (uses stripped_by_page from text_quality)
    p1 = [
        HeadingBlock(id="h1", page=1, level=1, text="Botany Course Schedule"),
        ParagraphBlock(id="p1", page=1, runs=[TextRun(text="Course introduction.")]),
        ParagraphBlock(id="p1-num", page=1, runs=[TextRun(text="1")]),
    ]
    # Page-1 title must NOT be dropped even if later pages repeat it as a running header,
    # while the trailing page number "1" MUST go.
    kept_p1 = drop_stripped_page_artifacts(p1, ["Botany Course Schedule", "1"], is_first_page=True)
    assert [b.id for b in kept_p1] == ["h1", "p1"]

    # Page 2: a leaked page number emitted as a HeadingBlock ("2") or ParagraphBlock is stripped.
    p2 = [
        ParagraphBlock(id="p2-body", page=2, runs=[TextRun(text="Students lose the benefit.")]),
        HeadingBlock(id="p2-num", page=2, level=4, text="2"),
    ]
    kept_p2 = drop_stripped_page_artifacts(p2, ["2"], is_first_page=False)
    assert [b.id for b in kept_p2] == ["p2-body"]

    # Never empty a single-block page.
    solo = [ParagraphBlock(id="solo", page=2, runs=[TextRun(text="2")])]
    assert [b.id for b in drop_stripped_page_artifacts(solo, ["2"], is_first_page=False)] == ["solo"]

    # 2. Normalizer fallback (also covers scanned pages with no text layer)
    ast = DocumentAST(
        title="Syllabus",
        lang="en",
        blocks=[
            ParagraphBlock(id="a", page=1, runs=[TextRun(text="Page one body.")]),
            ParagraphBlock(id="a-num", page=1, runs=[TextRun(text="1")]),
            ParagraphBlock(id="b", page=2, runs=[TextRun(text="Page two body.")]),
            HeadingBlock(id="b-num", page=2, level=4, text="2"),
            ParagraphBlock(id="c", page=3, runs=[TextRun(text="Page three body.")]),
            ParagraphBlock(id="c-num", page=3, runs=[TextRun(text="- 3 -")]),
            ParagraphBlock(id="d-lbl", page=4, runs=[TextRun(text="Total credits:")]),
            # Preceded by a colon label: genuine numeric value, must NOT be dropped!
            ParagraphBlock(id="d-val", page=4, runs=[TextRun(text="4")]),
        ],
    )
    norm = normalize_ast(ast)
    assert [b.id for b in norm.blocks] == ["a", "b", "c", "d-lbl", "d-val"]
    assert normalize_ast(norm).model_dump() == norm.model_dump()


def test_link_reconciliation_strips_hallucinated_narrows_overbroad_and_trims_trailing_punct() -> None:
    from app.schemas import ListBlock, ListItem
    from app.source_layer import reconcile_page_links

    native_links = [
        ("dos@sfasu.edu", "mailto:dos@sfasu.edu"),
        ("counseling@sfasu.edu", "mailto:counseling@sfasu.edu"),
        ("Alcohol and other drug education", "https://www.sfasu.edu/studentwellness/alcohol"),
    ]
    blocks = [
        # Hallucinated links on purple underlined text (not in native_links, no URL in text)
        ParagraphBlock(
            id="halluc",
            page=4,
            runs=[
                TextRun(text="The "),
                TextRun(
                    text="Code of Student Conduct and Academic Integrity",
                    href="https://www.sfasu.edu/policies/student-code-of-conduct",
                ),
                TextRun(text=" applies. Reference: ", italic=True),
                TextRun(text="HOP policy 04-106", bold=True, italic=True, href="https://www.sfasu.edu/policies/04-106"),
            ],
        ),
        # Over-broad mailto wrapping an entire multi-line contact block
        ParagraphBlock(
            id="broad",
            page=5,
            runs=[
                TextRun(
                    text="Counseling Services (The HUB)\nCorner of East College\n936.468.4HUB (4482)\ncounseling@sfasu.edu",
                    href="mailto:counseling@sfasu.edu",
                )
            ],
        ),
        # Legitimate anchor-phrase link present in native_links -> must stay intact
        ListBlock(
            id="bullets",
            page=5,
            ordered=False,
            items=[
                ListItem(
                    runs=[
                        TextRun(
                            text="Alcohol and other drug education",
                            href="https://www.sfasu.edu/studentwellness/alcohol",
                        )
                    ]
                )
            ],
        ),
        # Literal URLs with trailing sentence punctuation + balanced Wikipedia parentheses
        ParagraphBlock(
            id="urls",
            page=4,
            runs=[
                TextRun(text="Go to "),
                TextRun(
                    text="http://www.sfasu.edu/disabilityservices/.",
                    href="http://www.sfasu.edu/disabilityservices/.",
                ),
                TextRun(text=" Or see "),
                TextRun(
                    text="https://en.wikipedia.org/wiki/Botany_(science).",
                    href="https://en.wikipedia.org/wiki/Botany_(science).",
                ),
            ],
        ),
        # Literal URL wrapped across two consecutive runs
        ParagraphBlock(
            id="wrapped",
            page=4,
            runs=[
                TextRun(text="https://www.sfasu.edu/", href="https://www.sfasu.edu/policies/course-grades-5.5.pdf"),
                TextRun(
                    text="policies/course-grades-5.5.pdf.",
                    href="https://www.sfasu.edu/policies/course-grades-5.5.pdf",
                ),
            ],
        ),
    ]

    changed = reconcile_page_links(blocks, native_links)
    assert changed >= 4

    # Hallucinated links stripped, formatting kept
    halluc = blocks[0]
    assert isinstance(halluc, ParagraphBlock)
    assert all(r.href is None for r in halluc.runs)
    assert halluc.runs[-1].bold is True and halluc.runs[-1].italic is True

    # Over-broad mailto narrowed strictly to the email address, preserving line breaks
    broad = blocks[1]
    assert isinstance(broad, ParagraphBlock)
    assert [(r.text, r.href) for r in broad.runs] == [
        ("Counseling Services (The HUB)\nCorner of East College\n936.468.4HUB (4482)\n", None),
        ("counseling@sfasu.edu", "mailto:counseling@sfasu.edu"),
    ]

    # Genuine native anchor link untouched
    bullets = blocks[2]
    assert isinstance(bullets, ListBlock)
    assert bullets.items[0].runs[0].href == "https://www.sfasu.edu/studentwellness/alcohol"

    # Trailing periods split off literal URLs while keeping balanced ")"
    urls = blocks[3]
    assert isinstance(urls, ParagraphBlock)
    linked = [(r.text, r.href) for r in urls.runs if r.href]
    assert linked == [
        ("http://www.sfasu.edu/disabilityservices/", "http://www.sfasu.edu/disabilityservices/"),
        ("https://en.wikipedia.org/wiki/Botany_(science)", "https://en.wikipedia.org/wiki/Botany_(science)"),
    ]
    assert "".join(r.text for r in urls.runs) == (
        "Go to http://www.sfasu.edu/disabilityservices/. Or see https://en.wikipedia.org/wiki/Botany_(science)."
    )

    # Line-wrapped literal URL kept grounded and trailing period split off
    wrapped = blocks[4]
    assert isinstance(wrapped, ParagraphBlock)
    assert wrapped.runs[0].href == "https://www.sfasu.edu/policies/course-grades-5.5.pdf"
    assert wrapped.runs[1].href == "https://www.sfasu.edu/policies/course-grades-5.5.pdf"
    assert wrapped.runs[-1].text == "." and wrapped.runs[-1].href is None

    # Guardrail: normalize_ast alone NEVER strips manually authored Review Studio links
    manual = DocumentAST(
        title="Manual Link",
        lang="en",
        blocks=[ParagraphBlock(id="m", page=1, runs=[TextRun(text="Read more", href="https://example.org/guide")])],
    )
    assert normalize_ast(manual).blocks[0].runs[0].href == "https://example.org/guide"


def test_native_style_transfer_restores_body_and_table_emphasis_and_repairs_dash_quotes(tmp_path: Path) -> None:
    import fitz
    from app.style_transfer import apply_native_styles, native_word_styles

    # Build a clean born-digital PDF with bold table milestones, bold/italic body text,
    # a single-letter bold typo ("P"+"ollination"), curly quotes, and genuine hyphens.
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)

    def write_spans(x: float, y: float, spans: list[tuple[str, str, tuple[float, float, float]]]) -> None:
        cx = x
        for text, font, col in spans:
            page.insert_text((cx, y), text, fontname=font, fontsize=10, color=col)
            cx += fitz.get_text_length(text, fontname=font, fontsize=10)

    black = (0.0, 0.0, 0.0)
    write_spans(60, 70, [("Week ", "tibo", black), ("Lecture Topic", "tibo", black)])
    write_spans(60, 90, [("Jan 12 ", "tiro", black), ("Course introduction", "tiro", black)])
    write_spans(60, 110, [("Jan 19 ", "tiro", black), ("MLK Day", "tibo", black), (" (does not affect schedule)", "tiro", black)])
    write_spans(60, 130, [("Mar 30 ", "tiro", black), ("P", "tibo", black), ("ollination biology; ", "tiro", black), ("Easter holidays", "tibo", black)])
    write_spans(60, 150, [("May 04 ", "tiro", black), ("Final Examination:", "tibo", black), (" Thursday, ", "tiro", black), ("May 7, 7:30 a.m.", "tibo", black)])
    write_spans(60, 190, [("Textbook: ", "tibo", black), ("The Biology of Plants", "tiit", black), (", 8th edition.", "tiro", black)])
    write_spans(60, 215, [("The Health and Wellness Hub", "tibo", black), (' "The Hub" Location: CO1- and -Unit.', "tiro", black)])
    write_spans(60, 240, [("Crisis Resources:", "tibo", black), (' Call 9-8-8 and select option "1" or text 838255.', "tiro", black)])
    write_spans(60, 265, [("Timelycare: ", "tibo", black), ("https://www.sfasu.edu/thehub/lwn", "tibo", black)])

    pdf_bytes = doc.tobytes()
    doc.close()

    blocks = [
        TableBlock(
            id="t1",
            page=1,
            header_rows=1,
            has_row_headers=True,
            rows=[
                [TableCell(text="Week", is_header=True, header_scope="col"), TableCell(text="Lecture Topic", is_header=True, header_scope="col")],
                [TableCell(text="Jan 12"), TableCell(text="Course introduction")],
                [TableCell(text="Jan 19"), TableCell(text="MLK Day (does not affect schedule)")],
                [TableCell(text="Mar 30"), TableCell(text="Pollination biology; Easter holidays")],
                [TableCell(text="May 04"), TableCell(text="Final Examination: Thursday, May 7, 7:30 a.m.")],
            ],
        ),
        ParagraphBlock(id="p1", page=1, runs=[TextRun(text="Textbook: The Biology of Plants, 8th edition.")]),
        # Degraded vision output: dash-for-quote glitches and dropped bold
        ParagraphBlock(id="p2", page=1, runs=[TextRun(text="The Health and Wellness Hub –The Hub– Location: CO1- and -Unit.")]),
        ParagraphBlock(id="p3", page=1, runs=[TextRun(text="Crisis Resources: Call 9-8-8 and select option \u20111\u2011 or text 838255.")]),
        ParagraphBlock(id="p4", page=1, runs=[TextRun(text="Timelycare: "), TextRun(text="https://www.sfasu.edu/thehub/lwn", href="https://www.sfasu.edu/thehub/lwn")]),
    ]

    with fitz.open(stream=pdf_bytes, filetype="pdf") as reloaded:
        n_styles = apply_native_styles(blocks, native_word_styles(reloaded[0]))
    assert n_styles >= 10

    tbl = blocks[0]
    assert isinstance(tbl, TableBlock)
    # Header row and plain body cell stay slim (`runs is None`)
    assert tbl.rows[0][0].runs is None and tbl.rows[0][1].runs is None
    assert tbl.rows[1][0].runs is None and tbl.rows[1][1].runs is None
    # Bold milestones restored in body cells; single-letter bold "P" in "Pollination" ignored
    assert any(r.text == "MLK Day" and r.bold for r in (tbl.rows[2][1].runs or []))
    assert not any("Pollination" in r.text and r.bold for r in (tbl.rows[3][1].runs or []))
    assert any(r.text == "Easter holidays" and r.bold for r in (tbl.rows[3][1].runs or []))
    assert any(r.text == "Final Examination:" and r.bold for r in (tbl.rows[4][1].runs or []))
    assert any(r.text == "May 7, 7:30 a.m." and r.bold for r in (tbl.rows[4][1].runs or []))

    # Italic book title & bold lead-ins + bold link restored
    p1 = blocks[1]
    assert isinstance(p1, ParagraphBlock)
    assert any("The Biology of Plants" in r.text and r.italic for r in p1.runs)

    # Dash-for-quote glitches repaired while genuine edge/interior hyphens stay untouched
    p2_text = "".join(r.text for r in blocks[2].runs)
    assert '"The Hub"' in p2_text and "CO1-" in p2_text and "-Unit" in p2_text
    assert any(r.text == "The Health and Wellness Hub" and r.bold for r in blocks[2].runs)

    p3_text = "".join(r.text for r in blocks[3].runs)
    assert 'option "1"' in p3_text and "9-8-8" in p3_text
    assert any(r.text == "Crisis Resources:" and r.bold for r in blocks[3].runs)

    p4 = blocks[4]
    assert any(r.href == "https://www.sfasu.edu/thehub/lwn" and r.bold for r in p4.runs)

    # Also verify Unicode curly quotes (“...”) are restored verbatim
    from app.style_transfer import NativeWordStyle

    curly_para = [ParagraphBlock(id="q", page=1, runs=[TextRun(text="Hub –The Hub– and option \u20111\u2011")])]
    curly_native = [
        NativeWordStyle(key="hub", raw="Hub"),
        NativeWordStyle(key="the", raw="“The"),
        NativeWordStyle(key="hub", raw="Hub”"),
        NativeWordStyle(key="and", raw="and"),
        NativeWordStyle(key="option", raw="option"),
        NativeWordStyle(key="1", raw="“1”"),
    ]
    apply_native_styles(curly_para, curly_native)
    assert "".join(r.text for r in curly_para[0].runs) == "Hub “The Hub” and option “1”"

    # Full PDF/UA-1 + WCAG HTML compile with 0 veraPDF errors
    ast = DocumentAST(title="Botany Schedule", lang="en", blocks=blocks)
    norm = normalize_ast(ast)
    html_out, _ = compile_wcag_html(norm)
    assert "<strong>MLK Day</strong>" in html_out
    assert "<em>The Biology of Plants" in html_out
    out_pdf, vp, repair_used, _ = asyncio.run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert out_pdf.exists()
    assert vp.is_compliant is True and vp.failed_checks == 0, f"veraPDF errors: {vp}"
    assert repair_used is False


def test_style_transfer_guards_all_bold_brochures_zero_flag_pdfs_and_scrambled_tables() -> None:
    from app.style_transfer import NativeWordStyle, apply_native_styles

    # 1. Display brochure (>=60% bold): must NOT bold normal prose
    all_bold_native = [NativeWordStyle(key=w, raw=w, bold=True) for w in ("welcome", "to", "campus", "life", "today")]
    p_brochure = [ParagraphBlock(id="b", page=1, runs=[TextRun(text="Welcome to campus life today")])]
    apply_native_styles(p_brochure, all_bold_native)
    assert all(not r.bold for r in p_brochure[0].runs)

    # 2. Zero-flag PDF (e.g. LaTeX / Type3 with bold=False everywhere): additive rule must NOT erase Gemini bold/italic
    zero_flag_native = [NativeWordStyle(key=w, raw=w, bold=False, italic=False) for w in ("abstract", "we", "observe", "waves")]
    p_ligo = [ParagraphBlock(id="l", page=1, runs=[TextRun(text="Abstract", bold=True), TextRun(text=" we observe "), TextRun(text="waves", italic=True)])]
    apply_native_styles(p_ligo, zero_flag_native)
    assert p_ligo[0].runs[0].bold is True and p_ligo[0].runs[2].italic is True

    # 3. Scrambled table reading order: falls back to non-table alignment so paragraph styling still lands
    native_mixed = [
        NativeWordStyle(key="col1a", raw="col1a"),
        NativeWordStyle(key="col1b", raw="col1b"),
        NativeWordStyle(key="col1c", raw="col1c"),
        NativeWordStyle(key="col2a", raw="col2a"),
        NativeWordStyle(key="col2b", raw="col2b"),
        NativeWordStyle(key="col2c", raw="col2c"),
        NativeWordStyle(key="note", raw="Note:", bold=True),
        NativeWordStyle(key="bring", raw="bring"),
        NativeWordStyle(key="your", raw="your"),
        NativeWordStyle(key="laptop", raw="laptop", color="#0066cc"),
    ]
    blocks_mixed = [
        TableBlock(
            id="t",
            page=1,
            header_rows=0,
            rows=[
                [TableCell(text="col1a"), TableCell(text="col2a")],
                [TableCell(text="col1b"), TableCell(text="col2b")],
                [TableCell(text="col1c"), TableCell(text="col2c")],
            ],
        ),
        ParagraphBlock(id="p", page=1, runs=[TextRun(text="Note: bring your laptop")]),
    ]
    apply_native_styles(blocks_mixed, native_mixed)
    para = blocks_mixed[1]
    assert isinstance(para, ParagraphBlock)
    assert any(r.text == "Note:" and r.bold for r in para.runs)
    assert any(r.text == "laptop" and r.color == "#0066cc" for r in para.runs)
