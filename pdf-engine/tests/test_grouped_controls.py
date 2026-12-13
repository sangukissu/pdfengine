"""Distinct text inputs can share a printed caption. Radio options share one answer."""
import asyncio

import pymupdf as fitz
import pytest

from app.compiler_html import compile_accessible_web_form
from app.export_inventory import read_html, read_pdf
from app.extractor import RawPageBlock, _convert_raw_blocks
from app.form_coverage import flag_field_gaps, recover_printed_fields
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import DocumentAST, FormFieldBlock, PageMeta, TableBlock, TableCell
from app.source_layer import prepare_page_widgets_in_memory


def group(caption, names, *, gap=3, raw=None):
    with fitz.open() as doc:
        page = doc.new_page()
        page.insert_text((62, 90), caption, fontsize=10)
        for idx, name in enumerate(names):
            widget = fitz.Widget()
            y = 94 + idx * (18 + gap)
            widget.rect = fitz.Rect(60, y, 275, y + 18)
            widget.field_type = fitz.PDF_WIDGET_TYPE_TEXT
            widget.field_name = name
            widget.field_label = name
            widget.field_flags = fitz.PDF_FIELD_IS_REQUIRED
            page.add_widget(widget)
        specs = [s for _, s in prepare_page_widgets_in_memory(doc, [1])[1]]
        blocks = (_convert_raw_blocks(1, [raw], native_text=page.get_text()) if raw else
                  [FormFieldBlock(id="group", field_name="group", label=caption)])
        recover_printed_fields(blocks, specs, page.get_text("words"), page.get_text())
        return blocks


def test_stacked_controls_preserve_required_status_and_logical_answer_count(tmp_path):
    blocks = group("Travel (City, ETA)", ["Destination City", "Estimated Time Arrival"])
    fields = [b for b in blocks if isinstance(b, FormFieldBlock)]
    assert [b.label for b in fields] == ["City", "ETA"]
    assert all(b.required for b in fields)
    blocks.append(FormFieldBlock(id="choice", field_name="travel", label="Return",
                                 field_type="radio", options=["Yes", "No"]))
    ast = DocumentAST(title="Travel request", blocks=blocks)
    form = compile_accessible_web_form(ast)
    assert form.count('aria-required="true"') >= 2
    assert read_html(form).fields == 3
    pdf, vp, *_ = asyncio.run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant
    assert read_pdf(pdf).fields == 3
    with fitz.open(pdf) as doc:
        text_fields = [w for page in doc for w in page.widgets() if w.field_type == fitz.PDF_WIDGET_TYPE_TEXT]
        assert len(text_fields) == 2
        assert all(w.field_flags & fitz.PDF_FIELD_IS_REQUIRED for w in text_fields)


def test_three_inputs_without_group_heading():
    blocks = group("Street / City / Country", ["Street", "City", "Country"])
    assert [b.label for b in blocks] == ["Street", "City", "Country"]


def test_radio_exports_have_distinct_states_even_when_pdf_names_collide(tmp_path):
    options = ["Bus / train", "Bus + train", "Off"]
    field = FormFieldBlock(id="travel", field_name="transport", label="Mode",
                           field_type="radio", options=options, value="Bus + train")
    ast = DocumentAST(title="Trip", blocks=[field])
    pdf, vp, *_ = asyncio.run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant
    with fitz.open(pdf) as doc:
        pages = list(doc)
        widgets = [w for p in pages for w in p.widgets()]
        states = [w.on_state() for w in widgets]
        assert len(set(states)) == 3 and "Off" not in states
        assert [w.field_value for w in widgets] == ["Off", states[1], "Off"]


def test_shared_textarea_caption_survives_first_read_without_retry():
    caption = "Travel (City, ETA)"
    raw = RawPageBlock(type="form_field", field_type="textarea", help_text=caption)
    blocks = group(caption, ["Destination City", "Estimated Time Arrival"], raw=raw)
    assert [b.label for b in blocks if isinstance(b, FormFieldBlock)] == ["City", "ETA"]


@pytest.mark.parametrize("interactive,empty,warning", [(True, True, True), (False, True, False), (True, False, False)])
def test_review_mixed_form_with_static_grid(interactive, empty, warning):
    table = TableBlock(id="t", header_rows=0, rows=[
        [TableCell(text=label), TableCell(text="" if empty else "5")] for label in ("Width", "Height")
    ])
    blocks = [table]
    if interactive:
        blocks.append(FormFieldBlock(id="ref", label="Reference", field_name="ref"))
    ast = DocumentAST(title="Measurements", blocks=blocks, pages_meta=[PageMeta(page=1)])
    flag_field_gaps(ast, {})
    assert bool(ast.pages_meta[0].review_warnings) == warning


@pytest.mark.parametrize("names,gap", [
    (["County", "City"], 3), (["City", "County"], 35),
    (["City", "City"], 3), (["City", "Region"], 3),
])
def test_unconfirmed_pair_stays_unchanged(names, gap):
    blocks = group("Address (City, County)", names, gap=gap)
    assert len(blocks) == 1 and blocks[0].field_name == "group"


def test_only_independently_printed_prompts_restore_missing_labels():
    fields = [RawPageBlock(type="form_field", help_text="Reviewer initials", required=True) for _ in range(2)]
    fields.append(RawPageBlock(type="form_field", label="Area", help_text="Use square metres"))
    native = "______ Reviewer initials\nReviewer initials _____\nArea\nUse square metres"
    blocks = _convert_raw_blocks(1, fields, native_text=native)
    assert [b.label for b in blocks] == ["Reviewer initials", "Reviewer initials", "Area"]
    assert blocks[0].required and not blocks[0].help_text
    assert blocks[2].help_text == "Use square metres"
    assert len({b.field_name for b in blocks}) == 3


@pytest.mark.parametrize("native", [None, "Enter city below", "County", "City\nCity"])
def test_absent_or_ambiguous_printed_prompt_leaves_review_warning(native):
    incomplete = {}
    raw = [RawPageBlock(type="form_field", help_text="City")]
    blocks = _convert_raw_blocks(2, raw, native_text=native, incomplete_reads=incomplete)
    assert not blocks
    ast = DocumentAST(title="Location", blocks=blocks, pages_meta=[PageMeta(page=2)])
    flag_field_gaps(ast, {}, incomplete)
    assert "fillable" in ast.pages_meta[0].review_warnings[0]
    ast.blocks = _convert_raw_blocks(2, raw, native_text="City", incomplete_reads=incomplete)
    ast.pages_meta[0].review_warnings.clear()
    flag_field_gaps(ast, {}, incomplete)
    assert not ast.pages_meta[0].review_warnings
