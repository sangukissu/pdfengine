"""Trace authored speech through every delivered format. This cannot check mathematical truth."""
from html.parser import HTMLParser
import json
from pathlib import Path

import pikepdf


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


def formula_labels(node):
    if isinstance(node, pikepdf.Array):
        for child in node:
            yield from formula_labels(child)
    elif isinstance(node, pikepdf.Dictionary):
        if str(node.get("/S")) == "/Formula":
            yield str(node.get("/Alt", ""))
        else:
            yield from formula_labels(node.get("/K"))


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


def check_equations(folder, blocks, required_pages):
    items = list(expressions(blocks))
    pages = {page for page, latex, _ in items if (latex or "").strip()}
    issues = []
    if missing := sorted(set(required_pages) - pages):
        issues.append(f"no editable equations on source pages {missing}")
    if not items:
        return issues
    labels = [spoken or "" for _, _, spoken in items]
    if any(not (latex or "").strip() or not (speech or "").strip() for _, latex, speech in items):
        issues.append("empty formula or missing speech")
    out = folder / "outputs/v1"
    with pikepdf.open(out / "accessible.pdf") as doc:
        if list(formula_labels(doc.Root.StructTreeRoot)) != labels:
            issues.append("PDF formula tags or descriptions differ from review order")
    for name in ["accessible.html", "canvas-snippet.html"]:
        parser = Speech()
        parser.feed((out / name).read_text(encoding="utf8"))
        parser.close()
        if parser.labels != labels or parser.mathml != len(labels):
            issues.append(f"{name} MathML count or speech differs from review order")
    return issues


if __name__ == "__main__":
    import sys
    folder = Path(sys.argv[1])
    blocks = json.loads((folder / "reviewed.json").read_bytes())["blocks"]
    errors = check_equations(folder, blocks, [1])
    if errors:
        raise SystemExit(errors)
    print(folder.name, len(list(expressions(blocks))), "descriptions in review order across PDF, HTML and Canvas")
