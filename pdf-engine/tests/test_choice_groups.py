from types import SimpleNamespace

import pymupdf as fitz
import pytest

from app.choice_groups import group_native_pairs, single_answer
from app.form_coverage import qualify_symbol_fields
from app.native_inputs import Line
from app.printed_choices import recover_printed_choices
from app.schemas import FormFieldBlock, HeadingBlock, PageMeta, ParagraphBlock, TextRun


def test_symbol_field_requires_matching_printed_heading():
    blocks = [HeadingBlock(id="h", text="Invoice", level=2), FormFieldBlock(id="n", field_name="n", label="#")]
    qualify_symbol_fields(blocks, "Invoice\nClient #______")
    assert blocks[1].label == "#"
    qualify_symbol_fields(blocks, "Invoice\n#______")
    assert blocks[1].label == "Invoice #"


def _form(monkeypatch, rows):
    lines = [Line(fitz.Rect(x, y, x+w, y+12), text, False) for x, y, w, text in rows]
    monkeypatch.setattr("app.printed_choices._lines", lambda _: lines)
    page = SimpleNamespace(rotation=0, first_widget=None, get_links=lambda: [])
    text = "\n".join(l.text for l in lines)
    blocks = [ParagraphBlock(id="p", runs=[TextRun(text=text)])]
    meta = PageMeta(page=1, text_layer_trust="high")
    recover_printed_choices(page, blocks, meta, text)
    return [b for b in blocks if isinstance(b, FormFieldBlock)]


def test_repeating_groups_and_multi_select(monkeypatch):
    fields = _form(monkeypatch, [
        (10, 20, 120, "Route ______"), (10, 35, 70, "Select one"),
        (90, 35, 44, "☐ Air"), (150, 35, 70, "☑ Rail"),
        (10, 55, 120, "Route ______"), (10, 70, 70, "Select one"),
        (90, 70, 44, "☐ Air"), (150, 70, 70, "☐ Rail"),
        (10, 90, 250, "Which days (check all that apply)?"),
        (10, 105, 240, "☐ Thursday ☐ Friday"),
    ])
    assert len(fields) == len({f.field_name for f in fields}) == 6
    assert [f.options for f in fields if f.field_type == "radio"] == [["Air", "Rail"]] * 2
    assert fields[1].value == "Rail" and not fields[3].value
    assert fields[1].label != fields[3].label
    assert all(f.field_type == "checkbox" for f in fields[-2:])


def test_column_choice_and_captioned_write_ins(monkeypatch):
    fields = _form(monkeypatch, [
        (10, 25, 100, "Team ______"), (210, 25, 75, "☐ Full"),
        (10, 41, 55, "Coach:"), (70, 41, 125, "________"), (210, 41, 25, "-OR-"),
        (210, 57, 120, "☐ Partial"), (230, 73, 115, "☐ Weekends"),
        (230, 89, 115, "☐ Holidays"), (10, 125, 100, "________"),
        (140, 125, 110, "________"), (10, 141, 80, "Captain"), (140, 141, 75, "Deputy"),
    ])
    assert [f.label for f in fields] == ["Team", "Coach:", "Choose one", "Weekends",
                                         "Holidays", "Captain", "Deputy"]
    assert fields[2].options == ["Full", "Partial"]
    assert fields[3].section == fields[4].section == "Partial"


@pytest.mark.parametrize("prompt,options", [
    ("Reply?", ["Yes", "No", "Later"]), ("Reply?", ["Fast", "Slow"]),
    ("Check all that apply?", ["Yes", "No"]), ("", ["Yes", "No"]),
])
def test_no_false_binary(prompt, options):
    fields = [FormFieldBlock(id=s, field_name=s, field_type="checkbox", label=f"{prompt} — {s}")
              for s in options]
    assert not single_answer(fields, prompt, options)
    assert group_native_pairs(fields) == fields


def test_conflicting_defaults_and_required_flags_preserved():
    fields = [FormFieldBlock(id=s, field_name=s, field_type="checkbox", label=s, value="yes")
              for s in ("Yes", "No")]
    assert not single_answer(fields, "Is it ready?", ["Yes", "No"])
    fields[0].value = None
    fields[1].required = True
    assert not single_answer(fields, "Is it ready?", ["Yes", "No"])
