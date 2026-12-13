"""Read saved development exports and exercise PDF controls in memory. No network or customer files."""
import argparse
from html.parser import HTMLParser
import io
import json
from pathlib import Path
import re
import sys
import unicodedata

import pikepdf
import pymupdf as fitz

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pdf-engine"))
from app.export_inventory import read_html, read_pdf
from app.ruled_tables import ruled_grids


class Inputs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items = []
        self.ids = set()
        self.labels = set()

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if data.get("id"):
            assert data["id"] not in self.ids
            self.ids.add(data["id"])
        if tag == "label" and data.get("for"):
            self.labels.add(data["for"])
        if tag in ("textarea", "input", "select"):
            self.items.append(data)

    def check_labels(self):
        for item in self.items:
            if item.get("type") == "radio":
                continue  # These use a wrapping label.
            assert (item.get("id") in self.labels or item.get("aria-label")
                    or item.get("aria-labelledby") in self.ids)


def form_check(folder, count):
    """Check the reviewed controls, two actual exports, PDF field tree and changed values."""
    data = json.loads((folder / "reviewed.json").read_bytes())
    fields = [b for b in data["blocks"] if b["type"] == "form_field"]
    assert count == len(fields)
    outputs = folder / "outputs/v1"
    web = Inputs()
    web.feed((outputs / "web-form.html").read_text(encoding="utf8"))
    web.check_labels()
    updates = {}
    radio = {}
    with fitz.open(outputs / "accessible.pdf") as doc:
        pages = list(doc)
        widgets = [w for page in pages for w in page.widgets()]
        assert len({w.field_name for w in widgets}) == count
        assert len({item["name"] for item in web.items}) == count
        expected = [b for b in fields for _ in (b.get("options") or [None])]
        for w, item, field in zip(widgets, web.items, expected, strict=True):
            assert item["name"] == field["field_name"]
            assert w.field_name == item["name"].replace("-", "_")
            assert w.field_label.startswith(field["label"].strip().rstrip(":"))
            assert bool(w.field_flags & 2) == ("required" in item) == field["required"]
            if w.field_type_string == "CheckBox":
                assert item["type"] == "checkbox"
                assert (w.field_value not in (None, "Off", "")) == ("checked" in item) == bool(field.get("value"))
            elif w.field_type_string == "RadioButton":
                assert item["type"] == "radio"
                radio.setdefault(w.field_name, []).append(w.on_state())
        picks = {name: states[i % len(states)] for i, (name, states) in enumerate(radio.items())}
        for page in doc:
            for w in page.widgets():
                if w.field_type_string == "RadioButton":
                    if w.on_state() != picks[w.field_name]:
                        continue
                    value = w.on_state()
                elif w.field_type_string == "CheckBox":
                    value = "Off" if w.field_value not in ("Off", "", None) else "Yes"
                else:
                    value = f"T{len(updates) + 1}"
                w.field_value = value
                w.update()
                updates[w.field_name] = value
        changed = doc.tobytes()
    assert len(updates) == count
    with pikepdf.open(io.BytesIO(changed)) as pdf:
        tree = {str(field.T): field for field in pdf.Root.AcroForm.Fields}
        for name, value in updates.items():
            field = tree[name]
            assert str(field.V).lstrip("/") == value
            if name in radio:
                assert [str(k.AS).lstrip("/") for k in field.Kids if str(k.AS) != "/Off"] == [value]
            else:
                assert field.get("/AP") and field.AP.get("/N")
        for page in pdf.pages:
            if any(str(a.Subtype) == "/Widget" for a in page.obj.get("/Annots", [])):
                assert str(page.obj.Tabs) == "/S"
    print(folder.name, count, "answers saved and reopened")


def reading_outputs(outputs):
    yield " ".join(read_pdf(outputs / "accessible.pdf").text)
    for name in ("accessible.html", "canvas-snippet.html"):
        yield "".join(read_html((outputs / name).read_text(encoding="utf8")).text)


def check_printed_choices(folder):
    with fitz.open(ROOT / "launch-inputs/development" / (folder.name + ".pdf")) as source:
        expected = [p.get_text().count("□") for p in source]
    blocks = json.loads((folder / "reviewed.json").read_bytes())["blocks"]
    counts = [sum(b.get("field_type") == "checkbox" and b.get("page", 1) == page for b in blocks)
              for page in range(1, len(expected) + 1)]
    assert counts == expected
    web = Inputs()
    web.feed((folder / "outputs/v1/web-form.html").read_text(encoding="utf8"))
    web.check_labels()
    with fitz.open(folder / "outputs/v1/accessible.pdf") as pdf:
        widgets = [(w.field_type_string, w.field_name) for page in pdf for w in page.widgets()]
    assert sum(kind == "CheckBox" for kind, _ in widgets) == sum(expected)
    assert sum(item.get("type") == "checkbox" for item in web.items) == sum(expected)
    assert len({name for _, name in widgets}) == len(widgets) == len(web.items) == len({i["name"] for i in web.items})
    print(folder.name, sum(expected), "printed boxes and", len(widgets), "unique control names per output")


def table_check(folder):
    def normalized(row):
        return ["".join(text.split()) for text in row if text]

    with fitz.open(ROOT / "launch-inputs/development" / (folder.name + ".pdf")) as doc:
        original = [normalized(row) for p in doc for grid in ruled_grids(p) for row in grid.extract()]
    assert original
    for name in ("accessible.html", "canvas-snippet.html"):
        tables = read_html((folder / "outputs/v1" / name).read_text(encoding="utf8")).tables
        exported = [normalized([c[2] for c in row]) for table in tables for row in table]
        assert original == exported
    print(folder.name, len(original), "rows checked against both markup outputs")


def main():
    if not __debug__:
        raise RuntimeError("Run with Python assertions enabled")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    replay = args.candidate / "replay"
    offline = args.candidate / "offline"
    for case, count in (("A2", 34), ("C1", 9), ("C2", 98), ("G4", 39)):
        form_check(replay / case, count)
    for case in ("A4", "G2"):
        table_check(offline / case)
    check_printed_choices(offline / "C4")
    slide = offline / "I2/outputs/v1"
    assert read_pdf(ROOT / "launch-inputs/development/I2.pdf").links <= read_pdf(slide / "accessible.pdf").links
    for text in reading_outputs(slide):
        assert list(map(int, re.findall(r"(\d+)\s*/\s*17\b", text))) == list(range(1, 18))
    for text in reading_outputs(replay / "A3/outputs/v1"):
        assert "no todas las bases se aplican a todos los programas" in " ".join(text.split())
        assert "untranslated context variation" not in text
    for text in reading_outputs(offline / "I4/outputs/v1"):
        words = " ".join(unicodedata.normalize("NFKC", text).split())
        anchors = ["cases of child", "reported by", "These statistics", "National leaders",
                   "Toward Public", "Northeast Regional", "Western Regional"]
        positions = [words.index(a) for a in anchors]
        assert positions == sorted(positions)
    print("Slide sequence, PDF link inventory, Spanish passage and scan sample checked")


if __name__ == "__main__":
    main()
