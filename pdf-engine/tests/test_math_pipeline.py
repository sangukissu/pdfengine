"""Regression and negative-control tests for TeX font decoding, math layout, plot descriptions, and equation checks."""
from __future__ import annotations

import asyncio
import json
from pathlib import Path

import pymupdf as fitz

from app.compiler_html import compile_wcag_html
from app.compiler_typst import compile_typst_to_pdf_ua1, generate_typst_source
from app.latex_to_typst import latex_to_clean_unicode, latex_to_typst_math
from app.math_layout import extract_math_page_blocks
from app.math_speech import latex_to_spoken
from app.plot_description import describe_vector_plot
from app.schemas import DocumentAST, MathBlock, ParagraphBlock, TextRun
from app.source_layout import add_plot_crops, plots
from app.tex_fonts import decode_tex_span

from equation_checks import check_equations


def test_tex_font_decoding_only_touches_cmex_not_prose():
    assert decode_tex_span("FMNLKN+CMEX10", "Z") == "∫"
    assert decode_tex_span("CMEX10", "RR") == "∫∫"
    assert decode_tex_span("CMEX10", "[") == "⋃"
    assert decode_tex_span("CMEX10", "\\") == "⋂"
    assert decode_tex_span("CMEX10", "\x12\x13") == "()"
    assert decode_tex_span("EUEX10", "X") == "∑"
    # Negative controls: ordinary fonts carrying literal Z, R, [, \ must stay verbatim
    for prose_font in ("Helvetica", "Times-Roman", "CMR12", "NimbusSanL-Regu", "ABCDEF+Inter-Regular"):
        assert decode_tex_span(prose_font, "Zebra R [item] \\path") == "Zebra R [item] \\path"


def test_math_speech_and_clean_unicode_preserve_operators():
    q = r"\left(\frac{f(x)}{g(x)}\right)' = \frac{f'(x)g(x) - f(x)g'(x)}{(g(x))^{2}}"
    sp = latex_to_spoken(q)
    assert "start fraction f of x over g of x end fraction" in sp
    assert "close parenthesis prime equals" in sp
    assert "open parenthesis g of x close parenthesis squared" in sp

    u = r"A_{1} \cup \cdots \cup A_{n} = \bigcup_{i=1}^{n} A_{i}"
    sp_u = latex_to_spoken(u)
    assert "A sub 1 union dot dot dot union A sub n equals union from i equals 1 to n of A sub i" == sp_u
    assert "\\" not in latex_to_clean_unicode(u)

    assert latex_to_spoken(r"\overline{A}") == "A bar"
    assert "\\" not in latex_to_clean_unicode(r"\iint f(x, y)\,dx\,dy")
    assert "\\" not in latex_to_clean_unicode(r"\Omega^{c} = \emptyset")
    assert latex_to_typst_math(r"12\sqrt{x}") == "12 sqrt(x)"


def test_math_layout_recovers_fraction_overbar_and_ignores_prose_table():
    with fitz.open() as doc:
        # Page 1: synthetic math page with stacked fraction bar, superscript, and overbar
        p1 = doc.new_page()
        p1.insert_text((72, 100), "Evaluate the ratio:", fontsize=12)
        p1.insert_text((90, 128), "1", fontsize=9)
        p1.draw_line((86, 131), (100, 131), width=0.6)
        p1.insert_text((90, 141), "x", fontsize=9)
        p1.insert_text((106, 135), "+ 2x", fontsize=12)
        p1.insert_text((131, 129), "3", fontsize=8)
        # Overbar above italic A (and subscripted italic variable to trigger math gate cleanly in Base-14)
        p1.insert_text((72, 175), "Complement:", fontsize=12)
        p1.draw_line((150, 163), (160, 163), width=0.6)
        p1.insert_text((151, 175), "A", fontsize=12, fontname="tiit")
        p1.insert_text((168, 175), "=", fontsize=12)
        p1.insert_text((180, 175), "B", fontsize=12, fontname="tiit")
        p1.insert_text((188, 179), "1", fontsize=8)
        res = extract_math_page_blocks(p1, 1, p1.get_text("dict")["blocks"], median_size=12.0)
        assert res is not None
        blocks, _ = res
        all_latex = " ".join(
            b.latex if isinstance(b, MathBlock) else " ".join(r.math_latex or "" for r in b.runs)
            for b in blocks if isinstance(b, (MathBlock, ParagraphBlock))
        )
        assert r"\frac{1}{x}" in all_latex
        assert "^{3}" in all_latex
        assert r"\overline{A}" in all_latex

        # Page 2: neighboring non-math prose + ruled table MUST return None
        p2 = doc.new_page()
        p2.insert_text((72, 80), "Notice: Zoning Review R and Zone Z", fontsize=12)
        p2.draw_line((70, 100), (260, 100), width=0.8)
        p2.draw_line((70, 120), (260, 120), width=0.8)
        p2.draw_line((70, 140), (260, 140), width=0.8)
        p2.draw_line((70, 100), (70, 140), width=0.8)
        p2.draw_line((260, 100), (260, 140), width=0.8)
        p2.insert_text((80, 114), "Aspirin", fontsize=11)
        p2.insert_text((80, 134), "Ibuprofen", fontsize=11)
        assert extract_math_page_blocks(p2, 2, p2.get_text("dict")["blocks"], median_size=11.0) is None


def test_plot_description_handles_curves_and_declines_ambiguous():
    with fitz.open() as doc:
        page = doc.new_page()
        # Frame 1: constant horizontal green line above x-axis
        for x in (40, 180):
            for offset in (0, 50, 100):
                page.draw_line((x, 40 + offset), (x + 100, 40 + offset), width=0.2)
                page.draw_line((x + offset, 40), (x + offset, 140), width=0.2)
        page.draw_line((42, 65), (138, 65), color=(0, 1, 0), width=2.2)
        # Frame 2: parabola with minimum at center below horizontal axis
        pts = [(182 + i * 4.8, 120 - 0.35 * ((i - 10) ** 2)) for i in range(21)]
        page.draw_polyline(pts, color=(0, 0, 1), width=2.2)
        drawings = page.get_drawings()
        frames = plots(page, drawings)
        assert len(frames) == 2
        d1 = describe_vector_plot(frames[0], drawings)
        d2 = describe_vector_plot(frames[1], drawings)
        assert d1 and "horizontal" in d1 and "above the horizontal axis" in d1
        assert d2 and "minimum" in d2 and "vertical axis" in d2

        # Negative control: adding a second curve inside frame 2 must fail closed (None)
        page.draw_line((182, 130), (278, 50), color=(1, 0, 0), width=2.2)
        assert describe_vector_plot(frames[1], page.get_drawings()) is None


def test_verify_equations_negative_controls(tmp_path: Path):
    """Negative controls required by AGENT_HANDOFF 4A.2: missing speech, scrambled order, missing operators, non-math."""
    ast = DocumentAST(
        title="Calculus Control",
        blocks=[
            ParagraphBlock(
                id="p1-b1",
                page=1,
                runs=[
                    TextRun(text="Evaluate "),
                    TextRun(text="1/x", math_latex=r"\frac{1}{x}", math_spoken="1 over x"),
                    TextRun(text=" and "),
                    TextRun(text="∫ x dx", math_latex=r"\int x\,dx", math_spoken="integral of x d x"),
                ],
            ),
        ],
    )
    out = tmp_path / "outputs" / "v1"
    out.mkdir(parents=True)
    typ = tmp_path / "doc.typ"
    typ.write_text(generate_typst_source(ast, work_dir=tmp_path), encoding="utf8")
    asyncio.run(compile_typst_to_pdf_ua1(typ, out / "accessible.pdf"))
    html_s, canvas_s = compile_wcag_html(ast)
    (out / "accessible.html").write_text(html_s, encoding="utf8")
    (out / "canvas-snippet.html").write_text(canvas_s, encoding="utf8")
    blocks = [b.model_dump() for b in ast.blocks]

    # Baseline passes
    assert check_equations(
        tmp_path, blocks, [1],
        required_operators=[("fraction", r"\frac{1}{x}", "1 over x"), ("integral", r"\int", "integral")],
        min_per_page={1: 2},
    ) == []

    # 1. Missing speech fails
    no_speech = json.loads(json.dumps(blocks))
    no_speech[0]["runs"][1]["math_spoken"] = ""
    errs = check_equations(tmp_path, no_speech, [1])
    assert any("missing speech" in e for e in errs)

    # 2. Scrambled order fails
    swapped = json.loads(json.dumps(blocks))
    swapped[0]["runs"][1], swapped[0]["runs"][3] = swapped[0]["runs"][3], swapped[0]["runs"][1]
    errs = check_equations(tmp_path, swapped, [1])
    assert any("differ from review order" in e for e in errs)

    # 3. Missing required operator fails
    errs = check_equations(tmp_path, blocks, [1], required_operators=[("double integral", r"\iint", "double integral")])
    assert any("missing required mathematical operator: double integral" in e for e in errs)

    # 4. Nearby non-math case: zero equations when no math page is required returns no errors
    prose_blocks = [ParagraphBlock(id="p1-b1", page=1, runs=[TextRun(text="Office hours are Monday 2-4 pm.")]).model_dump()]
    assert check_equations(tmp_path, prose_blocks, []) == []


def test_export_inventory_separates_mathml_limit_and_fraction_tokens():
    from app.export_inventory import read_html

    markup = (
        '<p><math xmlns="http://www.w3.org/1998/Math/MathML">'
        '<msubsup><mo>&#x222B;</mo><mrow><mi>a</mi></mrow><mrow><mi>b</mi></mrow></msubsup>'
        '<mi>f</mi><mo>(</mo><mi>x</mi><mo>)</mo><mi>d</mi><mi>x</mi>'
        '</math></p>'
        '<p><math xmlns="http://www.w3.org/1998/Math/MathML">'
        '<munderover><mo>&#x22C3;</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover>'
        '<msub><mi>A</mi><mi>i</mi></msub>'
        '</math></p>'
    )
    text = "".join(read_html(markup).text)
    assert "abf" not in text
    assert "1nai" not in text
    assert "a" in text.split() and "b" in text.split() and "n" in text.split()
    assert "Ai" in text

    set_markup = (
        '<p><math xmlns="http://www.w3.org/1998/Math/MathML">'
        '<mrow><mo>{</mo><mn>1</mn><mo>,</mo><mn>2</mn><mo>,</mo><mn>3</mn><mo>}</mo>'
        '<mn>1,000</mn></mrow>'
        '</math></p>'
    )
    set_text = "".join(read_html(set_markup).text)
    assert "1, 2, 3" in set_text
    assert "1,000" in set_text

    mtext_markup = (
        '<p><math xmlns="http://www.w3.org/1998/Math/MathML">'
        '<msup><mi>B</mi><mi>c</mi></msup><mspace width="1em"/><mtext>prove this</mtext>'
        '</math></p>'
    )
    mtext_out = "".join(read_html(mtext_markup).text)
    assert "Bcprove" not in mtext_out
    assert "prove this" in mtext_out

    thin_kerning_markup = (
        '<p><math xmlns="http://www.w3.org/1998/Math/MathML">'
        '<mrow><mi>d</mi><mi>x</mi><mspace width="0.167em"/><mi>d</mi><mi>y</mi></mrow>'
        '</math></p>'
    )
    assert "dxdy" in "".join(read_html(thin_kerning_markup).text)


def test_compilers_handle_edited_blank_and_auto_spoken_math():
    from app.compiler_html import _render_math_html
    from app.compiler_typst import _render_inline_math_typst, _render_math_block_typst
    from app.schemas import MathBlock

    assert _render_math_html("", "", display=True) == ""
    assert _render_math_block_typst(MathBlock(id="m0", page=1, latex="  ", spoken_alt="")) == ""
    assert _render_inline_math_typst("   ", "") == ""

    html_simple = _render_math_html(r"\frac{a}{b}", "", display=True)
    assert 'aria-label="a over b"' in html_simple
    assert "Mathematical expression:" not in html_simple

    html_compound = _render_math_html(r"\frac{a+b}{c}", "", display=True)
    assert 'aria-label="start fraction a plus b over c end fraction"' in html_compound

    typst_blk = _render_math_block_typst(MathBlock(id="m1", page=1, latex=r"\sqrt{x}", spoken_alt=""))
    assert 'alt: "square root of x"' in typst_blk

    typst_inl = _render_inline_math_typst(r"x^{2}", "")
    assert 'alt: "x squared"' in typst_inl


def test_typst_literal_url_in_spanish_avoids_repeated_hyphen_rule():
    from app.compiler_typst import _render_runs_typst
    from app.schemas import TextRun

    runs = [
        TextRun(text="Ver en ", lang="es"),
        TextRun(
            text="https://example.gov/ad-3027.pdf",
            href="https://example.gov/ad-3027.pdf",
            lang="es",
        ),
    ]
    out = _render_runs_typst(runs)
    assert '#text(lang: "es")[Ver en ]' in out
    assert '#link("https://example.gov/ad-3027.pdf")[#text(lang: "en")[https:\\/\\/example.gov\\/ad\\-3027.pdf]]' in out


def test_math_layout_declines_two_column_prose_and_prose_footnote_scripts(tmp_path):
    from app.math_atoms import _Atom, _attach_scripts
    from app.math_layout import page_has_math_layout

    # Synthetic two-column page with a stray math symbol must decline flat math_layout
    pdf = tmp_path / "twocol.pdf"
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    for row in range(18):
        y = 100 + row * 18
        page.insert_text((50, y), f"Left column paragraph line {row} with sample words.", fontsize=10)
        page.insert_text((320, y), f"Right column paragraph line {row} with 2× more words.", fontsize=10)
    doc.save(pdf)
    doc.close()
    with fitz.open(pdf) as check:
        p = check[0]
        assert page_has_math_layout(p, p.get_text("dict")["blocks"]) is False

    # Ordinary upright prose word + footnote digit or URL must never become a math script
    atoms = [
        _Atom(kind="span", x0=50, y0=100, x1=110, y1=110, mid_y=105, size=10, text="competitions"),
        _Atom(kind="span", x0=111, y0=96, x1=116, y1=103, mid_y=99.5, size=7, text="1"),
    ]
    attached = _attach_scripts(atoms)
    assert len(attached) == 2 and attached[0].sup_latex == ""


def test_aligned_math_splitting_algebraic_promotion_and_whitespace_run_preservation():
    from app.compiler_html import _latex_to_mathml
    from app.math_speech import promote_algebraic_runs, split_aligned_latex
    from app.normalizer import _clean_runs
    from app.schemas import TextRun

    # 1. Multi-line aligned LaTeX splits cleanly and never emits unescaped <mi>&</mi>
    aligned = r"\begin{aligned} A \cap (B \cup C) &= (A \cap B) \cup (A \cap C) \\ A \cup (B \cap C) &= (A \cup B) \cap (A \cup C) \end{aligned}"
    lines = split_aligned_latex(aligned)
    assert len(lines) == 2
    assert "&" not in lines[0] and "&" not in lines[1]
    mml = _latex_to_mathml(aligned, display=True)
    assert mml is not None and "<mi>&</mi>" not in mml

    # 2. Algebraic sup runs promote to math_latex + spoken; prose footnotes and ordinals stay plain
    promoted = promote_algebraic_runs([TextRun(text="7x"), TextRun(text="11", sup=True), TextRun(text=" + x"), TextRun(text="3/2", sup=True)])
    assert len(promoted) == 1 and promoted[0].math_latex == "7x^{11} + x^{3/2}"
    assert "3 over 2" in (promoted[0].math_spoken or "")

    prose_footnote = [TextRun(text="competitions"), TextRun(text="1", sup=True)]
    kept_footnote = promote_algebraic_runs(prose_footnote)
    assert all(r.math_latex is None for r in kept_footnote)

    ordinal = [TextRun(text="2"), TextRun(text="nd", sup=True), TextRun(text=" place")]
    kept_ord = promote_algebraic_runs(ordinal)
    assert all(r.math_latex is None for r in kept_ord)

    # 3. Whitespace separator run between sibling link runs is preserved
    cleaned = _clean_runs([
        TextRun(text="Chapter 1", href="#page-12"),
        TextRun(text="   "),
        TextRun(text="1.4 Set Theory", href="#page-12"),
    ])
    assert "".join(r.text for r in cleaned) == "Chapter 1 1.4 Set Theory"


def test_canonicalize_latex_clear_speech_subscripts_and_chained_inequalities():
    from app.math_speech import canonicalize_latex, ensure_clear_math_speech, promote_algebraic_runs
    from app.schemas import TextRun

    # 1. Canonical LaTeX conversions
    assert canonicalize_latex(r"\int \int f(x, y) \, dx \, dy") == r"\iint f(x, y) \, dx \, dy"
    assert canonicalize_latex(r"\bar{A}") == r"\overline{A}"
    assert canonicalize_latex(r"\bigcup_{i=1}^n A_i") == r"\bigcup_{i=1}^{n} A_i"
    assert canonicalize_latex(r"\bigcap_{i=1}^n A_i") == r"\bigcap_{i=1}^{n} A_i"
    # Definite separate integrals must stay distinct
    assert canonicalize_latex(r"\int_a^b \int_c^d f(x,y) dx dy") == r"\int_{a}^{b} \int_{c}^{d} f(x,y) dx dy"

    # 2. Compound fraction ClearSpeak upgrade vs non-fraction preservation
    q_latex = r"\left(\frac{f(x)}{g(x)}\right)' = \frac{f'(x)g(x) - f(x)g'(x)}{(g(x))^2}"
    upgraded = ensure_clear_math_speech(q_latex, "The derivative of f of x over g of x")
    assert "start fraction f of x over g of x end fraction" in upgraded.lower()
    # Non-fraction custom human/model speech is preserved untouched
    assert ensure_clear_math_speech(r"A \cup B", "A union B") == "A union B"

    # 3. Inline algebraic variable subscripts promote cleanly; chemistry/prose stay plain
    sub_runs = promote_algebraic_runs([
        TextRun(text="A"), TextRun(text="i", sub=True),
        TextRun(text=", "), TextRun(text="B"), TextRun(text="i", sub=True),
        TextRun(text=" and "), TextRun(text="C"), TextRun(text="i", sub=True),
        TextRun(text=": event"),
    ])
    math_subs = [r.math_latex for r in sub_runs if r.math_latex]
    assert math_subs == ["A_{i}", "B_{i}", "C_{i}"]

    h2o = promote_algebraic_runs([TextRun(text="H"), TextRun(text="2", sub=True), TextRun(text="O")])
    assert all(r.math_latex is None for r in h2o)
    co2 = promote_algebraic_runs([TextRun(text="CO"), TextRun(text="2", sub=True)])
    assert all(r.math_latex is None for r in co2)

    # 4. Inline chained inequalities promote cleanly; single comparisons stay plain
    ineq = promote_algebraic_runs([
        TextRun(text=" over an area like 0 < "),
        TextRun(text="x", italic=True),
        TextRun(text=" < "),
        TextRun(text="y", italic=True),
        TextRun(text=" < 1."),
    ])
    math_ineqs = [r for r in ineq if r.math_latex]
    assert len(math_ineqs) == 1
    assert math_ineqs[0].math_latex == "0 < x < y < 1"
    assert "0 less than x less than y less than 1" in (math_ineqs[0].math_spoken or "")

    single_cmp = promote_algebraic_runs([TextRun(text="score > 50 or p < 0.05")])
    assert all(r.math_latex is None for r in single_cmp)

    # 5. Legacy broken-encoding font mojibake and operator-attached superscripts must stay plain
    mojibake = promote_algebraic_runs([
        TextRun(text="M ¼ ð m 1 m 2 Þ"),
        TextRun(text="3", sup=True),
        TextRun(text="="),
        TextRun(text="5", sup=True),
    ])
    assert all(r.math_latex is None for r in mojibake)
    op_sup = promote_algebraic_runs([TextRun(text="96 -"), TextRun(text="8", sup=True)])
    assert all(r.math_latex is None for r in op_sup)
