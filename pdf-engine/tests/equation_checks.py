"""Compare individual equations, their structure and their descriptions in review order."""
from html.parser import HTMLParser
import re
from xml.etree import ElementTree as ET

from latex2mathml.converter import convert
from formula_pdf import formula_labels, pdf_differences  # noqa: F401


def structure(element):
    return (element.tag, sorted(element.attrib.items()), (element.text or "").strip(),
            tuple(structure(child) for child in element))


def _reference(latex, display):
    # Independent of compiler_html preprocessing, so dropped matrix cells remain detectable.
    return ET.fromstring(convert(latex, display="block" if display else "inline"))


def _display_modes(blocks):
    for block in blocks:
        if block["type"] == "math":
            yield block.get("display", True)
        else:
            for _ in expressions([block]):
                yield False


def expressions(blocks):
    for block in blocks:
        page = block["page"]
        if block["type"] == "math":
            yield page, block.get("latex"), block.get("spoken_alt")
        groups = [block, *block.get("items", [])]
        groups.extend(cell for row in block.get("rows", []) for cell in row)
        for group in groups:
            for run in group.get("runs") or []:
                if run.get("math_latex") is not None:
                    yield page, run["math_latex"], run.get("math_spoken")


class Speech(HTMLParser):
    def __init__(self):
        super().__init__()
        self.labels = []
        self.mathml = 0

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if values.get("role") == "math":
            self.labels.append(values.get("aria-label", ""))
        if tag == "math":
            self.mathml += 1


def check_equations(folder, blocks, required_pages, *, required_operators=None, min_per_page=None):
    items = list(expressions(blocks))
    by_page = {}
    for page, latex, _ in items:
        if (latex or "").strip():
            by_page[page] = by_page.get(page, 0) + 1
    issues = []
    if missing := sorted(set(required_pages) - set(by_page)):
        issues.append(f"no editable equations on source pages {missing}")
    if min_per_page:
        short = {p: by_page.get(p, 0) for p, want in min_per_page.items() if by_page.get(p, 0) < want}
        if short:
            issues.append(f"incomplete equation coverage on source pages {short}")
    if not items:
        return issues
    labels = [spoken or "" for _, _, spoken in items]
    if any(not (latex or "").strip() or not (speech or "").strip() for _, latex, speech in items):
        issues.append("empty formula or missing speech")
    if required_operators:
        for op_name, latex_pat, speech_pat in required_operators:
            if not any(latex_pat in (l or "") and speech_pat in (s or "").casefold() for _, l, s in items):
                issues.append(f"missing required mathematical operator: {op_name}")
    out = folder / "outputs/v1"
    refs = []
    for idx, ((_, latex, _), display) in enumerate(zip(items, _display_modes(blocks), strict=True), 1):
        try:
            refs.append(_reference(latex or "", display))
        except Exception as exc:
            issues.append(f"Cannot read reviewed formula {idx} ({type(exc).__name__})")
            return issues
    issues.extend(pdf_differences(out / "accessible.pdf", labels, ["".join(e.itertext()) for e in refs]))
    for name in ["accessible.html", "canvas-snippet.html"]:
        markup = (out / name).read_text(encoding="utf8")
        parser = Speech()
        parser.feed(markup)
        parser.close()
        equations = re.findall(r"<math\b[^>]*>.*?</math>", markup, re.S)
        if parser.labels != labels or parser.mathml != len(labels) or len(equations) != len(labels):
            issues.append(f"{name} MathML count or speech differs from review order")
        for idx, (snippet, expected) in enumerate(zip(equations, refs), 1):
            try:
                if structure(ET.fromstring(snippet)) != structure(expected):
                    issues.append(f"{name} formula {idx} MathML differs from review")
            except ET.ParseError:
                issues.append(f"{name} formula {idx} invalid MathML")
    return issues
