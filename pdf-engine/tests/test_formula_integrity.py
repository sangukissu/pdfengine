"""Regression checks from editor serialization through PDF and both HTML outputs."""
import asyncio
from xml.etree import ElementTree as ET

from app.compiler_html import compile_wcag_html, _latex_to_mathml
from app.compiler_typst import compile_typst_to_pdf_ua1, generate_typst_source
from app.math_environments import grid_rows, split_aligned_latex
from app.normalizer import normalize_ast
from app.schemas import DocumentAST, MathBlock, ParagraphBlock, TextRun
from equation_checks import check_equations


def _export(folder, blocks):
    doc = normalize_ast(DocumentAST(title="Math", blocks=blocks), repair_mode=False)
    out = folder / "outputs/v1"
    out.mkdir(parents=True)
    typ = folder / "review.typ"
    typ.write_text(generate_typst_source(doc, folder), encoding="utf8")
    asyncio.run(compile_typst_to_pdf_ua1(typ, out / "accessible.pdf"))
    for name, markup in zip(("accessible.html", "canvas-snippet.html"), compile_wcag_html(doc), strict=True):
        (out / name).write_text(markup, encoding="utf8")
    reviewed = [b.model_dump() for b in doc.blocks]
    assert check_equations(folder, reviewed, [1]) == []
    return reviewed


def test_formula_edit_regenerates_speech_and_keeps_manual_replacement(tmp_path):
    reviewed = _export(tmp_path, [
        ParagraphBlock(id="p", runs=[TextRun(text="Find "), TextRun(text="x^3", math_latex="x^3")]),
        MathBlock(id="m", latex="x^3", spoken_alt=""),
        MathBlock(id="n", latex="x^3", spoken_alt="x to the third power"),
    ])
    assert reviewed[0]["runs"][1]["math_spoken"] == "x cubed"
    assert reviewed[1]["spoken_alt"] == "x cubed"
    assert reviewed[2]["spoken_alt"] == "x to the third power"


def test_same_labels_and_counts_cannot_hide_changed_review_or_export(tmp_path):
    reviewed = _export(tmp_path, [MathBlock(id="m", latex="9x^{7}", spoken_alt="nine x to the seventh")])
    reviewed[0]["latex"] = "9x^{9}"
    errors = check_equations(tmp_path, reviewed, [1])
    for fmt in ("PDF", "accessible.html", "canvas-snippet.html"):
        assert any(f"{fmt} formula 1" in e for e in errors)
    reviewed[0]["latex"] = "9x^{7}"
    path = tmp_path / "outputs/v1/canvas-snippet.html"
    path.write_text(path.read_text(encoding="utf8").replace("msup", "msub"), encoding="utf8")
    assert check_equations(tmp_path, reviewed, [1]) == ["canvas-snippet.html formula 1 MathML differs from review"]


def test_matrix_and_piecewise_keep_each_cell_and_speech(tmp_path):
    matrix = r"\begin{pmatrix}1&2\\3&4\end{pmatrix}"
    cases = r"\begin{cases}x&x>0\\0&x\le0\end{cases}"
    reviewed = _export(tmp_path, [
        MathBlock(id="m", latex=matrix, spoken_alt=""),
        MathBlock(id="c", latex=cases, spoken_alt=""),
    ])
    assert "row 1, 1, 2. row 2, 3, 4" in reviewed[0]["spoken_alt"]
    assert "case 1, x, x greater than 0" in reviewed[1]["spoken_alt"]
    for expr, expected in [(matrix, [["1", "2"], ["3", "4"]]), (cases, [["x", "x>0"], ["0", "x≤0"]])]:
        tree = ET.fromstring(_latex_to_mathml(expr))
        rows = [["".join(cell.itertext()) for cell in row] for row in tree.findall(".//{*}mtr")]
        assert rows == expected


def test_alignment_tabs_do_not_consume_nested_grids_or_escaped_ampersands():
    matrix = r"\begin{bmatrix}a&b\\c&d\end{bmatrix}"
    aligned = r"\begin{aligned} M &= " + matrix + r"\\[4pt] y &= x \end{aligned}"
    assert split_aligned_latex(aligned) == ["M = " + matrix, "y = x"]
    assert grid_rows(r"a\&b & \text{A \& B}") == [[r"a\&b", r"\text{A \& B}"]]
