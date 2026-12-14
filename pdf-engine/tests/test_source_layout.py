"""Exercise reconstruction and evidence gaps using synthetic source layouts."""
import pymupdf as fitz

from app.normalizer import normalize_ast
from app.printed_rows import printed_rows
from app.schemas import DocumentAST, FormFieldBlock, PageMeta, TableBlock, TableCell
from app.source_layout import add_plot_crops, check_layout, plots


def test_math_review_distinguishes_plain_text_from_structured_equations():
    from app.fidelity import flag_math_pages
    from app.schemas import ListBlock, ListItem, MathBlock, ParagraphBlock, QuoteBlock, TextRun

    pages = [PageMeta(page=i) for i in range(1, 8)]
    runs = [TextRun(math_latex="x^2", math_spoken="x squared")]
    blocks = [
        ParagraphBlock(page=1, id="flat", runs=[TextRun(text="x2", math_latex=" ")]),
        MathBlock(page=2, id="display", latex="x^2", spoken_alt="x squared"),
        TableBlock(page=3, id="table", rows=[[TableCell(), TableCell(runs=runs)]]),
        ListBlock(page=4, id="list", items=[ListItem(runs=runs)]),
        QuoteBlock(page=5, id="quote", runs=runs),
        ParagraphBlock(page=6, id="inline", runs=runs),
    ]
    flag_math_pages(pages, blocks, set(range(1, 7)))
    assert "no editable formula" in pages[0].review_warnings[0]
    assert all("Check the equations" in p.review_warnings[0] for p in pages[1:6])
    assert not pages[6].review_warnings


def test_shortened_names_preserve_hidden_independent_fields_on_recompile():
    fields = [
        FormFieldBlock(id=str(i), label=f"Contact {i}", hide_label=True,
                       field_name="address_" * 9 + str(i))
        for i in range(4)
    ]
    ast = DocumentAST(title="Contacts", blocks=fields)
    for _ in range(3):
        ast = normalize_ast(ast)
        assert len({b.field_name for b in ast.blocks}) == 4
        assert [b.label for b in ast.blocks] == [b.label for b in fields]


def test_several_answers_per_row_and_multiple_questions_are_independent():
    with fitz.open() as doc:
        page = doc.new_page()
        for i, text in enumerate(["Name ______ Postal code ______", "Contact _____", "Date _____",
                                  "Open? Yes___ No___ Deliver? Yes___ No___",
                                  "Required? Yes___ Sometimes___ No___"]):
            page.insert_text((30, 40 + i*24), text)
        rows = printed_rows(page, 1, page.get_text("dict")["blocks"])
        radios = [f for f in rows if f.field_type == "radio"]
        assert [f.label for f in radios] == ["Open?", "Deliver?"]
        assert [f.label for f in rows[:4]] == ["Name", "Postal code", "Contact", "Date"]
        assert len(rows) == len({f.field_name for f in rows}) == 9
        assert all(f.options == ["Yes", "No"] for f in radios)


def test_unlabeled_grid_slots_need_both_axes_and_no_data():
    with fitz.open() as doc:
        page = doc.new_page()
        for i in range(4):
            page.insert_text((30, 40 + i*24), f"Prompt {i} ______")
            page.draw_line((30, 150+i*30), (330, 150+i*30))
            page.draw_line((30+i*100, 150), (30+i*100, 240))
        for x, y, text in [(140, 170, "North"), (240, 170, "South"),
                           (40, 200, "AM"), (40, 230, "PM")]:
            page.insert_text((x, y), text)

        def answers():
            return [b.label for b in printed_rows(page, 1, page.get_text("dict")["blocks"])
                    if isinstance(b, FormFieldBlock)]

        assert answers()[-4:] == ["AM — North", "AM — South", "PM — North", "PM — South"]
        page.insert_text((140, 200), "20")
        page.insert_text((240, 230), "21")
        assert len(answers()) == 4
        meta = PageMeta(page=1)
        check_layout(page, [], meta, page.get_text())
        assert any("grid" in w for w in meta.review_warnings)
        meta.review_warnings.clear()
        check_layout(page, [TableBlock(id="grid", rows=[[TableCell(text="A")]])], meta, page.get_text())
        assert not meta.review_warnings


def test_graph_frames_require_drawing_evidence():
    with fitz.open() as doc:
        page = doc.new_page()
        for x in (40, 160):
            for offset in (0, 50, 100):
                page.draw_line((x, 40 + offset), (x+100, 40 + offset))
                page.draw_line((x+offset, 40), (x+offset, 140))
        assert not plots(page, page.get_drawings())
        page.draw_polyline([(40+i*5, 50+i*i/6) for i in range(21)])
        assert len(plots(page, page.get_drawings())) == 2
        page.insert_text((40, 156), "A)")
        blocks = page.get_text("dict")["blocks"]
        add_plot_crops(page, blocks)
        assert not any(b.get("caption") for b in blocks)
        assert any(b.get("lines") for b in blocks)
        page.insert_text((160, 156), "B)")
        blocks = page.get_text("dict")["blocks"]
        add_plot_crops(page, blocks)
        assert [b.get("caption") for b in blocks] == ["A)", "B)"]
        page.insert_text((50, 75), "Data")
        assert not plots(page, page.get_drawings())
