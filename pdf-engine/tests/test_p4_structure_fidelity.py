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


def test_08_title_already_in_page_one_headings_is_not_duplicated_as_forced_h1(tmp_path: Path) -> None:
    # Case A: numbered first heading ("4. NASTRAN") with unnumbered metadata title ("NASTRAN")
    nastran = DocumentAST(
        title="NASTRAN",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", page=1, level=2, text="4. NASTRAN"),
            ParagraphBlock(id="p1", page=1, runs=[TextRun(text="NASTRAN is a finite element package.")]),
            HeadingBlock(id="h2", page=1, level=2, text="D. SUMMARY AND CONCLUSIONS"),
        ],
    )
    norm_n = normalize_ast(nastran)
    assert normalize_ast(norm_n).model_dump() == norm_n.model_dump()
    assert [(b.level, b.text) for b in norm_n.blocks if isinstance(b, HeadingBlock)] == [
        (1, "4. NASTRAN"),
        (2, "D. SUMMARY AND CONCLUSIONS"),
    ]
    typ_n = generate_typst_source(nastran, tmp_path)
    assert "= 4. NASTRAN" in typ_n
    assert "\n= NASTRAN" not in typ_n
    html_n, _ = compile_wcag_html(nastran)
    assert "<h1>4. NASTRAN</h1>" in html_n
    assert "<h1>NASTRAN</h1>" not in html_n

    # Case B: title matches a later page-1 heading (with form-code prefix like "AO 88 ...")
    court = DocumentAST(
        title="AO 88 Subpoena to Appear and Testify at a Hearing or Trial in a Civil Action",
        lang="en",
        blocks=[
            HeadingBlock(id="c1", page=1, level=2, text="UNITED STATES DISTRICT COURT"),
            ParagraphBlock(id="cp1", page=1, runs=[TextRun(text="for the District")]),
            HeadingBlock(
                id="c2",
                page=1,
                level=1,
                text="SUBPOENA TO APPEAR AND TESTIFY AT A HEARING OR TRIAL IN A CIVIL ACTION",
            ),
            ParagraphBlock(id="cp2", page=1, runs=[TextRun(text="You are commanded to appear.")]),
        ],
    )
    norm_c = normalize_ast(court)
    assert normalize_ast(norm_c).model_dump() == norm_c.model_dump()
    assert [(b.level, b.text) for b in norm_c.blocks if isinstance(b, HeadingBlock)] == [
        (1, "UNITED STATES DISTRICT COURT"),
        (2, "SUBPOENA TO APPEAR AND TESTIFY AT A HEARING OR TRIAL IN A CIVIL ACTION"),
    ]
    html_c, _ = compile_wcag_html(court)
    assert "<title>AO 88 Subpoena to Appear and Testify at a Hearing or Trial in a Civil Action</title>" in html_c
    assert "<h1>UNITED STATES DISTRICT COURT</h1>" in html_c
    assert html_c.index("UNITED STATES DISTRICT COURT") < html_c.index("<h2>SUBPOENA TO APPEAR")

    # Stacked decorative court-caption parentheses (")\\n)\\n)\\n)\\n)") must be stripped so
    # screen readers never chant "right parenthesis" five times.
    court_with_parens = court.model_copy(
        update={
            "blocks": [
                court.blocks[0],
                ParagraphBlock(id="parens", page=1, runs=[TextRun(text=")\n)\n)\n)\n)")]),
                *court.blocks[1:],
            ]
        }
    )
    norm_p = normalize_ast(court_with_parens)
    assert all(b.id != "parens" for b in norm_p.blocks)


def test_09_paraphrased_title_with_page_one_h1_and_toc_passes_pac_and_verapdf(tmp_path: Path) -> None:
    from app.pac_checks import audit_and_heal_pac_wcag_pdf
    from app.schemas import BookmarkItem

    # Paraphrased metadata title ("Biology 2361 Syllabus") when page 1 already has an explicit H1
    # PLUS `has_toc=True` (3+ bookmarks): must NOT inject a second H1, and TOC H2 must appear AFTER H1.
    syllabus = DocumentAST(
        title="Biology 2361 Syllabus and Course Schedule",
        lang="en",
        has_toc=True,
        bookmarks=[
            BookmarkItem(level=1, title="Schedule", page=1),
            BookmarkItem(level=2, title="Grading", page=1),
            BookmarkItem(level=2, title="Attendance", page=1),
        ],
        blocks=[
            HeadingBlock(
                id="s1",
                page=1,
                level=1,
                text="Biol 2361-002 Plant Form & Function (Botany) Lecture: Spring 2026 Course Schedule.",
            ),
            ParagraphBlock(id="sp1", page=1, runs=[TextRun(text="Instructor: Dr. James Van Kley.")]),
            HeadingBlock(id="s2", page=1, level=2, text="Grading Policy"),
            ParagraphBlock(id="sp2", page=1, runs=[TextRun(text="Four major exams and one cumulative final.")]),
            HeadingBlock(id="s3", page=1, level=2, text="Attendance Policy"),
            ParagraphBlock(id="sp3", page=1, runs=[TextRun(text="Regular attendance is required.")]),
        ],
    )
    pdf_path, vp, repair_used, _ = _run(build_and_verify_zero_error_pdf(syllabus, tmp_path))
    assert vp.is_compliant is True and vp.failed_checks == 0
    assert repair_used is False
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean is True, f"PAC errors: {pac.issues}"
    assert pac.headings[0] == 1 and pac.headings.count(1) == 1

    with fitz.open(pdf_path) as doc:
        p1_txt = doc[0].get_text()
        assert "Biol 2361-002 Plant Form & Function" in p1_txt
        assert "Biology 2361 Syllabus and Course Schedule" not in p1_txt


def test_10_form_widget_hygiene_label_dedup_table_braces_and_split_legal_outline(tmp_path: Path) -> None:
    from app.schemas import FormFieldBlock, TableBlock, TableCell
    from app.source_layer import enrich_extracted_fields_from_widgets, prepare_page_widgets_in_memory

    # 1. Pushbutton ("Print", "Reset") and unfilled ReadOnly "0.00" widgets stripped from in-memory PDF
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 100), "My fees are $ for travel, for a total of $")

    w_real = fitz.Widget()
    w_real.field_name = "District_Info"
    w_real.field_label = "District Information"
    w_real.field_type = fitz.PDF_WIDGET_TYPE_COMBOBOX
    w_real.choice_values = ["District of Alaska", "District of Arizona"]
    w_real.rect = fitz.Rect(72, 130, 260, 150)
    page.add_widget(w_real)

    w_zero = fitz.Widget()
    w_zero.field_name = "Total_Cost"
    w_zero.field_label = "Total costs"
    w_zero.field_type = fitz.PDF_WIDGET_TYPE_TEXT
    w_zero.field_flags = 1  # ReadOnly calculated
    w_zero.field_value = "0.00"
    w_zero.rect = fitz.Rect(300, 90, 380, 110)
    page.add_widget(w_zero)

    w_btn = fitz.Widget()
    w_btn.field_name = "Button.Print1"
    w_btn.field_label = "Opens Print Menu"
    w_btn.field_type = fitz.PDF_WIDGET_TYPE_BUTTON
    w_btn.field_flags = 65536
    w_btn.button_caption = "Print"
    w_btn.rect = fitz.Rect(72, 740, 150, 760)
    page.add_widget(w_btn)

    snaps = prepare_page_widgets_in_memory(doc, [1])
    snap_specs = [sp for _, sp in snaps[1]]
    spec_by_name = {sp["name"]: sp for sp in snap_specs}
    assert set(spec_by_name) == {"District_Info", "Total_Cost"}
    assert spec_by_name["Total_Cost"]["value"] is None  # calculated 0.00 cleared on unfilled form
    after_text = page.get_text("text")
    assert "0.00" not in after_text and "Print" not in after_text
    doc.close()

    # 2. Enrich extracted fields + deduplicate before/after captions + strip decorative `)` table col
    #    + merge split legal outline `(ii) ... (C) ...` without inverting `(C)` under `(ii)`.
    blocks = [
        HeadingBlock(id="h1", page=1, level=1, text="UNITED STATES DISTRICT COURT"),
        TableBlock(
            id="cap",
            page=1,
            header_rows=0,
            rows=[
                [
                    TableCell(text="Plaintiff\nv.\nDefendant"),
                    TableCell(text=")\n)\n)\n)\n)"),
                    TableCell(text="Civil Action No."),
                ]
            ],
        ),
        TableBlock(
            id="fee-tbl",
            page=1,
            header_rows=1,
            rows=[
                [TableCell(text="Item", is_header=True), TableCell(text=")"), TableCell(text="Fee", is_header=True)],
                [TableCell(text="Service"), TableCell(text=")\n)"), TableCell(text="$65")],
            ],
        ),
        FormFieldBlock(id="ff-dist", page=1, field_name="District_Info", label="District Information", field_type="text"),
        FormFieldBlock(id="ff-to", page=1, field_name="Subpoena_To", label="To", field_type="text"),
        ParagraphBlock(id="p-to-sub", page=1, runs=[TextRun(text="(Name of person to whom this subpoena is directed)")]),
        ParagraphBlock(
            id="p-docs-dup",
            page=1,
            runs=[TextRun(text="You must also bring the following documents (leave blank if not applicable):")],
        ),
        FormFieldBlock(
            id="ff-docs",
            page=1,
            field_name="Documents_List",
            label="You must also bring the following documents",
            field_type="textarea",
        ),
        FormFieldBlock(id="ff-sig", page=1, field_name="Server_sig", label="Server's signature", field_type="signature"),
        ParagraphBlock(id="p-sig-dup", page=1, runs=[TextRun(text="Server's signature", italic=True)]),
        ParagraphBlock(
            id="p-comma",
            page=1,
            runs=[TextRun(text="Attorney representing (name of party)\n, who issues this subpoena:")],
        ),
        FormFieldBlock(id="ff-btn", page=1, field_name="Print", label="Print", field_type="text"),
        ListBlock(
            id="l-main",
            page=1,
            ordered=True,
            items=[
                ListItem(indent=0, ordered=True, runs=[TextRun(text="(1) Quashing or Modifying.")]),
                ListItem(indent=1, ordered=False, runs=[TextRun(text="(B) When Permitted:")]),
                ListItem(indent=2, ordered=False, runs=[TextRun(text="(i) disclosing a trade secret; or")]),
            ],
        ),
        ListBlock(
            id="l-cont",
            page=2,
            ordered=False,
            items=[
                ListItem(indent=0, ordered=False, runs=[TextRun(text="(ii) disclosing an unretained expert's opinion.")]),
                ListItem(indent=0, ordered=False, runs=[TextRun(text="(C) Specifying Conditions:")]),
                ListItem(indent=1, ordered=False, runs=[TextRun(text="(i) shows a substantial need; and")]),
                ListItem(indent=1, ordered=False, runs=[TextRun(text="(ii) ensures reasonable compensation.")]),
            ],
        ),
    ]
    enrich_extracted_fields_from_widgets(blocks, snap_specs)
    norm = normalize_ast(DocumentAST(title="Subpoena", lang="en", document_mode="web_form", blocks=blocks))

    ff_by_id = {b.id: b for b in norm.blocks if isinstance(b, FormFieldBlock)}
    assert "ff-btn" not in ff_by_id  # fake Print action button dropped
    assert ff_by_id["ff-dist"].field_type == "select"
    assert ff_by_id["ff-dist"].options == ["District of Alaska", "District of Arizona"]
    assert ff_by_id["ff-to"].label == "To (Name of person to whom this subpoena is directed)"
    assert ff_by_id["ff-docs"].label == "You must also bring the following documents (leave blank if not applicable)"

    para_ids = {b.id: "".join(r.text for r in b.runs) for b in norm.blocks if isinstance(b, ParagraphBlock)}
    assert "p-to-sub" not in para_ids
    assert "p-docs-dup" not in para_ids
    assert "p-sig-dup" not in para_ids
    assert para_ids["p-comma"] == "Attorney representing (name of party), who issues this subpoena:"

    # Court caption table (`Plaintiff / v. / Defendant | ) ) ) | Civil Action No.`) converted to FormFieldBlocks
    assert ff_by_id["cap-pl"].label == "Plaintiff"
    assert ff_by_id["cap-def"].label == "Defendant"
    assert ff_by_id["cap-case"].label == "Civil Action No."
    assert para_ids["cap-v"] == "v."

    # Real data table keeps its 2 data columns and strips purely decorative middle `)` column
    tbl = next(b for b in norm.blocks if isinstance(b, TableBlock))
    assert len(tbl.rows[0]) == 2

    lists = [b for b in norm.blocks if isinstance(b, ListBlock)]
    assert len(lists) == 1
    assert [it.indent for it in lists[0].items] == [0, 1, 2, 2, 1, 2, 2]


def test_11_wcag_1_4_11_form_controls_checkbox_alignment_and_field_type_normalization(tmp_path: Path) -> None:
    from app.pac_checks import audit_and_heal_pac_wcag_pdf
    from app.schemas import FormFieldBlock

    ast = DocumentAST(
        title="Proof of Service Form",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", page=1, level=1, text="PROOF OF SERVICE"),
            # Short 1-line prompts mistakenly marked textarea -> downgraded to text
            FormFieldBlock(id="f-pl", page=1, field_name="plaintiff", label="Plaintiff", field_type="textarea"),
            FormFieldBlock(id="f-addr-short", page=1, field_name="srv_addr", label="Server's address", field_type="textarea"),
            # Prefix-duplicate colon-ending paragraph before multi-line contact block
            ParagraphBlock(
                id="p-atty-dup",
                page=1,
                runs=[
                    TextRun(
                        text="The name, address, e-mail address, and telephone number of the attorney representing (name of party), are:"
                    )
                ],
            ),
            FormFieldBlock(
                id="f-atty",
                page=1,
                field_name="atty_info",
                label="The name, address, e-mail address, and telephone number of the attorney",
                field_type="textarea",
            ),
            # Checkbox immediately followed by textarea with identical label + orphan "; or"
            FormFieldBlock(
                id="f-chk-srv",
                page=1,
                field_name="chk_served",
                label="I served the subpoena by delivering a copy to the named person as follows",
                field_type="checkbox",
            ),
            FormFieldBlock(
                id="f-txt-srv",
                page=1,
                field_name="txt_served",
                label="I served the subpoena by delivering a copy to the named person as follows",
                field_type="textarea",
            ),
            ParagraphBlock(id="p-semi", page=1, runs=[TextRun(text="; or")]),
            FormFieldBlock(
                id="f-chk-unex",
                page=1,
                field_name="chk_unexec",
                label="I returned the subpoena unexecuted because",
                field_type="checkbox",
            ),
            FormFieldBlock(
                id="f-txt-unex",
                page=1,
                field_name="txt_unexec",
                label="I returned the subpoena unexecuted because",
                field_type="textarea",
            ),
            # Side-by-side signature fields followed by BOTH italic sub-captions `[FF1, FF2, P1, P2]`
            FormFieldBlock(id="f-sig1", page=1, field_name="clerk_sig", label="Signature of Clerk", field_type="signature"),
            FormFieldBlock(id="f-sig2", page=1, field_name="atty_sig", label="Attorney's signature", field_type="signature"),
            ParagraphBlock(id="p-sig1-dup", page=1, runs=[TextRun(text="Signature of Clerk", italic=True)]),
            ParagraphBlock(id="p-sig2-dup", page=1, runs=[TextRun(text="Attorney's signature", italic=True)]),
            # Ballot-box square glyph paragraph + stacked court-caption parens + smashed italic runs
            ParagraphBlock(
                id="p-ballot",
                page=1,
                runs=[TextRun(text="■ Additional service notes because: ______ .")],
            ),
            ParagraphBlock(
                id="p-caption-parens",
                page=1,
                runs=[TextRun(text=")\n)\n) Civil Action Docket\n)\n)")],
            ),
            ParagraphBlock(
                id="p-smashed-runs",
                page=1,
                runs=[
                    TextRun(text="Authorized officer", italic=True),
                    TextRun(text="Court Marshal", italic=True),
                ],
            ),
        ],
    )
    norm = normalize_ast(ast)
    assert normalize_ast(norm).model_dump() == norm.model_dump()

    ff = {b.id: b for b in norm.blocks if isinstance(b, FormFieldBlock)}
    assert ff["f-pl"].field_type == "text"
    assert ff["f-addr-short"].field_type == "text"
    assert ff["f-atty"].field_type == "textarea"
    assert "representing (name of party), are" in ff["f-atty"].label
    assert all(b.id not in {"p-atty-dup", "p-sig1-dup", "p-sig2-dup", "p-ballot"} for b in norm.blocks)
    assert ff["f-txt-srv"].label == "Details (if selected)"
    assert ff["f-txt-srv"].field_type == "textarea"
    assert ff["f-txt-unex"].label == "Reason (if selected)"
    assert ff["f-txt-unex"].field_type == "textarea"
    assert ff["p-ballot-chk"].field_type == "checkbox"
    assert ff["p-ballot-chk"].label == "Additional service notes because"
    assert ff["p-ballot-det"].label == "Reason (if selected)"

    paras_by_id = {b.id: "".join(r.text for r in b.runs) for b in norm.blocks if isinstance(b, ParagraphBlock)}
    assert paras_by_id["p-semi"] == "or"
    assert paras_by_id["p-caption-parens"] == "Civil Action Docket"
    assert paras_by_id["p-smashed-runs"] == "Authorized officer Court Marshal"

    # Compile to real PDF/UA-1 + AcroForm widgets and verify 0 veraPDF / PAC errors AND single-box alignment
    pdf_path, vp, repair_used, _ = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0
    assert repair_used is False
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"
    assert pac.widgets_count == 11

    with fitz.open(pdf_path) as doc:
        p = doc[0]
        p_txt = p.get_text()
        assert p_txt.count("I served the subpoena by delivering a copy") == 1
        assert p_txt.count("I returned the subpoena unexecuted because") == 1
        # Verify checkbox widget sits directly inline on the same y-band as its label text (never stacked above)
        lbl_rects = p.search_for("I served the subpoena")
        chk_widget = next(w for w in p.widgets() if w.field_name == "chk_served")
        assert lbl_rects, "Expected checkbox label text on page"
        assert abs(chk_widget.rect.y0 - lbl_rects[0].y0) < 4.5, (
            f"Checkbox widget misaligned from label: widget={chk_widget.rect}, label={lbl_rects[0]}"
        )


def test_12_multiline_outline_paragraphs_become_nested_pdfua_lists_with_hanging_indent(tmp_path: Path) -> None:
    from app.pac_checks import audit_and_heal_pac_wcag_pdf

    # Exact Rule 45 pattern: standalone "(1)", multi-line "(2)\n(A)\n(B)\n(i)...", mid-sentence
    # page-break continuation "for an order...\n(ii) These acts...", and column-split "(3)\n...\n(i)" + "(ii)\n(C)"
    ast = DocumentAST(
        title="Federal Rule of Civil Procedure 45",
        lang="en",
        blocks=[
            HeadingBlock(id="h1", page=1, level=1, text="Federal Rule of Civil Procedure 45"),
            HeadingBlock(id="h2", page=1, level=2, text="(d) Protecting a Person Subject to a Subpoena."),
            ParagraphBlock(
                id="p-d1",
                page=1,
                runs=[TextRun(text="(1) Avoiding Undue Burden. A party must take reasonable steps to avoid undue burden.")],
            ),
            ParagraphBlock(
                id="p-d2",
                page=1,
                runs=[
                    TextRun(
                        text="(2) Command to Produce.\n"
                        "(A) Appearance Not Required. A person commanded to produce documents need not appear in person.\n"
                        "(B) Objections. If an objection is made, the following rules apply:\n"
                        "(i) At any time, on notice to the commanded person, the serving party may move the court"
                    )
                ],
            ),
            ParagraphBlock(
                id="p-d2-cont",
                page=2,
                runs=[
                    TextRun(
                        text="for an order compelling production or inspection.\n"
                        "(ii) These acts may be required only as directed in the order."
                    )
                ],
            ),
            ParagraphBlock(
                id="p-d3a",
                page=2,
                runs=[
                    TextRun(
                        text="(3) Quashing or Modifying.\n"
                        "(A) When Required. On timely motion, the court must quash a subpoena that:\n"
                        "(i) fails to allow a reasonable time to comply; or\n"
                        "(ii) subjects a person to undue burden.\n"
                        "(B) When Permitted. The court may quash if it requires:\n"
                        "(i) disclosing a trade secret; or"
                    )
                ],
            ),
            ParagraphBlock(
                id="p-d3b",
                page=2,
                runs=[
                    TextRun(
                        text="(ii) disclosing an unretained expert's opinion.\n"
                        "(C) Specifying Conditions. Instead of quashing, the court may order appearance if:\n"
                        "(i) shows a substantial need; and\n"
                        "(ii) ensures reasonable compensation."
                    )
                ],
            ),
        ],
    )
    norm = normalize_ast(ast)
    assert normalize_ast(norm).model_dump() == norm.model_dump()
    lists = [b for b in norm.blocks if isinstance(b, ListBlock)]
    assert len(lists) == 1, f"Expected single merged outline ListBlock, got {len(lists)}"
    # Verify mid-sentence continuation joined cleanly onto (i) without orphan paragraph
    assert not any(isinstance(b, ParagraphBlock) for b in norm.blocks)
    assert any("may move the court for an order compelling production" in _text(it.runs) for it in lists[0].items)

    pdf_path, vp, repair_used, _ = _run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0
    assert repair_used is False
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"

    # Verify progressive left indentation (x0 of "(1)" < x0 of "(A)" < x0 of "(i)") AND zero \t tabs
    with fitz.open(pdf_path) as doc:
        p = doc[0]
        assert "\t" not in p.get_text()
        x_num = p.search_for("(1)")[0].x0
        x_alpha = p.search_for("(A)")[0].x0
        x_roman = p.search_for("(i)")[0].x0
        assert x_num < x_alpha - 8.0 and x_alpha < x_roman - 8.0, (
            f"Expected progressive outline indentation: (1)={x_num}, (A)={x_alpha}, (i)={x_roman}"
        )


def test_13_zero_synthetic_visible_labels_inline_fee_blanks_and_checkbox_restoration(tmp_path: Path) -> None:
    from app.normalizer import compute_visible_label_hallucinations
    from app.pac_checks import audit_and_heal_pac_wcag_pdf
    from app.schemas import FormFieldBlock
    from app.source_layer import enrich_extracted_fields_from_widgets

    native_p2 = (
        "PROOF OF SERVICE\n"
        "I served the subpoena by delivering a copy to the named person as follows: on (date) ; or\n"
        "I returned the subpoena unexecuted because:\n"
        "My fees are $ for travel and $ for services, for a total of $ .\n"
        "Date: Server's signature Printed name and title Server's address\n"
    )
    widget_specs = [
        {
            "name": "Method",
            "tooltip": "Method of service",
            "label": "Method of service",
            "help": None,
            "type": "radio",
            "required": False,
            "readonly": False,
            "options": [
                "I served the subpoena by delivering a copy to the named person as follows",
                "I returned the subpoena unexecuted because",
            ],
            "value": None,
        }
    ]
    # Exact broken pattern: dropped checkboxes, split "served details continued" second box,
    # and chopped "$ -> travel fees -> for travel and $ -> service fees..."
    blocks = [
        HeadingBlock(id="h1", page=1, level=1, text="UNITED STATES DISTRICT COURT"),
        FormFieldBlock(id="p1-pl", page=1, field_name="pl", label="Plaintiff", field_type="text"),
        HeadingBlock(id="h2", page=2, level=2, text="PROOF OF SERVICE"),
        FormFieldBlock(
            id="f-srv1",
            page=2,
            field_name="srv1",
            label="I served the subpoena by delivering a copy to the named person as follows",
            field_type="textarea",
        ),
        FormFieldBlock(
            id="f-srv2",
            page=2,
            field_name="srv2",
            label="served details continued",
            field_type="textarea",
        ),
        ParagraphBlock(id="p-or", page=2, runs=[TextRun(text="or")]),
        FormFieldBlock(
            id="f-unex",
            page=2,
            field_name="unex",
            label="I returned the subpoena unexecuted because",
            field_type="textarea",
        ),
        ParagraphBlock(id="p-fee1", page=2, runs=[TextRun(text="My fees are $")]),
        FormFieldBlock(id="f-fee1", page=2, field_name="travel_cost", label="travel fees", field_type="text"),
        ParagraphBlock(id="p-fee2", page=2, runs=[TextRun(text="for travel and $")]),
        FormFieldBlock(id="f-fee2", page=2, field_name="svc_cost", label="service fees", field_type="text"),
        ParagraphBlock(id="p-fee3", page=2, runs=[TextRun(text="for services, for a total of $")]),
        FormFieldBlock(id="f-fee3", page=2, field_name="tot_cost", label="total fees", field_type="text"),
        FormFieldBlock(id="f-dt", page=2, field_name="dt", label="Date", field_type="date"),
        FormFieldBlock(id="f-sig", page=2, field_name="sig", label="Server's signature", field_type="signature"),
        FormFieldBlock(id="f-nm", page=2, field_name="nm", label="Printed name and title", field_type="text"),
        FormFieldBlock(id="f-ad", page=2, field_name="ad", label="Server's address", field_type="text"),
    ]
    p2_blocks = [b for b in blocks if b.page == 2]
    enrich_extracted_fields_from_widgets(p2_blocks, widget_specs, page_text=native_p2)
    combined = [b for b in blocks if b.page == 1] + p2_blocks
    norm = normalize_ast(DocumentAST(title="Subpoena", lang="en", document_mode="web_form", blocks=combined))

    # 1. Zero visible label hallucinations!
    p2_norm = [b for b in norm.blocks if b.page == 2]
    assert compute_visible_label_hallucinations(native_p2, p2_norm) == []

    # 2. Both checkboxes restored AND `served details continued` collapsed into 1 single hidden-label textarea!
    chk_labels = [b.label for b in p2_norm if isinstance(b, FormFieldBlock) and b.field_type == "checkbox"]
    assert len(chk_labels) == 2
    textareas = [b for b in p2_norm if isinstance(b, FormFieldBlock) and b.field_type == "textarea"]
    assert len(textareas) == 2 and all(t.hide_label is True for t in textareas)

    # 3. Chopped fee sentence rejoined into ONE paragraph with 3 inline blanks!
    fee_paras = [b for b in p2_norm if isinstance(b, ParagraphBlock) and "My fees are $" in _text(b.runs)]
    assert len(fee_paras) == 1
    assert _text(fee_paras[0].runs).count("______") == 3

    # 4. Compile PDF/UA-1: verify PROOF OF SERVICE starts on page 2, 0 fake text printed, 3 inline fee widgets,
    #    and Date..Server's address input boxes share one vertical left edge!
    pdf_path, vp, repair_used, _ = _run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0
    assert repair_used is False
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"

    with fitz.open(pdf_path) as doc:
        assert doc.page_count >= 2
        assert "PROOF OF SERVICE" not in doc[0].get_text()
        p2_txt = doc[1].get_text()
        assert "PROOF OF SERVICE" in p2_txt
        for forbidden in ("served details continued", "travel fees", "service fees", "total fees", "Details (if selected)"):
            assert forbidden not in p2_txt, f"Synthetic label leaked into visible PDF: {forbidden}"
        # Shared x0 alignment across Date, Server's signature, Printed name and title, Server's address
        aligned_x0s = [
            w.rect.x0
            for w in doc[1].widgets()
            if w.field_name in {"dt", "sig", "nm", "ad"}
        ]
        assert len(aligned_x0s) == 4
        assert max(aligned_x0s) - min(aligned_x0s) < 1.5, f"Jagged input x0 edges: {aligned_x0s}"


def test_14_ao88_caption_signature_ruled_lines_and_subsection_heading_outlines() -> None:
    from app.schemas import FormFieldBlock

    raw_ast = DocumentAST(
        title="AO 88 Subpoena",
        lang="en",
        document_mode="web_form",
        blocks=[
            HeadingBlock(id="h1", page=1, level=1, text="UNITED STATES DISTRICT COURT"),
            # Court caption with column of ")" parens and style-boundary runs
            ParagraphBlock(
                id="p-cap",
                page=1,
                runs=[
                    TextRun(text="Plaintiff", italic=True),
                    TextRun(text="\n)\n)\nv.\n)\n)\nCivil Action No.\n)\n)\n"),
                    TextRun(text="Defendant", italic=True),
                ],
            ),
            FormFieldBlock(id="f-docs", page=1, field_name="docs", label="Documents to bring", field_type="text"),
            # Pure ruled-line continuation paragraphs -> upgrade f-docs to textarea and drop stray lines
            ParagraphBlock(id="p-rule1", page=1, runs=[TextRun(text="______")]),
            ParagraphBlock(id="p-rule2", page=1, runs=[TextRun(text="______")]),
            # Combined Date: ______ CLERK OF COURT OR + dual italic signature captions
            ParagraphBlock(
                id="p-clerk",
                page=1,
                runs=[
                    TextRun(text="Date: ______"),
                    TextRun(text="CLERK OF COURT", bold=True, italic=True),
                    TextRun(text="OR"),
                ],
            ),
            ParagraphBlock(id="p-sig-rules", page=1, runs=[TextRun(text="_")]),
            ParagraphBlock(
                id="p-sigs",
                page=1,
                runs=[
                    TextRun(text="CLERK OF COURT", italic=True),
                    TextRun(text=" OR"),
                    TextRun(text="Signature of Clerk or Deputy Clerk", italic=True),
                    TextRun(text=" Attorney's signature", italic=True),
                ],
            ),
            # Page 2: Civil Action No. heading, textarea + leading `______ on (date) ______ ; or`,
            # `🗹` leading ballot glyph inside checkbox label, multi-line `______\nServer's signature...`,
            # and colon prompt right before `source_field=True` metadata
            HeadingBlock(id="h2-case", page=2, level=3, text="Civil Action No."),
            HeadingBlock(id="h2-pos", page=2, level=2, text="PROOF OF SERVICE"),
            HeadingBlock(
                id="h2-note",
                page=2,
                level=4,
                text="(This section should not be filed with the court unless required by Fed. R. Civ. P. 45.)",
            ),
            FormFieldBlock(
                id="f-srv-chk",
                page=2,
                field_name="srv_chk",
                label="🗹 I served the subpoena by delivering a copy to the named person as follows",
                field_type="checkbox",
            ),
            FormFieldBlock(
                id="f-srv-det",
                page=2,
                field_name="srv_det",
                label="Details (if selected)",
                field_type="textarea",
                hide_label=True,
            ),
            ParagraphBlock(
                id="p-srv-date",
                page=2,
                runs=[TextRun(text="______ on "), TextRun(text="(date)", italic=True), TextRun(text=" ______ ; or")],
            ),
            FormFieldBlock(id="f-srv-dt", page=2, field_name="dt", label="Date", field_type="date"),
            ParagraphBlock(
                id="p-srv-multiline-sigs",
                page=2,
                runs=[
                    TextRun(text="______\n"),
                    TextRun(text="Server's signature\n", italic=True),
                    TextRun(text="______\n"),
                    TextRun(text="Printed name and title\n", italic=True),
                    TextRun(text="______\n"),
                    TextRun(text="Server's address", italic=True),
                ],
            ),
            ParagraphBlock(
                id="p-add-info",
                page=2,
                runs=[TextRun(text="Additional information regarding attempted service, etc.:")],
            ),
            FormFieldBlock(
                id="sf-meta",
                page=2,
                field_name="Additional_Information",
                label="Additional remarks",
                field_type="textarea",
                source_field=True,
            ),
            # Page 3: Statutory section where `(1)`, `(2)`, `(3)` were emitted as HeadingBlocks
            HeadingBlock(id="h3-rule", page=3, level=2, text="Federal Rule of Civil Procedure 45"),
            HeadingBlock(id="h3-d", page=3, level=3, text="(d) Protecting a Person Subject to a Subpoena; Enforcement."),
            HeadingBlock(
                id="h3-d1",
                page=3,
                level=4,
                text="(1) Avoiding Undue Burden or Expense; Sanctions. A party or attorney responsible for issuing and serving a subpoena must take reasonable steps.",
            ),
            HeadingBlock(id="h3-d2", page=3, level=4, text="(2) Command to Produce Materials or Permit Inspection."),
            ListBlock(
                id="l-d2",
                page=3,
                ordered=True,
                items=[
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(A) Appearance Not Required.")]),
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(B) Objections.")]),
                ],
            ),
            HeadingBlock(id="h3-d3", page=3, level=4, text="(3) Quashing or Modifying a Subpoena."),
            ListBlock(
                id="l-d3a",
                page=3,
                ordered=True,
                items=[
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(A) When Required.")]),
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(B) When Permitted:")]),
                    ListItem(indent=1, ordered=True, runs=[TextRun(text="(i) disclosing a trade secret; or")]),
                ],
            ),
            ListBlock(
                id="l-d3b",
                page=3,
                ordered=True,
                items=[
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(ii) disclosing an unretained expert's opinion.")]),
                    ListItem(indent=0, ordered=True, runs=[TextRun(text="(C) Specifying Conditions:")]),
                    ListItem(indent=1, ordered=True, runs=[TextRun(text="(i) shows a substantial need; and")]),
                    ListItem(indent=1, ordered=True, runs=[TextRun(text="(ii) ensures reasonable compensation.")]),
                ],
            ),
        ],
    )
    norm = normalize_ast(raw_ast)
    # Idempotence check
    norm2 = normalize_ast(norm)
    assert norm2.model_dump() == norm.model_dump()

    p1_vis = [b for b in norm.blocks if b.page == 1 and not (isinstance(b, FormFieldBlock) and b.source_field)]
    p1_ff = {b.label: b.field_type for b in p1_vis if isinstance(b, FormFieldBlock)}
    assert p1_ff["Plaintiff"] == "text"
    assert p1_ff["Defendant"] == "text"
    assert p1_ff["Civil Action No."] == "text"
    assert p1_ff["Documents to bring"] == "textarea"  # upgraded by pure `______` lines
    assert p1_ff["Date"] == "date"
    assert p1_ff["Signature of Clerk or Deputy Clerk"] == "signature"
    assert p1_ff["Attorney's signature"] == "signature"
    p1_paras = [_text(b.runs) for b in p1_vis if isinstance(b, ParagraphBlock)]
    assert "v." in p1_paras
    assert "CLERK OF COURT OR" in p1_paras
    assert not any("___" in p for p in p1_paras)

    p2_vis = [b for b in norm.blocks if b.page == 2 and not (isinstance(b, FormFieldBlock) and b.source_field)]
    p2_ff = {b.label: b.field_type for b in p2_vis if isinstance(b, FormFieldBlock)}
    assert p2_ff["I served the subpoena by delivering a copy to the named person as follows"] == "checkbox"
    assert p2_ff["Civil Action No."] == "text"
    assert p2_ff["Date"] == "date"
    assert p2_ff["Server's signature"] == "signature"
    assert p2_ff["Printed name and title"] == "text"
    assert p2_ff["Server's address"] == "text"
    assert p2_ff["Additional information regarding attempted service, etc."] == "textarea"
    p2_paras = [_text(b.runs) for b in p2_vis if isinstance(b, ParagraphBlock)]
    assert p2_paras == [
        "(This section should not be filed with the court unless required by Fed. R. Civ. P. 45.)",
        "on (date) ______ ; or",
    ]

    p3_lists = [b for b in norm.blocks if b.page == 3 and isinstance(b, ListBlock)]
    assert len(p3_lists) == 1
    assert [it.indent for it in p3_lists[0].items] == [0, 0, 1, 1, 0, 1, 1, 2, 2, 1, 2, 2]

    # Also verify single-paragraph outline clauses (`<p>(1)...</p>`, `<p>(A)...</p>`, `<p>(i)...</p>`)
    # AND trailing `______` attached to an italic signature line (`Signature...______\nAttorney's signature`)
    para_outline_ast = normalize_ast(
        DocumentAST(
            title="Rule 45 Paragraphs",
            lang="en",
            document_mode="web_form",
            blocks=[
                HeadingBlock(id="hp1", page=1, level=1, text="UNITED STATES DISTRICT COURT"),
                FormFieldBlock(id="fp1", page=1, field_name="date", label="Date", field_type="date"),
                ParagraphBlock(
                    id="p-inline-sig-rules",
                    page=1,
                    runs=[
                        TextRun(text="______\n"),
                        TextRun(text="Signature of Clerk or Deputy Clerk", italic=True),
                        TextRun(text="______\n"),
                        TextRun(text="Attorney's signature", italic=True),
                    ],
                ),
                HeadingBlock(id="hc", page=2, level=2, text="(c) Place of Compliance."),
                ParagraphBlock(id="pc1", page=2, runs=[TextRun(text="(1) For a Trial: ")]),
                ParagraphBlock(id="pc1a", page=2, runs=[TextRun(text="(A) within 100 miles; or")]),
                ParagraphBlock(id="pc1b", page=2, runs=[TextRun(text="(B) within the state, if:")]),
                ParagraphBlock(id="pc1bi", page=2, runs=[TextRun(text="(i) is a party; or")]),
                ParagraphBlock(id="pc1bii", page=2, runs=[TextRun(text="(ii) no substantial expense.")]),
                ParagraphBlock(id="pc2", page=2, runs=[TextRun(text="(2) For Other Discovery:")]),
                ParagraphBlock(id="pc2a", page=2, runs=[TextRun(text="(A) production of documents; and")]),
                ParagraphBlock(id="pc2b", page=2, runs=[TextRun(text="(B) inspection of premises.")]),
            ],
        )
    )
    po_ff = {b.label: b.field_type for b in para_outline_ast.blocks if isinstance(b, FormFieldBlock)}
    assert po_ff["Signature of Clerk or Deputy Clerk"] == "signature"
    assert po_ff["Attorney's signature"] == "signature"
    po_lists = [b for b in para_outline_ast.blocks if b.page == 2 and isinstance(b, ListBlock)]
    assert len(po_lists) == 1
    assert [it.indent for it in po_lists[0].items] == [0, 1, 1, 2, 2, 0, 1, 1]


def test_15_hybrid_scanned_packet_ocr_guard_title_dedup_pagebreaks_and_list_rebase(tmp_path: Path) -> None:
    """
    Reproduces the real-world multi-letter scanned packet failure:
    1. Hybrid page with sparse typed caption ("Sample Scanned Copy: Academic Year : 2012-2013", 39 chars)
       above a large embedded raster letter image -> flagged `has_embedded_scan_candidate=True`.
    2. `_has_giant_unocred_figure` detects a giant `FigureBlock` (>=25% area) + sparse prose (<35 words).
    3. Opening `ParagraphBlock("Sample Scanned Copy:")` matching `ast.title` is promoted to sole H1 (zero duplicate title).
    4. Bold page-top `Academic Year : 2015 - 2016` promoted to `HeadingBlock(level=2)` and triggers `#pagebreak(weak: true)`
       on scanned packets so letter headers never orphan at the bottom of the previous letter.
    5. Glued year+date `201418.08.2014` separates to `2014 18.08.2014`, and uniform `[1, 1, 1]` bullets rebase to `[0, 0, 0]`.
    """
    from PIL import Image
    from app.extractor import _has_giant_unocred_figure
    from app.pac_checks import audit_and_heal_pac_wcag_pdf
    from app.schemas import FigureBlock, PageMeta
    from app.text_quality import analyze_page_text_quality

    # 1. Build a real hybrid PDF page (39 non-ws chars + large raster image covering ~50% of page)
    img_path = tmp_path / "scan_letter.png"
    Image.new("RGB", (600, 800), (245, 245, 245)).save(img_path)
    hybrid_pdf = tmp_path / "hybrid.pdf"
    doc = fitz.open()
    pg = doc.new_page(width=595, height=842)
    pg.insert_text((60, 70), "Sample Scanned Copy:\nAcademic Year : 2012-2013", fontsize=11)
    pg.insert_image(fitz.Rect(110, 120, 500, 720), filename=str(img_path))
    doc.save(str(hybrid_pdf))
    doc.close()

    with fitz.open(str(hybrid_pdf)) as check_doc:
        pq = analyze_page_text_quality(check_doc, check_doc[0], 1)
    assert pq.trust == "high"
    assert pq.has_embedded_scan_candidate is True
    assert pq.raster_coverage >= 0.35

    # 2. Giant figure + sparse text triggers WCAG 1.4.5 Images-of-Text OCR retry guard
    giant_blocks = [
        ParagraphBlock(id="p1", page=1, runs=[TextRun(text="Sample Scanned Copy:")]),
        FigureBlock(id="f1", page=1, bbox=[140, 180, 850, 840], alt_text="Scanned letter", is_decorative=False),
    ]
    assert _has_giant_unocred_figure(giant_blocks, 6, pq) is True
    assert _has_giant_unocred_figure(giant_blocks, 65, pq) is False

    # 3-5. Normalizer + Typst compilation: title dedup, packet divider promotion, year+date space, list rebase, page breaks
    packet_ast = DocumentAST(
        title="Sample Scanned Copy",
        lang="en",
        pages_meta=[
            PageMeta(page=1, is_scanned=True, text_layer_trust="high"),
            PageMeta(page=2, is_scanned=True, text_layer_trust="none_scanned"),
        ],
        blocks=[
            ParagraphBlock(id="p1-title", page=1, runs=[TextRun(text="Sample Scanned Copy:", bold=True)]),
            ParagraphBlock(id="p1-ay", page=1, runs=[TextRun(text="Academic Year : 2012-2013", bold=True)]),
            ParagraphBlock(
                id="p1-procs",
                page=1,
                runs=[TextRun(text="Procs. No. 3485/AU/FI&C-SSC/CAC/201418.08.2014")],
            ),
            ListBlock(
                id="p1-bullets",
                page=1,
                ordered=False,
                items=[
                    ListItem(indent=1, ordered=False, runs=[TextRun(text="Local members will be paid Rs. 500/-.")]),
                    ListItem(indent=1, ordered=False, runs=[TextRun(text="Members from outside Chennai city.")]),
                    ListItem(indent=1, ordered=False, runs=[TextRun(text="Members from outside Tamil Nadu State.")]),
                ],
            ),
            ParagraphBlock(id="p2-ay", page=2, runs=[TextRun(text="Academic Year : 2013 - 2014", bold=True)]),
            ParagraphBlock(id="p2-body", page=2, runs=[TextRun(text="This is to certify that Dr. J.K. Subashini attended.")]),
        ],
    )
    norm = normalize_ast(packet_ast)
    assert normalize_ast(norm).model_dump() == norm.model_dump()

    # Opening paragraph matching title promoted to sole H1; zero duplicate "Sample Scanned Copy"
    h_blocks = [b for b in norm.blocks if isinstance(b, HeadingBlock)]
    assert h_blocks[0].level == 1 and h_blocks[0].text.rstrip(":") == "Sample Scanned Copy"
    assert any(h.page == 2 and h.text == "Academic Year : 2013 - 2014" for h in h_blocks)

    # Glued year + date separated cleanly
    procs_blk = next(b for b in norm.blocks if b.id == "p1-procs" and isinstance(b, ParagraphBlock))
    assert _text(procs_blk.runs) == "Procs. No. 3485/AU/FI&C-SSC/CAC/2014 18.08.2014"

    # Uniform indent=[1, 1, 1] rebased cleanly to [0, 0, 0]
    lst_blk = next(b for b in norm.blocks if isinstance(b, ListBlock))
    assert [it.indent for it in lst_blk.items] == [0, 0, 0]

    # Compiled PDF/UA-1 starts Page 2 letter on its own page (zero orphaned header on Page 1) and passes veraPDF + PAC
    pdf_path, vp, repair_used, _ = _run(build_and_verify_zero_error_pdf(norm, tmp_path))
    assert vp.is_compliant and vp.failed_checks == 0
    assert repair_used is False
    pac = audit_and_heal_pac_wcag_pdf(pdf_path, heal=False)
    assert pac.is_clean, f"PAC issues: {pac.issues}"

    with fitz.open(pdf_path) as out_doc:
        assert out_doc.page_count >= 2
        p1_txt = out_doc[0].get_text()
        p2_txt = out_doc[1].get_text()
        assert p1_txt.count("Sample Scanned Copy") == 1
        assert "Academic Year : 2013 - 2014" not in p1_txt
        assert "Academic Year : 2013 - 2014" in p2_txt


