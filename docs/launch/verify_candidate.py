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
        self.in_label = False

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if data.get("id"):
            assert data["id"] not in self.ids
            self.ids.add(data["id"])
        if tag == "label" and data.get("for"):
            self.labels.add(data["for"])
        if tag == "label":
            self.in_label = True
        if tag in ("textarea", "input", "select"):
            if data.get("type") == "radio":
                assert self.in_label
            self.items.append(data)

    def handle_endtag(self, tag):
        if tag == "label":
            self.in_label = False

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
    if folder.name == "C2":
        assert [(f["options"], f.get("value")) for f in fields if f["field_type"] == "radio"] == [
            (["Yes", "No"], "No")]
    if folder.name == "G4":
        assert fields[0]["label"] == "PERMIT #"
        children = [f for f in fields if f.get("section") in ("Air Conditioning", "Fireplace", "Re-Roof")]
        assert [f["label"] for f in children] == [
            "Air Conditioning — New", "Air Conditioning — Replacement", "Fireplace — New",
            "Fireplace — Replacement", "Fireplace — Gas", "Fireplace — Wood", "Re-Roof — # of Squares"]
        assert [f["field_type"] for f in children] == ["checkbox"] * 6 + ["text"]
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
        expected = [(b, option) for b in fields for option in (b.get("options") or [None])]
        for w, item, (field, option) in zip(widgets, web.items, expected, strict=True):
            assert item["name"] == field["field_name"]
            assert w.field_name == item["name"].replace("-", "_")
            assert w.field_label.startswith(field["label"].strip().rstrip(":"))
            assert bool(w.field_flags & 2) == ("required" in item) == field["required"]
            if w.field_type_string == "CheckBox":
                assert item["type"] == "checkbox"
                assert (w.field_value not in (None, "Off", "")) == ("checked" in item) == bool(field.get("value"))
            elif w.field_type_string == "RadioButton":
                assert item["type"] == "radio" and item["value"] == option
                assert (w.field_value == w.on_state()) == ("checked" in item) == (field.get("value") == option)
                assert w.on_state() != "Off" and w.on_state() not in radio.get(w.field_name, [])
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
    counts = [sum(max(1, len(b["options"])) for b in blocks
                  if b.get("field_type") in ("checkbox", "radio") and b["page"] == page)
              for page in range(1, len(expected) + 1)]
    assert counts == expected
    options = [[b["options"] for b in blocks if b.get("field_type") == "radio" and b["page"] == page]
               for page in range(1, 7)]
    assert options == [[["YES", "NO"]],
                       [["Paid weekly x52", "Paid every 2 weeks x26", "Paid monthly x12", "Twice monthly x24"]] * 3,
                       [], [], [["Yes", "No"]] * 4,
                       [["ALL information containing my Health Information",
                         "SPECIFIED portions of my Health Information"]] * 3]
    labels = [b["label"] for b in blocks if b.get("field_type") == "text"]
    assert len(labels) == 100 and all(re.search("[a-z]", s, re.I) and s != "Fill-in blank" for s in labels)
    assert {"Business Office Staff", "Patient/Parent/Legal Guardian", "Relation (3)"} <= set(labels)
    assert sum(b.get("field_type") == "checkbox" for b in blocks) == 73
    for n in (1, 2, 3):
        recipients = [b for b in blocks if b["page"] == 6 and b.get("label", "").endswith(f" ({n})")]
        assert [b["field_type"] for b in recipients] == ["text"] * 4 + ["radio"] + ["checkbox"] * 3
        assert [b["label"] for b in recipients[-3:]] == [
            f"{label} ({n})" for label in ("Lab and X-ray Results", "Medication Refills",
                                           "Medical Advice and Medical Condition")]
    form_check(folder, 184)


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
    parser.add_argument("--require-scan", action="store_true", help="Exit nonzero on missing scan passages")
    args = parser.parse_args()
    replay = args.candidate / "replay"
    offline = args.candidate / "offline"
    for case, count in (("A2", 34), ("C1", 9), ("C2", 97), ("G4", 39)):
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
    scan = offline / "I4"
    pages = json.loads((scan / "reviewed.json").read_bytes())["pages_meta"]
    assert len(pages) == 29 and all(p.get("word_recall") is None for p in pages)
    missing = []
    for kind, text in zip(("PDF", "HTML", "Canvas"), reading_outputs(scan / "outputs/v1"), strict=True):
        words = " ".join(unicodedata.normalize("NFKC", text).split())
        assert "5:00 p.m." in words and "5:(X)" not in words
        assert "294-0600" in words and "13244-2340" in words
        anchors = ["cases of child", "reported by", "These statistics", "National leaders",
                   "Toward Public", "Northeast Regional", "Western Regional"]
        positions = [words.index(a) for a in anchors]
        assert positions == sorted(positions)
        # These are visually transcribed from the page images, never the embedded text.
        for page, passage in [(17, "substance use might endanger the public"),
                              (20, "annotated bibliography of eleven publications")]:
            if passage not in words.casefold():
                missing.append(f"{kind} p{page}")
    print("Slide sequence, PDF link inventory, Spanish passage, scan numbers and sample order checked")
    if missing:
        print("I4 restoration diagnostic. Scan passages missing in " + ", ".join(missing))
        if args.require_scan:
            raise SystemExit(1)


if __name__ == "__main__":
    main()
