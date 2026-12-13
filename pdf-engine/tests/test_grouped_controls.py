"""Distinct text inputs can share a printed caption. Radio options share one answer."""
import asyncio

import pymupdf as fitz
import pytest

from app.compiler_html import compile_accessible_web_form
from app.export_inventory import read_html, read_pdf
from app.form_coverage import recover_printed_fields
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import DocumentAST, FormFieldBlock
from app.source_layer import prepare_page_widgets_in_memory


def group(caption, names, *, gap=3):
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
        blocks = [FormFieldBlock(id="group", field_name="group", label=caption)]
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


@pytest.mark.parametrize("names,gap", [
    (["County", "City"], 3), (["City", "County"], 35),
    (["City", "City"], 3), (["City", "Region"], 3),
])
def test_unconfirmed_pair_stays_unchanged(names, gap):
    blocks = group("Address (City, County)", names, gap=gap)
    assert len(blocks) == 1 and blocks[0].field_name == "group"
