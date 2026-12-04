"""P4: the rebuilt PDF is the same document as the source, in structure and in look.

veraPDF only proves the tags are valid. These tests pin what it cannot see:
  1. Lists keep the source's own labels ("[1]", "7.") and survive page breaks as one list.
  2. Section headings keep one level per depth ("8.1" and "8.2" are siblings).
  3. The typeface class, size, justification, paper and coloured words carry over,
     with colours darkened to pass contrast and never the only cue.
  4. Word's Symbol-font bullets don't mark a clean page as garbled text.
"""

from __future__ import annotations

import asyncio
from pathlib import Path

import pikepdf
import pymupdf as fitz

from app.compiler_html import compile_wcag_html
from app.compiler_typst import generate_typst_source
from app.normalizer import document_metadata_title, normalize_ast
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import (
    DocumentAST,
    DocumentStyle,
    HeadingBlock,
    ListBlock,
    ListItem,
    ParagraphBlock,
    TextRun,
)
from app.style_transfer import (
    _relative_luminance,
    accessible_text_color,
    apply_native_colors,
    classify_font_family,
    detect_document_style,
    native_word_colors,
)
from app.text_quality import _only_symbol_fonts_broken


def _run(coro):
    return asyncio.run(coro)


def _text(runs: list[TextRun]) -> str:
    return "".join(r.text for r in runs)


def _items(texts: list[str], ordered: bool = True) -> list[ListItem]:
    return [ListItem(ordered=ordered, runs=[TextRun(text=t)]) for t in texts]


def _contrast_on_white(hex_color: str) -> float:
    v = int(hex_color[1:], 16)
    lum = _relative_luminance(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255)
    return 1.05 / (lum + 0.05)


def _citation_guide_ast() -> DocumentAST:
    """The shapes Gemini returns for a citation guide read one page at a time."""
    return DocumentAST(
        title="0. Guidelines",
        source_filename="Syllabus_presentation_guidelines_Mar_2019.pdf",
        lang="en",
        blocks=[
            HeadingBlock(id="h8", page=1, level=2, text="8. Citations and References"),
            HeadingBlock(id="h81", page=1, level=4, text="8.1 Book Citation"),
            # labels typed into the item text, and the list split by a page break
            ListBlock(
                id="l1",
                page=1,
                ordered=True,
                items=_items(["1. The author's names come first.", "2. The book title is in italics."]),
            ),
            ListBlock(id="l1b", page=2, ordered=True, items=_items(["3. List the publisher.", "4. Give the year."])),
            HeadingBlock(id="h82", page=2, level=3, text="8.2 Chapter Citation"),
            # an item cut mid-sentence: its tail comes back as a paragraph, then the list resumes
            ListBlock(
                id="l2",
                page=2,
                ordered=True,
                items=_items(["Names are separated by a comma. If there are two authors, separate them with"]),
            ),
            ParagraphBlock(
                id="p2",
                page=3,
                runs=[TextRun(text="“and.” Use series commas for more than two.")],
            ),
            ListBlock(
                id="l2b",
                page=3,
                ordered=True,
                items=_items(["Chapter titles are in quotation marks.", "The book title is in italics."]),
            ),
            HeadingBlock(id="h83", page=3, level=4, text="8.3 Sample References"),
            ListBlock(
                id="l3",
                page=3,
                ordered=True,
                items=_items(["[1] Alpha, A. A Book. (2004).", "[2] Beta, B. Another Book. (2013)."]),
            ),
            # the next reference came back as a loose paragraph with its label typed in
            ParagraphBlock(
                id="p3",
                page=3,
                runs=[TextRun(text="[3] Gamma, C. "), TextRun(text="A Paper.", italic=True)],
            ),
            HeadingBlock(id="h9", page=4, level=2, text="9. Approval"),
            # bullets without full stops, then a new paragraph on the next page: not one item
            ListBlock(
                id="l4",
                page=4,
                ordered=False,
                items=_items(["Paper: A4 size", "Text Format: 1 column"], ordered=False),
            ),
            ParagraphBlock(id="p4", page=5, runs=[TextRun(text="Signatures shall follow the references.")]),
        ],
    )


def _lists(ast: DocumentAST) -> list[ListBlock]:
    return [b for b in ast.blocks if isinstance(b, ListBlock)]


# ==============================================================================
# 1. STRUCTURE: labels, page-break joins, heading levels, idempotency
# ==============================================================================


def test_01_lists_keep_source_labels_and_rejoin_across_page_breaks() -> None:
    norm = normalize_ast(_citation_guide_ast())
    lists = _lists(norm)
    assert len(lists) == 4, [(lb.id, len(lb.items)) for lb in lists]
    books, chapter, refs, bullets = lists

    # typed "1." ... "4." labels are stripped into numbers and the two halves are one list
    assert [it.number for it in books.items] == [1, 2, 3, 4]
    assert _text(books.items[0].runs) == "The author's names come first."
    assert books.numbering is None

    # the paragraph is the tail of item 1 and the list carries on after it
    assert len(chapter.items) == 3
    assert _text(chapter.items[0].runs).endswith("separate them with “and.” Use series commas for more than two.")

    # "[n]" references: pattern kept, the loose "[3]" paragraph joins as item 3, italics kept
    assert refs.numbering == "[1]"
    assert [it.number for it in refs.items] == [1, 2, 3]
    assert _text(refs.items[2].runs) == "Gamma, C. A Paper."
    assert any(r.italic for r in refs.items[2].runs)

    # a bullet list followed by an unrelated paragraph stays apart
    assert len(bullets.items) == 2
    assert any(
        isinstance(b, ParagraphBlock) and _text(b.runs).startswith("Signatures") for b in norm.blocks
    )


def test_02_numbered_headings_get_one_level_per_depth_and_normalizing_is_idempotent() -> None:
    norm = normalize_ast(_citation_guide_ast())
    levels = {b.text.split(" ")[0]: b.level for b in norm.blocks if isinstance(b, HeadingBlock)}
    assert levels == {"8.": 2, "8.1": 3, "8.2": 3, "8.3": 3, "9.": 2}

    again = normalize_ast(norm)
    assert again.model_dump() == norm.model_dump()


def test_03_metadata_title_prefers_a_descriptive_filename_over_a_section_number() -> None:
    norm = normalize_ast(_citation_guide_ast())
    assert document_metadata_title(norm) == "Syllabus presentation guidelines Mar 2019"

    named = _citation_guide_ast().model_copy(update={"title": "Faculty Syllabus Guide"})
    assert document_metadata_title(normalize_ast(named)) == "Faculty Syllabus Guide"


# ==============================================================================
# 2. COMPILED OUTPUT: zero veraPDF errors, real labels, no lists inside items
# ==============================================================================


def test_04_compiled_pdf_keeps_labels_style_and_colour_with_zero_verapdf_errors(tmp_path: Path) -> None:
    ast = _citation_guide_ast()
    ast.style = DocumentStyle(font_family="serif", body_size_pt=12, justify=True, paper="a4")
    para = ast.blocks[6]
    assert isinstance(para, ParagraphBlock)
    para.runs = [TextRun(text="“and.”", color="#00b0f0"), TextRun(text=" Use series commas for more than two.")]

    src = generate_typst_source(ast, tmp_path)
    assert '#set enum(numbering: "[1]")' in src
    assert 'paper: "a4"' in src and "justify: true" in src and "size: 12.0pt" in src
    assert src.index('"Liberation Serif"') < src.index('"Inter"')
    assert 'title: "Syllabus presentation guidelines Mar 2019"' in src
    shown = accessible_text_color("#00b0f0")
    assert shown and _contrast_on_white(shown) >= 4.5
    assert f'#text(fill: rgb("{shown}"))[#strong[' in src

    pdf_path, vp, _repair, _sha = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0, vp.failed_rules

    with pikepdf.open(pdf_path) as pdf:
        nested = 0

        def visit(node: object, inside_li: bool) -> None:
            nonlocal nested
            if isinstance(node, pikepdf.Array):
                for k in node:
                    visit(k, inside_li)
                return
            if not isinstance(node, pikepdf.Dictionary) or "/S" not in node:
                return
            tag = str(node.S)
            if tag == "/L" and inside_li:
                nested += 1
            if "/K" in node:
                visit(node.K, inside_li or tag == "/LI")

        visit(pdf.Root.StructTreeRoot.get("/K"), False)
        assert nested == 0, "item text starting with a number must not open a nested list"

    with fitz.open(pdf_path) as doc:
        text = "\n".join(p.get_text() for p in doc)
        assert abs(doc[0].rect.width - 595.28) < 1 and abs(doc[0].rect.height - 841.89) < 1
    for label in ("[1]", "[2]", "[3]", "4."):
        assert label in text, label
    assert "1. 1." not in text and "[1] [1]" not in text  # the typed label isn't doubled

    html_doc, _canvas = compile_wcag_html(ast)
    assert "<title>Syllabus presentation guidelines Mar 2019</title>" in html_doc
    assert '<li value="4">' in html_doc
    assert f'<strong style="color:{shown}">' in html_doc
    assert '"Liberation Serif"' in html_doc


# ==============================================================================
# 3. STYLE + COLOUR MEASURED FROM THE SOURCE'S TEXT LAYER
# ==============================================================================

_BODY = (
    "In an effort to assist the faculty in preparing and formatting the syllabus, these "
    "instructions present the specifications for formatting the elements of the syllabus. "
) * 9


def _make_serif_justified_source(path: Path) -> None:
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_textbox(fitz.Rect(72, 72, 540, 520), _BODY, fontname="tiro", fontsize=11.5, align=fitz.TEXT_ALIGN_JUSTIFY)
    x, y = 72.0, 560.0
    for word, color in (("Separate the names with a ", (0, 0, 0)), ("comma", (0, 0.69, 0.94)), (" and end with a period.", (0, 0, 0))):
        page.insert_text((x, y), word, fontname="tiro", fontsize=11.5, color=color)
        x += fitz.get_text_length(word, fontname="tiro", fontsize=11.5)
    doc.save(path)
    doc.close()


def test_05_style_and_coloured_words_are_measured_from_the_source(tmp_path: Path) -> None:
    src = tmp_path / "source.pdf"
    _make_serif_justified_source(src)

    with fitz.open(src) as doc:
        style = detect_document_style(doc, [1])
        assert style is not None
        assert style.font_family == "serif"
        assert style.body_size_pt == 11.5
        assert style.justify is True
        assert style.paper == "us-letter"

        blocks = [
            ParagraphBlock(id="p1", runs=[TextRun(text=_BODY.strip())]),
            ParagraphBlock(
                id="p2",
                runs=[TextRun(text="Separate the names with a "), TextRun(text="comma and end with a period.", bold=True)],
            ),
        ]
        assert apply_native_colors(blocks, native_word_colors(doc[0])) >= 1

    coloured = [r for b in blocks for r in b.runs if r.color]
    assert [r.text for r in coloured] == ["comma"]
    assert coloured[0].bold is True  # split runs keep their formatting
    assert _text(blocks[1].runs) == "Separate the names with a comma and end with a period."


def test_06_typeface_classes() -> None:
    assert classify_font_family("ABCDEF+Palatino-Roman") == "serif"  # "lato" inside must not read as Lato
    assert classify_font_family("TimesNewRomanPSMT") == "serif"
    assert classify_font_family("ArialMT") == "sans"
    assert classify_font_family("Calibri-Bold") == "sans"
    assert classify_font_family("Symbol") == "symbol"  # bullets: left out of the serif/sans vote


# ==============================================================================
# 4. TEXT-LAYER TRUST: Word's Symbol bullets are layout, not garbled text
# ==============================================================================


def test_07_symbol_font_bullets_alone_do_not_mark_a_page_untrusted() -> None:
    assert _only_symbol_fonts_broken(["ABCDEF+Symbol"], 0) is True
    assert _only_symbol_fonts_broken(["Wingdings-Regular"], 0) is True
    assert _only_symbol_fonts_broken(["Symbol", "ABCDEF+Calibri"], 0) is False
    assert _only_symbol_fonts_broken(["Symbol"], 1) is False
    assert _only_symbol_fonts_broken([], 0) is False
