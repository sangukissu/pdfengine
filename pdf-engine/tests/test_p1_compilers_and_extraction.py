"""Phase 2 (P1) verification suite for pdf-engine preprocessing, extraction, compilers & surgical repair.

Exercises all Layer-1 torture categories 10–20 from Section 5 of `real_world_upgrade_plan.md`
against LIVE `typst 0.15.1` (`--features a11y-extras`), LIVE `veraPDF v1.30.4`, `pikepdf`
StructTree inspection, and PyMuPDF bounding-box overflow verification.
"""

from __future__ import annotations

import asyncio
import io
import zipfile
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import pikepdf
import pymupdf as fitz
import pytest
from PIL import Image, ImageDraw

from app import compiler_typst, extractor, main
from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.extractor import _stitch_cross_page_blocks, extract_pdf_to_ast
from app.latex_to_typst import latex_to_typst_math
from app.normalizer import compute_numeric_recall, compute_word_recall, normalize_ast
from app.postprocess import build_and_verify_zero_error_pdf, build_bundle_zip
from app.preprocess import (
    apply_rotation_cw,
    deduplicate_repeated_slide_logos,
    detect_and_split_two_up,
    detect_sideways_rotation_cw,
    render_page_image,
)
from app.schemas import (
    CodeBlock,
    CompileRequest,
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    MathBlock,
    ParagraphBlock,
    TableBlock,
    TableCell,
    TextRun,
)
from tests.fixtures_torture import (
    BROKEN_LATEX_FIXTURE_DATA,
    FINANCIAL_BUDGET_14COL_HEADERS,
    MULTILINGUAL_SAMPLES,
    NESTED_LISTS_AND_LINKS_FIXTURE_DATA,
    STEM_PAPER_FIXTURE_DATA,
    TortureFixtures,
    build_all_torture_fixtures,
)


def _run(coro):
    return asyncio.run(coro)


def _walk_struct_tree(pdf_path: Path) -> list[dict[str, Any]]:
    """Return a flat list of struct elements ({tag, alt, scope, parent_tag}) from PDF StructTreeRoot."""
    elements: list[dict[str, Any]] = []
    with pikepdf.open(pdf_path) as pdf:
        sr = pdf.Root.get("/StructTreeRoot")
        if sr is None:
            return elements

        def _visit(node: Any, parent_tag: str | None) -> None:
            if isinstance(node, pikepdf.Array):
                for item in node:
                    _visit(item, parent_tag)
                return
            if not isinstance(node, pikepdf.Dictionary):
                return
            tag = str(node.get("/S")) if "/S" in node else None
            alt = str(node.get("/Alt")) if "/Alt" in node else None
            scope = None
            attrs = node.get("/A")
            if isinstance(attrs, pikepdf.Dictionary) and "/Scope" in attrs:
                scope = str(attrs.get("/Scope"))
            elif isinstance(attrs, pikepdf.Array):
                for a in attrs:
                    if isinstance(a, pikepdf.Dictionary) and "/Scope" in a:
                        scope = str(a.get("/Scope"))
                        break
            if tag:
                elements.append(
                    {"tag": tag, "alt": alt, "scope": scope, "parent_tag": parent_tag}
                )
            if "/K" in node:
                _visit(node["/K"], tag or parent_tag)

        _visit(sr.get("/K"), None)
    return elements


def _make_distinct_chart_png(path: Path, idx: int, size: tuple[int, int] = (900, 480)) -> Path:
    import random

    rng = random.Random(1000 + idx)
    # High-entropy textured background (>35 KB PNG) so standalone HTML triggers JPEG transcoding
    raw_rgb = rng.randbytes(size[0] * size[1] * 3)
    img = Image.frombytes("RGB", size, raw_rgb)
    draw = ImageDraw.Draw(img)
    draw.rectangle([8, 8, size[0] - 8, size[1] - 8], outline=(30, 41, 59), width=3)
    img.save(path, format="PNG")
    return path


@pytest.fixture(scope="module")
def torture(tmp_path_factory: pytest.TempPathFactory) -> TortureFixtures:
    return build_all_torture_fixtures(tmp_path_factory.mktemp("p1_torture"))


# ==============================================================================
# 1. PREPROCESS: ROTATION, 2-UP SPLIT, PIXEL CAPS, SLIDE LOGO DEDUP
# ==============================================================================


def test_01_preprocess_rotation_two_up_pixel_cap_and_logo_dedup(
    torture: TortureFixtures, tmp_path: Path
) -> None:
    # 1a. 90-degree pixel-rotated scan (/Rotate 0) -> auto-detected and restored upright
    with fitz.open(torture.rotated_scans) as d:
        assert d[0].rotation == 0
        img_90 = render_page_image(d[0], target_dpi=150, max_edge=2200)
        assert detect_sideways_rotation_cw(img_90) == 90
        upright = apply_rotation_cw(img_90, 90)
        assert detect_sideways_rotation_cw(upright) == 0

    # 1b. 2-up landscape spread -> split left-to-right into 2 halves
    with fitz.open(torture.two_up_spread_scan) as d:
        spread_img = render_page_image(d[0], target_dpi=150, max_edge=2200)
        was_split, halves = detect_and_split_two_up(spread_img)
        assert was_split is True
        assert len(halves) == 2
        assert halves[0].size[0] + halves[1].size[0] == spread_img.size[0]
        assert halves[0].size[1] == spread_img.size[1]

    # 1c. Pixel edge cap strictly enforced on 24x36 ANSI D blueprint
    with fitz.open(torture.ansi_d_blueprint_xobject) as d:
        img_vis = render_page_image(d[0], target_dpi=200, max_edge=2200)
        assert max(img_vis.size) <= 2200
        img_crop = render_page_image(d[0], target_dpi=250, max_edge=2600)
        assert max(img_crop.size) <= 2600

    # 1d. Repeated slide logo deduplication (5 identical corner logos marked decorative, unique diagram kept)
    logo_file = tmp_path / "logo.png"
    _make_distinct_chart_png(logo_file, 1, size=(120, 50))
    diag_file = tmp_path / "smartart.png"
    _make_distinct_chart_png(diag_file, 99, size=(600, 260))

    blocks: list[Any] = []
    for slide in range(1, 6):
        blocks.append(
            FigureBlock(
                id=f"logo-{slide}",
                page=slide,
                bbox=[20, 860, 90, 980],
                local_path=str(logo_file),
                alt_text="City logo",
                is_decorative=False,
            )
        )
    blocks.append(
        FigureBlock(
            id="diagram-3",
            page=3,
            bbox=[250, 120, 780, 880],
            local_path=str(diag_file),
            alt_text="Process workflow diagram",
            is_decorative=False,
        )
    )
    marked = deduplicate_repeated_slide_logos(blocks)
    assert marked == 5
    assert all(b.is_decorative is True for b in blocks[:5])
    assert blocks[5].is_decorative is False


# ==============================================================================
# 2. EXTRACTOR & NORMALIZER: PAGE RANGE, BLANKS, UNTRUSTED NATIVE, STITCHING, RECALL, FORMS
# ==============================================================================


def test_02_extractor_page_range_blank_skip_stitching_recall_and_forms(
    torture: TortureFixtures, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 2a. Explicit page_range_start..end > 50p MUST raise ValueError (zero silent truncation!)
    with pytest.raises(ValueError, match="50"):
        _run(
            extract_pdf_to_ast(
                torture.mixed_packet_65p,
                tmp_path / "over50",
                filename="packet-65p.pdf",
                page_range_start=1,
                page_range_end=65,
            )
        )

    # 2b. Blank page skipping on pages 9..11 of 65p packet (page 10 is blank separator)
    ast_range, _, _ = _run(
        extract_pdf_to_ast(
            torture.mixed_packet_65p,
            tmp_path / "range9_11",
            filename="packet-65p.pdf",
            page_range_start=9,
            page_range_end=11,
        )
    )
    meta_by_page = {m.page: m for m in ast_range.pages_meta}
    assert meta_by_page[10].is_blank is True
    assert not any(b.page == 10 for b in ast_range.blocks)
    assert ast_range.page_range_start == 9 and ast_range.page_range_end == 11

    # 2c. Untrusted mojibake & dirty OCR MUST omit native_text when calling Gemini
    seen_native_texts: list[str | None] = []

    async def _fake_gemini(
        client: Any,
        model_name: str,
        page_num: int,
        image_bytes: bytes,
        native_text: str | None,
        *args: Any,
        **kwargs: Any,
    ) -> extractor.RawPageExtraction:
        seen_native_texts.append(native_text)
        return extractor.RawPageExtraction(
            detected_title="OCR Recovered Document",
            detected_lang="en",
            blocks=[
                extractor.RawPageBlock(
                    type="paragraph",
                    runs=[extractor.RawTextRun(text="Clean recovered text from vision.")],
                )
            ],
        )

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", _fake_gemini)

    _run(extract_pdf_to_ast(torture.broken_tounicode, tmp_path / "moji"))
    _run(extract_pdf_to_ast(torture.dirty_invisible_ocr, tmp_path / "dirty"))
    assert len(seen_native_texts) >= 2 and all(t is None for t in seen_native_texts), (
        f"Expected native_text=None for mojibake & dirty OCR (incl. retries), got {seen_native_texts}"
    )

    # 2d. Cross-page paragraph stitching & 4-page table stitching (with caption guard)
    para_p1 = ParagraphBlock(
        id="p1",
        page=1,
        runs=[TextRun(text="Under ADA Title II, municipal governments must ensure")],
    )
    para_p2 = ParagraphBlock(
        id="p2",
        page=2,
        runs=[TextRun(text="accessible web and PDF publishing by April 2027.")],
    )
    hdr_row = [TableCell(text="Dept"), TableCell(text="FY26")]
    tbl_pages = [
        TableBlock(
            id=f"t{p}",
            page=p,
            caption="Budget Schedule" if p == 1 else "Budget Schedule (continued)",
            header_rows=1,
            rows=[hdr_row, [TableCell(text=f"Dept {p}"), TableCell(text=f"${p}00k")]],
        )
        for p in range(1, 5)
    ]
    tbl_diff_caption = TableBlock(
        id="t5",
        page=5,
        caption="Unrelated Staffing Table",
        header_rows=1,
        rows=[hdr_row, [TableCell(text="HR"), TableCell(text="12")]],
    )
    stitched = _stitch_cross_page_blocks([para_p1, para_p2, *tbl_pages, tbl_diff_caption])
    stitched_paras = [b for b in stitched if isinstance(b, ParagraphBlock)]
    assert len(stitched_paras) == 1
    assert "must ensure accessible web" in "".join(r.text for r in stitched_paras[0].runs)

    stitched_tables = [b for b in stitched if isinstance(b, TableBlock)]
    assert len(stitched_tables) == 2, "4-page budget must merge into 1 table; different caption must stay separate"
    # 1 header row + 4 data rows (repeated headers deduplicated across pages 2, 3, 4)
    assert len(stitched_tables[0].rows) == 5

    # 2e. Unicode multiset CJK word recall & >=98% numeric/currency recall
    cjk_native = "数字无障碍合规公告与公开指南数字无障碍合规公告"
    cjk_blocks_full = [ParagraphBlock(id="p-cjk", page=1, runs=[TextRun(text=cjk_native)])]
    cjk_blocks_half = [ParagraphBlock(id="p-cjk-half", page=1, runs=[TextRun(text="数字无障碍合规公告")])]
    rec_full, _, _, _ = compute_word_recall(cjk_native, cjk_blocks_full)
    rec_half, _, _, _ = compute_word_recall(cjk_native, cjk_blocks_half)
    assert rec_full == 1.0
    assert rec_half < 0.6, f"Multiset CJK recall must penalize dropped duplicate chars, got {rec_half}"

    fin_native = "Budget: $1,250,000 | $840,500 | $420,000 | $95,250 | $14,250.00 | 98.5%"
    fin_missing = [
        ParagraphBlock(id="p-fin", page=1, runs=[TextRun(text="Budget: $1,250,000 | $840,500 | $420,000 | $95,250 | 98.5%")])
    ]
    num_rec, _, _, missing_nums = compute_numeric_recall(fin_native, fin_missing)
    assert num_rec < 0.98 and "14250.00" in missing_nums

    # 2f. Offline AcroForm & Flat-Form FormFieldBlock extraction
    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "")
    ast_acro, _, _ = _run(extract_pdf_to_ast(torture.interactive_acroform, tmp_path / "acro"))
    assert ast_acro.document_mode == "web_form"
    assert sum(1 for b in ast_acro.blocks if isinstance(b, FormFieldBlock)) >= 6

    ast_flat, _, _ = _run(extract_pdf_to_ast(torture.flat_printable_form, tmp_path / "flat"))
    assert ast_flat.document_mode == "web_form"
    assert sum(1 for b in ast_flat.blocks if isinstance(b, FormFieldBlock)) >= 4


# ==============================================================================
# 3. 14-COL WIDE FINANCIAL BUDGET: AUTO-LANDSCAPE, <TH Scope=/Row>, ZERO COLUMN SHIFT
# ==============================================================================


def test_03_wide_14col_budget_auto_landscape_row_headers_and_zero_column_shift(
    tmp_path: Path,
) -> None:
    headers = FINANCIAL_BUDGET_14COL_HEADERS
    n_cols = len(headers)  # 14

    rows: list[list[TableCell]] = [
        [TableCell(text=h, is_header=True, header_scope="col") for h in headers],
        # Mid-table spanning sub-header across all 14 columns
        [TableCell(text="PUBLIC SAFETY DIVISION", colspan=n_cols, is_header=True, header_scope="both")],
        # 2-row rowspan group in col 0
        [
            TableCell(text="Police Patrol", rowspan=2, is_header=True, header_scope="row"),
            *[TableCell(text=f"${100 + c * 15}k") for c in range(n_cols - 1)],
        ],
        [
            # Row 2 under rowspan=2: starts at col 1 ($200k MUST stay in col 1 even if flattened!)
            TableCell(text="$200k"),
            *[TableCell(text=f"${210 + c * 10}k") for c in range(n_cols - 2)],
        ],
    ]
    # Add 20 more rows to span multiple pages
    for r in range(20):
        rows.append(
            [
                TableCell(text=f"Unit {r + 1}", is_header=True, header_scope="row"),
                *[TableCell(text=f"${300 + r * 5 + c}k") for c in range(n_cols - 1)],
            ]
        )

    ast = DocumentAST(
        title="City of Oakridge FY2026 14-Column Operating Budget",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Adopted Departmental Appropriations"),
            TableBlock(
                id="t-budget-14",
                caption="Table 1: 14-Column Departmental Operating Budget",
                summary="Fourteen-column financial breakdown across FY23 through FY26.",
                header_rows=1,
                has_row_headers=True,
                rows=rows,
            ),
        ],
    )

    # 3a. Verify rowspan-preserving flattener keeps $200k in col 1 (ZERO left-shift!)
    flat_ast = normalize_ast(ast, flatten_table_spans=True)
    flat_tbl = next(b for b in flat_ast.blocks if isinstance(b, TableBlock))
    assert len(flat_tbl.rows[3]) == n_cols
    assert flat_tbl.rows[3][0].text == "", "Col 0 under rowspan=2 must be empty placeholder"
    assert flat_tbl.rows[3][1].text == "$200k", f"Col 1 shifted! Row 3: {[c.text for c in flat_tbl.rows[3][:3]]}"

    # 3b. Live Typst 0.15.1 + veraPDF v1.30.4 compilation
    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"14-col budget failed: {vp.failed_rules}"

    # Verify auto-landscape page dimensions and zero right-margin text overflow
    with fitz.open(pdf_path) as d:
        landscape_pages = [p for p in d if p.rect.width > p.rect.height]
        assert len(landscape_pages) >= 1, "Expected 14-column table to render on landscape page(s)"
        for p in landscape_pages:
            words = p.get_text("words")
            if words:
                max_x1 = max(w[2] for w in words)
                assert max_x1 <= p.rect.width - 20.0, (
                    f"Text clipped right margin on landscape page: max_x1={max_x1:.1f} > {p.rect.width - 20.0:.1f}"
                )

    # Verify StructTree contains real <TH> with /Scope /Row
    struct_elems = _walk_struct_tree(pdf_path)
    assert any(e["tag"] == "/TH" and e["scope"] == "/Row" for e in struct_elems), (
        "Expected real <TH> with /Scope /Row in StructTreeRoot"
    )


# ==============================================================================
# 4. STEM PAPER: y=mx+b, NESTED \frac/\sqrt, pmatrix, INLINE MATH, FOOTNOTES, CODE, LINKS
# ==============================================================================


def test_04_stem_paper_zero_repair_formula_alt_note_mathml_and_links(tmp_path: Path) -> None:
    # Unit checks on pure-Python recursive-descent LaTeX->Typst converter
    assert "m x" in (latex_to_typst_math(r"y = mx + b") or "")
    quad_typ = latex_to_typst_math(r"x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}")
    assert quad_typ is not None and "frac(" in quad_typ and "sqrt(" in quad_typ and "4 a c" in quad_typ
    mat_typ = latex_to_typst_math(r"\begin{pmatrix} a & b \\ c & d \end{pmatrix}")
    assert mat_typ is not None and "mat(" in mat_typ

    ast = DocumentAST(
        title=STEM_PAPER_FIXTURE_DATA["title"],
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Linear & Quadratic Formulations"),
            ParagraphBlock(
                id="p1",
                runs=[
                    TextRun(text="Relativistic energy satisfies inline equation "),
                    TextRun(
                        text="",
                        math_latex=STEM_PAPER_FIXTURE_DATA["inline_math"]["latex"],
                        math_spoken=STEM_PAPER_FIXTURE_DATA["inline_math"]["spoken_alt"],
                    ),
                    TextRun(text=" as proven in "),
                    TextRun(
                        text=STEM_PAPER_FIXTURE_DATA["hyperlinks"][0][0],
                        href=STEM_PAPER_FIXTURE_DATA["hyperlinks"][0][1],
                        footnote_text=STEM_PAPER_FIXTURE_DATA["footnotes"][0],
                    ),
                    TextRun(text=". Also see "),
                    TextRun(
                        text=STEM_PAPER_FIXTURE_DATA["hyperlinks"][1][0],
                        href=STEM_PAPER_FIXTURE_DATA["hyperlinks"][1][1],
                    ),
                    TextRun(text=" and "),
                    TextRun(
                        text=STEM_PAPER_FIXTURE_DATA["hyperlinks"][2][0],
                        href=STEM_PAPER_FIXTURE_DATA["hyperlinks"][2][1],
                    ),
                    TextRun(text="."),
                ],
            ),
            *[
                MathBlock(id=eq["id"], latex=eq["latex"], spoken_alt=eq["spoken_alt"])
                for eq in STEM_PAPER_FIXTURE_DATA["equations"]
            ],
            CodeBlock(id="code-1", language="python", code=STEM_PAPER_FIXTURE_DATA["code"]),
        ],
    )

    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"STEM paper failed: {vp.failed_rules}"
    assert repair_used is False, "Clean STEM math paper must compile on Pass 1 with repair_used=False"

    with fitz.open(pdf_path) as d:
        all_uris = [lk.get("uri") for p in d for lk in p.get_links() if lk.get("uri")]
        assert len(all_uris) == 3, f"Expected 3 preserved hyperlinks, got {all_uris}"
        full_text = "\n".join(p.get_text() for p in d)
        assert "def solve_quadratic" in full_text and "return ((-b + disc)" in full_text

    struct_elems = _walk_struct_tree(pdf_path)
    assert any(e["tag"] == "/Formula" and e["alt"] for e in struct_elems), "Expected <Formula /Alt> in StructTree"
    assert any(e["tag"] == "/Note" for e in struct_elems), "Expected <Note> footnote tag in StructTree"

    html_doc, _ = compile_wcag_html(ast)
    assert "<math" in html_doc, "Expected W3C MathML <math> in WCAG HTML"
    assert "sr-only" not in html_doc, "Must not double-read MathML with duplicate .sr-only"
    assert 'class="footnotes"' in html_doc


# ==============================================================================
# 5. FORCED BROKEN LATEX MACRO + 3 HYPERLINKS -> TIER-1 SURGICAL REPAIR (3/3 LINKS!)
# ==============================================================================


def test_05_broken_latex_tier1_surgical_repair_preserves_all_3_hyperlinks(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ast = DocumentAST(
        title=BROKEN_LATEX_FIXTURE_DATA["title"],
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="References and Formula"),
            ParagraphBlock(
                id="p-links",
                runs=[
                    TextRun(text="Consult "),
                    TextRun(
                        text=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][0][0],
                        href=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][0][1],
                    ),
                    TextRun(text=", "),
                    TextRun(
                        text=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][1][0],
                        href=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][1][1],
                    ),
                    TextRun(text=", or email "),
                    TextRun(
                        text=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][2][0],
                        href=BROKEN_LATEX_FIXTURE_DATA["hyperlinks"][2][1],
                    ),
                    TextRun(text="."),
                ],
            ),
            MathBlock(
                id="m-broken",
                latex=BROKEN_LATEX_FIXTURE_DATA["broken_latex"],
                spoken_alt=BROKEN_LATEX_FIXTURE_DATA["spoken_alt"],
            ),
        ],
    )

    # Force a real Typst syntax error on Pass 1 for the broken macro so Tier-1 @block:<id> repair executes!
    orig_conv = compiler_typst.latex_to_typst_math

    def _force_typst_math_syntax_err(latex: str) -> str | None:
        if r"\unknownmacro" in latex:
            return "unknown_typst_identifier_xyz(1, )"
        return orig_conv(latex)

    monkeypatch.setattr(compiler_typst, "latex_to_typst_math", _force_typst_math_syntax_err)

    pdf_path, vp, repair_used, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"Surgical repair failed: {vp.failed_rules}"
    assert repair_used is True, "Expected Tier-1 surgical repair to trigger on invalid Typst math"

    with fitz.open(pdf_path) as d:
        uris = [lk.get("uri") for p in d for lk in p.get_links() if lk.get("uri")]
        assert len(uris) == 3, f"Tier-1 surgical repair MUST preserve 3/3 hyperlinks, got {uris}"


# ==============================================================================
# 6. 3-LEVEL NESTED LISTS + tel: + #anchor + '\n1. Not a list' PARAGRAPH ESCAPING
# ==============================================================================


def test_06_nested_lists_tel_anchor_and_no_false_list_in_paragraph(tmp_path: Path) -> None:
    ast = DocumentAST(
        title=NESTED_LISTS_AND_LINKS_FIXTURE_DATA["title"],
        lang="en",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Emergency Checklist"),
            ListBlock(
                id="l-nested",
                ordered=True,
                items=[
                    ListItem(
                        indent=int(it["indent"]),
                        ordered=bool(it["ordered"]),
                        runs=[TextRun(text=str(it["text"]))],
                    )
                    for it in NESTED_LISTS_AND_LINKS_FIXTURE_DATA["list_items"]
                ],
            ),
            ParagraphBlock(
                id="p-links",
                runs=[
                    TextRun(text="Call "),
                    TextRun(text="Campus Safety", href=NESTED_LISTS_AND_LINKS_FIXTURE_DATA["tel_href"]),
                    TextRun(text=" or jump to "),
                    TextRun(text="Section 2", href=NESTED_LISTS_AND_LINKS_FIXTURE_DATA["anchor_href"]),
                    TextRun(text="."),
                ],
            ),
            ParagraphBlock(
                id="p-fake-list",
                runs=[TextRun(text=NESTED_LISTS_AND_LINKS_FIXTURE_DATA["paragraph_with_fake_list"])],
            ),
        ],
    )

    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"Nested lists failed: {vp.failed_rules}"

    struct_elems = _walk_struct_tree(pdf_path)
    # Must have nested <L> elements (depth >= 2) inside the list structure
    l_elems = [e for e in struct_elems if e["tag"] == "/L"]
    assert len(l_elems) >= 2, f"Expected nested <L> tags in StructTreeRoot, got {l_elems}"
    assert any(e["parent_tag"] in ("/LBody", "/LI", "/L") for e in l_elems), (
        f"Expected nested <L> inside list container, got {l_elems}"
    )
    # Top-level <L> count must be exactly 1 (zero false <L> spawned by '\n1. Not a list' in paragraph)
    top_level_lists = [e for e in l_elems if e["parent_tag"] not in ("/LBody", "/LI", "/L")]
    assert len(top_level_lists) == 1, f"Expected exactly 1 top-level <L>, got {len(top_level_lists)}"

    with fitz.open(pdf_path) as d:
        uris = [lk.get("uri") for p in d for lk in p.get_links() if lk.get("uri")]
        assert any(u.startswith("tel:") for u in uris), f"Expected tel: link in PDF, got {uris}"

    html_doc, _ = compile_wcag_html(ast)
    assert 'href="tel:+1-555-0199"' in html_doc
    assert 'href="#section-2"' in html_doc
    assert html_doc.count("<ol>") >= 1 and html_doc.count("<ul>") >= 1


# ==============================================================================
# 7. MULTILINGUAL RTL ARABIC + HEBREW + CJK + CYRILLIC + DEVANAGARI
# ==============================================================================


def test_07_multilingual_rtl_arabic_and_six_scripts_zero_verapdf_errors(tmp_path: Path) -> None:
    # 7a. Arabic RTL document
    ar_ast = DocumentAST(
        title=MULTILINGUAL_SAMPLES["ar"],
        lang="ar",
        blocks=[
            HeadingBlock(id="h-ar", level=2, text=MULTILINGUAL_SAMPLES["ar"]),
            ParagraphBlock(id="p-ar", runs=[TextRun(text=MULTILINGUAL_SAMPLES["ar"])]),
        ],
    )
    ar_dir = tmp_path / "ar"
    ar_dir.mkdir(parents=True, exist_ok=True)
    ar_pdf, ar_vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(ar_ast, ar_dir))
    assert ar_vp.is_compliant is True and ar_vp.failed_checks == 0, f"Arabic RTL failed: {ar_vp.failed_rules}"
    ar_html, _ = compile_wcag_html(ar_ast)
    assert 'lang="ar"' in ar_html and 'dir="rtl"' in ar_html

    # 7b. Hebrew + CJK + Japanese + Cyrillic + Devanagari
    multi_ast = DocumentAST(
        title="Multilingual Public Notice",
        lang="en",
        blocks=[
            HeadingBlock(id="h-multi", level=2, text="Translated Notices"),
            ParagraphBlock(id="p-he", runs=[TextRun(text=MULTILINGUAL_SAMPLES["he"], lang="he")]),
            ParagraphBlock(id="p-zh", runs=[TextRun(text=MULTILINGUAL_SAMPLES["zh"], lang="zh")]),
            ParagraphBlock(id="p-ja", runs=[TextRun(text=MULTILINGUAL_SAMPLES["ja"], lang="ja")]),
            ParagraphBlock(id="p-ru", runs=[TextRun(text=MULTILINGUAL_SAMPLES["ru"], lang="ru")]),
            ParagraphBlock(id="p-hi", runs=[TextRun(text=MULTILINGUAL_SAMPLES["hi"], lang="hi")]),
        ],
    )
    multi_dir = tmp_path / "multi"
    multi_dir.mkdir(parents=True, exist_ok=True)
    m_pdf, m_vp, _mrep, _msha = _run(build_and_verify_zero_error_pdf(multi_ast, multi_dir))
    assert m_vp.is_compliant is True and m_vp.failed_checks == 0, f"Multilingual failed: {m_vp.failed_rules}"


# ==============================================================================
# 8. 20-FIGURE DOC: SLIM AST (<500 KB, 0 BASE64), CANVAS-SAFE SNIPPET, JPEG HTML & BUNDLE.ZIP
# ==============================================================================


def test_08_twenty_figures_slim_ast_zero_base64_canvas_and_bundle_zip(tmp_path: Path) -> None:
    fig_dir = tmp_path / "figs"
    fig_dir.mkdir()
    fig_paths: dict[str, Path] = {}
    fig_blocks: list[Any] = [HeadingBlock(id="h1", level=2, text="Visual Metrics Compendium")]

    for i in range(1, 21):
        fid = f"fig-{i}"
        p = _make_distinct_chart_png(fig_dir / f"{fid}.png", i)
        fig_paths[fid] = p
        fig_blocks.append(
            FigureBlock(
                id=fid,
                page=(i + 1) // 2,
                image_r2_key=f"figures/{fid}.png",
                image_data_uri=None,
                alt_text=f"Bar chart {i} showing quarterly ADA compliance metrics.",
                caption=f"Figure {i}: District {i} quarterly trend.",
                is_decorative=False,
            )
        )

    ast = DocumentAST(title="20-Figure Annual Visual Report", lang="en", blocks=fig_blocks)
    serialized = ast.model_dump_json()
    assert len(serialized.encode("utf-8")) < 500 * 1024, "Slim AST must be < 500 KB"
    assert "data:image/" not in serialized, "Slim AST must contain ZERO base64 data:image/ URIs"

    standalone_html, canvas_html = compile_wcag_html(ast, figure_local_paths=fig_paths)
    assert "data:image/" not in canvas_html, "Canvas LMS snippet MUST contain zero data:image/ URIs"
    assert "figures/fig-1.jpg" in canvas_html and "figures/fig-20.jpg" in canvas_html
    assert "data:image/jpeg;base64," in standalone_html, "Standalone HTML should transcode large PNGs to JPEG"

    zip_bytes = build_bundle_zip(
        pdf_bytes=b"%PDF-1.7\n%%EOF",
        html_bytes=standalone_html.encode("utf-8"),
        canvas_html_bytes=canvas_html.encode("utf-8"),
        cert_bytes=b"%PDF-1.7\nCERT\n%%EOF",
        figure_local_paths=fig_paths,
    )
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        names = set(zf.namelist())
        assert {"accessible.pdf", "accessible.html", "canvas-snippet.html", "compliance-certificate.pdf"} <= names
        for i in range(1, 21):
            assert f"figures/fig-{i}.jpg" in names


# ==============================================================================
# 9. SCRIPT-FREE ACCESSIBLE WEB FORM + 0-ERROR PDF REFERENCE COPY
# ==============================================================================


def test_09_script_free_web_form_and_pdf_reference_copy_zero_errors(tmp_path: Path) -> None:
    ast = DocumentAST(
        title="Municipal Event Permit Application",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Applicant Information"),
            FormFieldBlock(
                id="f1",
                field_name="full_name",
                label="Full Legal Name",
                field_type="text",
                required=True,
                section="Applicant Information",
                help_text="Enter your name as printed on your ID.",
            ),
            FormFieldBlock(
                id="f2",
                field_name="email",
                label="Email Address",
                field_type="email",
                required=True,
                section="Applicant Information",
            ),
            FormFieldBlock(
                id="f3",
                field_name="event_type",
                label="Event Category",
                field_type="radio",
                options=["Parade", "Street Fair", "Concert"],
                section="Event Details",
            ),
            FormFieldBlock(
                id="f4",
                field_name="signature",
                label="Applicant Signature",
                field_type="signature",
                required=True,
                section="Certification",
            ),
        ],
    )

    wf_html = compile_accessible_web_form(ast)
    assert "<script" not in wf_html.lower(), "Web form MUST be 100% script-free (0 <script> tags)"
    assert "<form " in wf_html and "<fieldset>" in wf_html and "<legend>" in wf_html
    assert "<label for=" in wf_html and "aria-describedby=" in wf_html and "@media print" in wf_html

    pdf_path, vp, _rep, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, f"Form PDF reference failed: {vp.failed_rules}"


# ==============================================================================
# 10. END-TO-END ASYNC /compile WITH ast_read_url + PREFIX URLS + compile_complete CALLBACK
# ==============================================================================


def test_10_async_compile_endpoint_ast_read_url_prefix_uploads_and_callback(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    fig_png = _make_distinct_chart_png(tmp_path / "src_fig.png", 7, size=(400, 220))
    ast = DocumentAST(
        title="Async Compile V2 End-to-End Test",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", level=2, text="Overview"),
            ParagraphBlock(id="p1", runs=[TextRun(text="Verified async compilation via R2 prefix URLs.")]),
            FigureBlock(
                id="fig-1",
                page=1,
                image_r2_key="figures/fig-1.png",
                alt_text="Sample bar chart for async compile test.",
            ),
            FormFieldBlock(id="ff-1", field_name="applicant", label="Applicant Name", field_type="text", required=True),
        ],
    )
    ast_json_bytes = ast.model_dump_json().encode("utf-8")

    uploaded: dict[str, tuple[bytes, str]] = {}
    callbacks: list[dict[str, Any]] = []

    async def _fake_download(url: str, dest: Path, *, max_bytes: int | None = None) -> int:
        if "ast.json" in url:
            dest.write_bytes(ast_json_bytes)
            return len(ast_json_bytes)
        if "fig-1.png" in url:
            data = fig_png.read_bytes()
            dest.write_bytes(data)
            return len(data)
        raise AssertionError(f"Unexpected download URL: {url}")

    async def _fake_upload(url: str, data: bytes, content_type: str) -> None:
        qs = parse_qs(urlparse(url).query)
        subkey = qs.get("subkey", [""])[0]
        uploaded[subkey] = (data, content_type)

    async def _fake_callback(cb_url: str | None, cb_secret: str | None, payload: dict[str, Any]) -> None:
        callbacks.append(payload)

    monkeypatch.setattr(main, "_download_to_file", _fake_download)
    monkeypatch.setattr(main, "_upload_bytes", _fake_upload)
    monkeypatch.setattr(main, "_send_progress_callback", _fake_callback)

    req = CompileRequest(
        document_id="doc-async-v2",
        ast=None,
        ast_read_url="https://example.test/api/internal/r2?token=tok_ast&ast.json",
        asset_read_prefix_url="https://example.test/api/internal/r2?token=tok_read",
        asset_upload_prefix_url="https://example.test/api/internal/r2?token=tok_write",
        output_version=2,
        source_sha256="e" * 64,
        audit_before_failed_checks=19,
        callback_url="https://example.test/api/engine/callback",
        callback_secret="secret-123",
    )

    res = _run(main.compile_endpoint(req))
    assert res.verified_zero_errors is True, f"Async compile failed: {res.error}"
    assert res.verapdf_after.failed_checks == 0
    assert res.zip_size_bytes > 0
    assert res.webform_size_bytes > 0

    expected_subkeys = {
        "outputs/v2/accessible.pdf",
        "outputs/v2/accessible.html",
        "outputs/v2/canvas-snippet.html",
        "outputs/v2/web-form.html",
        "outputs/v2/compliance-certificate.pdf",
        "outputs/v2/bundle.zip",
    }
    assert expected_subkeys <= set(uploaded.keys()), f"Missing uploaded subkeys: {expected_subkeys - set(uploaded.keys())}"

    assert len(callbacks) == 1
    cb = callbacks[0]
    assert cb["event"] == "compile_complete"
    assert cb["output_version"] == 2
    assert cb["verified_zero_errors"] is True
    assert cb["output_keys"]["pdf"] == "outputs/v2/accessible.pdf"
    assert cb["output_keys"]["zip"] == "outputs/v2/bundle.zip"
    assert (cb["output_keys"].get("webform") or cb["output_keys"].get("web_form")) == "outputs/v2/web-form.html"


def test_p1_compliance_certificate_typst_rendering_and_escaping(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app import compiler_typst
    from app.schemas import VeraPdfSummary

    captured: dict[str, str] = {}

    async def _fake_compile(typ_path: Path, out_pdf_path: Path, *, use_a11y_extras: bool = True) -> None:
        captured["typ"] = typ_path.read_text(encoding="utf-8")
        out_pdf_path.write_bytes(b"%PDF-1.7\n%%EOF")

    monkeypatch.setattr(compiler_typst, "compile_typst_to_pdf_ua1", _fake_compile)

    cert_pdf = _run(
        compiler_typst.compile_compliance_certificate(
            work_dir=tmp_path,
            document_title="Budget #42 ($1.8M) [FY_2026] — Annual Report",
            source_sha256="a" * 64,
            remediated_sha256="223058f9" + "0" * 56,
            before_failed_checks=1280,
            after_verapdf=VeraPdfSummary(
                is_compliant=True,
                passed_rules=106,
                failed_rules_count=0,
                passed_checks=35918,
                failed_checks=0,
                profile="PDF/UA-1 validation profile",
            ),
            source_filename="04_scanned_eric_ed359965.pdf",
            page_count=13,
            document_lang="en-US",
            output_version=2,
            structure_summary="15 headings · 3 tables · 3 figures",
        )
    )
    assert cert_pdf.exists()
    typ = captured["typ"]
    assert r"CERT\-223058F9\-V2" in typ
    assert "Certificate of Conformance" in typ
    assert "35,918" in typ
    assert "106 rules" in typ
    assert "1,280" in typ
    assert r"PDF\/UA\-1 (ISO 14289\-1)" in typ
    assert r"English (en\-US)" in typ
    assert "15 headings · 3 tables · 3 figures" in typ
    assert r"\#42" in typ and r"\$1.8M" in typ and r"\[FY\_2026\]" in typ
