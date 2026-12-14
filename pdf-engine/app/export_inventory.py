"""Read back generated files independently of the renderer and its success flags."""
from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

import pikepdf
import pymupdf as fitz

from app.acroform_ua1 import FormWidgetSpec


class ExportIntegrityError(ValueError):
    """The compiled file is demonstrably missing an intended output component."""


def verify_saved_widgets(path: Path, expected: list[FormWidgetSpec]) -> None:
    """The writer emits standalone fields or a radio parent with widget kids."""
    with pikepdf.open(path) as pdf:
        fields = pdf.Root.get("/AcroForm", {}).get("/Fields", [])
        tree = []
        for parent in fields:
            if "/Kids" in parent:
                for child in parent.Kids:
                    if "/Parent" not in child or child.Parent.objgen != parent.objgen:
                        raise ExportIntegrityError("A form control lost its field association.")
                    tree.append(child)
            else:
                tree.append(parent)
        widgets = [a for p in pdf.pages for a in p.get("/Annots", []) if a.get("/Subtype") == "/Widget"]
        ids = {w.objgen for w in widgets}
        if (len(tree) != len(expected) or len(widgets) != len(expected)
                or len(ids) != len(expected) or ids != {w.objgen for w in tree}):
            raise ExportIntegrityError("The saved PDF did not retain every fillable control.")
        saved = Counter(tuple(map(str, f.get("/Opt", []))) for f in fields if f.get("/FT") == "/Ch")
        if saved != Counter(s.options for s in expected if s.field_type == "select"):
            raise ExportIntegrityError("A saved drop-down list lost choices.")


def link_key(url: str) -> str:
    try:
        parsed = urlsplit(url.strip())
        scheme = parsed.scheme.lower()
        if scheme not in ("https", "http", "tel", "mailto"):
            return ""
        path = parsed.path or ("/" if parsed.netloc else "")
        return parsed._replace(scheme=scheme, netloc=parsed.netloc.lower(), path=path).geturl()
    except ValueError:
        return ""


def choices(values) -> tuple[str, ...]:
    return tuple(" ".join(v.split()) for v in values if v.strip())


@dataclass
class Inventory:
    text: list[str] = field(default_factory=list)
    links: set[str] = field(default_factory=set)
    fields: int = 0
    radio_names: set[str] = field(default_factory=set)
    selects: list[tuple[str, ...]] = field(default_factory=list)
    images: int = 0
    tables: list[list[list[tuple[int, int, str]]]] = field(default_factory=list)

    def count_field(self, radio_name: str | None = None) -> None:
        # A group contributes one answer, however many options it draws.
        if radio_name:
            if radio_name in self.radio_names:
                return
            self.radio_names.add(radio_name)
        self.fields += 1


def read_pdf(path: Path) -> Inventory:
    result = Inventory()
    with fitz.open(path) as doc:
        for page in doc:
            text = page.get_text()
            # Do not let the renderer's footer supply missing amounts or page numbers.
            result.text.append(re.sub(r"(?m)^Page \d+ of \d+\s*$", "", text))
            result.links.update(link_key(l["uri"]) for l in page.get_links() if l.get("uri"))
            result.images += len(page.get_image_info())
            for widget in page.widgets():
                result.count_field(widget.field_name if widget.field_type == fitz.PDF_WIDGET_TYPE_RADIOBUTTON else None)
                if widget.field_type in (fitz.PDF_WIDGET_TYPE_COMBOBOX, fitz.PDF_WIDGET_TYPE_LISTBOX):
                    result.selects.append(choices(widget.choice_values or []))
    return result


_MATH_CONTAINERS = frozenset({"math", "mfrac", "msubsup", "munderover", "munder", "mover", "mtext"})


def _is_word_mspace(width: str | None) -> bool:
    """Distinguish word/clause spaces (\\quad, \\qquad, \\enspace >= 0.5em) from intra-formula kerning (\\,, \\:, \\;)."""
    if not width:
        return False
    m = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)\s*(em|ex|pt|px)\s*$", width)
    if not m:
        return False
    val, unit = float(m.group(1)), m.group(2)
    return (unit == "em" and val >= 0.5) or (unit == "ex" and val >= 1.0) or (unit in ("pt", "px") and val >= 6.0)


class _MarkupReader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.output = Inventory()
        self.skip = 0
        self.options = []
        self.lists = []
        self.cell_start = 0
        self._math_stack: list[str] = []
        self._math_mo_buf: list[str] | None = None

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag in ("head", "script", "style"):
            self.skip += 1
        elif tag in ("ol", "ul"):
            decimal = tag == "ol" and data.get("type", "1") == "1" and "list-style: none" not in data.get("style", "")
            self.lists.append(int(data.get("start", 1)) if decimal else None)
        elif tag == "li" and self.lists and self.lists[-1] is not None:
            number = int(data.get("value", self.lists[-1]))
            self.output.text.append(f"\n{number} ")
            self.lists[-1] = number + 1
        elif tag == "a" and data.get("href"):
            self.output.links.add(link_key(data["href"]))
        elif tag == "img" and data.get("src"):
            self.output.images += 1
        elif tag == "table":
            self.output.tables.append([])
        elif tag == "tr":
            self.output.tables[-1].append([])
        elif tag in ("th", "td"):
            self.cell_start = len(self.output.text)
            self.span = int(data.get("colspan", 1)), int(data.get("rowspan", 1))
        elif tag in ("input", "textarea", "select") and data.get("type") not in ("hidden", "submit", "reset", "button"):
            self.output.count_field(data.get("name") if data.get("type") == "radio" else None)
        elif tag == "option" and data.get("value"):
            self.options.append(data["value"])
        if tag in ("p", "br", "li", "td", "th", "div", "section", "tr", "label", "h1", "h2", "h3", "h4", "h5", "h6"):
            self.output.text.append("\n")
        if self._math_stack and self._math_stack[-1] in _MATH_CONTAINERS:
            self.output.text.append(" ")
        if tag == "math" or self._math_stack:
            if tag in _MATH_CONTAINERS or (tag == "mspace" and _is_word_mspace(data.get("width"))):
                self.output.text.append(" ")
            self._math_stack.append(tag)
            if tag == "mo":
                self._math_mo_buf = []

    def handle_endtag(self, tag):
        if self._math_stack and self._math_stack[-1] == tag:
            self._math_stack.pop()
            if tag == "mo":
                if self._math_mo_buf is not None and "".join(self._math_mo_buf).strip() == ",":
                    self.output.text.append(" ")
                self._math_mo_buf = None
            if tag in _MATH_CONTAINERS:
                self.output.text.append(" ")
        if tag in ("head", "script", "style"):
            self.skip -= 1
        elif tag in ("ol", "ul") and self.lists:
            self.lists.pop()
        elif tag in ("th", "td"):
            cell = "".join(self.output.text[self.cell_start:]).strip()
            self.output.tables[-1][-1].append((*self.span, cell))
        elif tag == "select":
            self.output.selects.append(choices(self.options))
            self.options = []

    def handle_data(self, data):
        if not self.skip:
            if self._math_mo_buf is not None:
                self._math_mo_buf.append(data)
            self.output.text.append(data)


def read_html(markup: str) -> Inventory:
    reader = _MarkupReader()
    reader.feed(markup)
    reader.close()
    return reader.output
