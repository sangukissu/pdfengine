"""Synthetic documents and negative controls for source-backed reconstruction."""
import pymupdf as fitz
import pytest
from types import SimpleNamespace

from app.boxed_prompts import _choice_panel, recover_boxed_prompts
from app.column_layout import detect_native_column_zones, sort_page_dict_blocks_by_columns
from app.handouts import check_panels, numbered_panels
from app.native_inputs import Line, _rebuild, recover_native_inputs
from app.printed_choices import recover_printed_choices
from app.normalizer import normalize_ast
from app.ruled_tables import restore_tables
from app.schemas import (DocumentAST, FigureBlock, FormFieldBlock, HeadingBlock, PageMeta,
                         ParagraphBlock, TableBlock, TableCell, TextRun)


def trusted():
    return PageMeta(page=1, text_layer_trust="high")


def paragraph(text):
    return ParagraphBlock(id="body", runs=[TextRun(text=text)])


def draw_grid(page, cells, *, height=30, header=False):
    for r, row in enumerate(cells):
        for c, text in enumerate(row):
            x, y = 50 + 180 * c, 40 + r * height
            page.draw_rect((x, y, x + 180, y + height))
            page.insert_text((x + 5, y + 13), text, fontsize=10, fontname="hebo" if header and not r else "helv")


def test_geometry_restores_correct_cells_without_replacing_edits():
    with fitz.open() as doc:
        page = doc.new_page()
        rows = [("Region", "Harvest"), ("East", "32 kg"), ("South", "25 kg")]
        draw_grid(page, rows, header=True)
        flat = [paragraph("Region Harvest East South 32 kg 25 kg")]
        restore_tables(page, flat, trusted(), None)
        assert len(flat) == 1 and isinstance(flat[0], TableBlock)
        assert [[c.text for c in row] for row in flat[0].rows] == [list(row) for row in rows]
        assert flat[0].rows[0][0].header_scope == "col"
        changed = [paragraph("Region Harvest East South 33 kg 25 kg")]
        restore_tables(page, changed, trusted(), None)
        assert changed[0].type == "paragraph"


def test_spanning_row_after_four_regular_rows():
    rows = [[TableCell(text=t) for t in row] for row in [
        ("Route", "Fare"), ("Local", "2"), ("Express", "4"), ("Night", "6")]]
    rows.append([TableCell(text="Children travel free", colspan=2)])
    ast = normalize_ast(DocumentAST(title="Transit", blocks=[TableBlock(id="t", rows=rows)]))
    assert ast.blocks[0].rows[-1][0].colspan == 2


def test_independent_answers_keep_unique_names_across_pages_and_compilations():
    names = ["part-a", "part_a_2", "part_a", "part-a", "long" * 14, "long" * 14 + "part"]
    fields = [FormFieldBlock(id=f"answer{i}", page=i+1, field_name=name, label="Name")
              for i, name in enumerate(names)]
    ast = normalize_ast(DocumentAST(title="Packet", blocks=fields))
    results = [b.field_name for b in ast.blocks]
    assert len(set(results)) == len(names)
    assert results[:4] == ["part-a", "part_a_2", "part_a_3", "part_a_4"]
    assert [b.field_name for b in normalize_ast(ast).blocks] == results


@pytest.mark.parametrize("interactive", [True, False])
def test_labelled_writing_boxes_require_independent_form_evidence(interactive):
    rows = [("Sender", "Phone#"), ("Recipient", "Phone#"), ("Depot", "Ref:"), ("Carrier", "Ref:")]
    with fitz.open() as doc:
        page = doc.new_page()
        draw_grid(page, rows, height=40)
        blocks = [TableBlock(id="layout", rows=[[TableCell(text=t) for t in row] for row in rows])]
        if interactive:
            blocks.insert(0, FormFieldBlock(id="key", field_name="key", label="Ticket"))
        recover_boxed_prompts(page, blocks, trusted())
        if interactive:
            assert len(blocks) == 9
            assert len({b.field_name for b in blocks}) == 9
            assert blocks[2].label == "Sender — Phone#"
            assert blocks[4].label == "Recipient — Phone#"
        else:
            assert len(blocks) == 1 and blocks[0].type == "table"


@pytest.mark.parametrize("populated", [True, False])
def test_preserve_control_identity_and_skip_populated_pages(populated):
    with fitz.open() as doc:
        page = doc.new_page()
        image = FigureBlock(id="diagram", bbox=[195, 50, 210, 120], alt_text="Route diagram",
                            image_r2_key="figures/diagram.png")
        blocks = [image]
        for section, title in enumerate(("Origin", "Destination")):
            y = 40 + section * 200
            page.insert_text((40, y), title)
            blocks.append(HeadingBlock(id=f"h{section}", text=title, level=2))
            for i, text in enumerate(("Street", "Town", "Province", "Country")):
                y += 30
                page.insert_text((40, y), text + ":")
                w = fitz.Widget()
                w.field_type = fitz.PDF_WIDGET_TYPE_TEXT
                w.rect = fitz.Rect(110, y-13, 340, y+4)
                w.field_name = f"{section}_{text}"
                if not i:
                    w.field_flags = fitz.PDF_FIELD_IS_REQUIRED
                    if populated:
                        w.field_value = "Test example"
                page.add_widget(w)
        meta = trusted()
        recover_native_inputs(page, blocks, meta)
        if populated:
            assert len(blocks) == 3 and meta.native_input_count is None
            return
        assert [b for b in blocks if b.type == "figure"] == [image]
        ast = DocumentAST(title="Shipping", blocks=blocks, pages_meta=[meta])
        reviewed = normalize_ast(normalize_ast(ast))
        fields = [b for b in reviewed.blocks if b.type == "form_field"]
        assert len(fields) == meta.native_input_count == len({f.field_name for f in fields}) == 8
        assert [f.label for f in fields if f.required] == ["Origin — Street", "Destination — Street"]


def test_counter_order_and_misplaced_link():
    source = "2 / 9\n3 / 9"
    assert numbered_panels(source) and not numbered_panels("2 / 9\n4 / 9")
    assert not numbered_panels("3 / 9\n4 / 10")
    url = "mailto:team@example.org"
    runs = [TextRun(text="3 / 9", href=url), TextRun(text="team@example.org"), TextRun(text="2 / 9")]
    meta = trusted()
    check_panels(source, [ParagraphBlock(id="body", runs=runs)], [("3 / 9", url)], meta)
    assert runs[0].href is None and runs[1].href == url
    assert any("order" in w for w in meta.review_warnings)


def test_wrapped_question_and_nonstandard_checked_export_value():
    lines = [Line(fitz.Rect(10, 10, 91, 19), "Can the package", False),
             Line(fitz.Rect(10, 20, 88, 29), "be collected?", False),
             Line(fitz.Rect(101, 10, 111, 16), "Yes", False),
             Line(fitz.Rect(121, 10, 131, 16), "No", False)]
    specs = [dict(name=str(x), label="Choice", rect=fitz.Rect(x, 16, x+12, 26),
                  type="checkbox", options=[], required=False, help=None, value=value)
             for x, value in [(100, None), (120, "No")]]
    fields = _rebuild(specs, lines, [], 1)
    assert [(b.label, b.field_type, b.options, b.value) for b in fields] == [
        ("Can the package be collected?", "radio", ["Yes", "No"], "No"),
    ]


def test_nested_choices_follow_printed_spans_and_reject_different_text():
    heading = "Services requested:"
    prefix = [[TableCell(text=s) for s in row] for row in [
        (heading, "Local", "Remote"), ("Pickup", "Delivery", "Other"), ("", "Day\nNight", "# trips", "")
    ]]
    outer = SimpleNamespace(bbox=(0, 0, 450, 700), rows=[SimpleNamespace(bbox=(0, 0, 450, 160))],
                            extract=lambda: [[heading + " Local Remote"]])
    inner = SimpleNamespace(bbox=(10, 60, 440, 140), extract=lambda: [
        ["Pickup", "Delivery", None, "Other"], ["", "Day", "# trips", ""], [None, "Night", None, None]])
    table = TableBlock(id="options", rows=prefix)
    fields = _choice_panel(prefix, outer, [outer, inner], table)
    assert ("Delivery — # trips", "text") in [(b.label, b.field_type) for b in fields[1:]]
    assert fields[5].label == "Delivery — Day"
    assert fields[5].section == "Delivery"
    prefix[2][1].text = "Weekend"
    assert _choice_panel(prefix, outer, [outer, inner], table) is None


def test_three_separate_prose_columns_keep_all_paragraphs_in_order():
    with fitz.open() as doc:
        page = doc.new_page(width=600, height=740)
        for n in range(15):
            for i, label in enumerate(("North", "South", "West")):
                page.insert_text((20 + 195*i, 34 + 35*n), f"{label} section of the annual report.", fontsize=10)
        layout = detect_native_column_zones(page)
        assert layout and layout.num_columns == 3
        ordered = sort_page_dict_blocks_by_columns(page.get_text("dict")["blocks"], page.rect, layout)
        actual = [line["spans"][0]["text"].split()[0] for b in ordered for line in b["lines"]]
        assert actual == [label for label in ("North", "South", "West") for _ in range(15)]


def test_printed_choices_preserve_question_order_defaults_and_ambiguity(monkeypatch):
    lines = [Line(fitz.Rect(110, 20, 180, 44), "☐ Morning  ☑ Evening", False),
             Line(fitz.Rect(10, 26, 100, 40), "When to call?", False),
             Line(fitz.Rect(10, 50, 120, 65), "Number ______", False)]
    monkeypatch.setattr("app.printed_choices._lines", lambda page: lines)
    page = SimpleNamespace(rotation=0, first_widget=None, get_links=lambda: [])
    native = "\n".join(l.text for l in lines)
    blocks = [paragraph(native)]
    meta = trusted()
    recover_printed_choices(page, blocks, meta, native)
    assert meta.native_input_count == 3 and meta.review_warnings
    assert [(b.label, b.value) for b in blocks if b.type == "form_field"] == [
        ("When to call? — Morning", None), ("When to call? — Evening", "yes"), ("Number", None)]
    assert blocks[0].runs[0].text == "When to call?"
    for text in (native + " □", native.replace("______", "")):
        unchanged = [paragraph(text)]
        recover_printed_choices(page, unchanged, trusted(), text)
        assert unchanged == [paragraph(text)]
