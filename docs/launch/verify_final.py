"""Separate mechanical checks from content blockers on the final, frozen inputs."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import unicodedata
import xml.etree.ElementTree as ET
from zipfile import ZipFile

import pymupdf

from run_final import sources
from verify_candidate import form_check, read_html, reading_outputs, read_pdf
from verify_grids import verify_grids
from verify_equations import check_equations
from app.text_quality import strip_repeated_headers_footers_and_watermarks


def tokens(text):
    text = unicodedata.normalize("NFKC", text).casefold()
    return re.findall(r"\w+", re.sub(r"page\s*\d+\s*of\s*\d+", "", text).replace("_", " "))


def _source_text(doc):
    # Exclude repeated running headers/footers/watermarks (PDF/UA-1 artifacts) while decoding TeX math fonts.
    texts, _ = strip_repeated_headers_footers_and_watermarks(doc, list(range(len(doc))))
    return "\n".join(texts[p] for p in sorted(texts))


def _mathml_visual_limit_order(markup: str) -> str:
    """MathML <msubsup>/<munderover> stores (base, lower, upper), whereas raw PDF top-to-bottom
    text extraction reads upper limits before lower limits. Swap child 2 & 3 only when comparing
    semantic MathML against raw PDF line order so every source token is still checked strictly."""
    ET.register_namespace("", "http://www.w3.org/1998/Math/MathML")

    def _swap_math(match: re.Match[str]) -> str:
        snippet = match.group(0)
        try:
            root = ET.fromstring(snippet)
        except ET.ParseError:
            return snippet
        for elem in root.iter():
            tag = elem.tag.split("}")[-1]
            if tag in ("msubsup", "munderover") and len(elem) == 3:
                elem[1], elem[2] = elem[2], elem[1]
        return ET.tostring(root, encoding="unicode")

    return re.sub(r"<math\b[^>]*>.*?</math>", _swap_math, markup, flags=re.S)


def sequence(source, outputs):
    with pymupdf.open(source) as doc:
        expected = tokens(_source_text(doc))
    texts = [
        " ".join(read_pdf(outputs / "accessible.pdf").text),
        *(
            "".join(read_html(_mathml_visual_limit_order((outputs / name).read_text(encoding="utf8"))).text)
            for name in ("accessible.html", "canvas-snippet.html")
        ),
    ]
    for fmt, text in zip(("PDF", "HTML", "Canvas"), texts, strict=True):
        actual = iter(tokens(text))
        for i, word in enumerate(expected):
            if word not in actual:
                raise AssertionError(f"{source.stem} {fmt} sequence diverged at token {i+1}")
    return len(expected)


def verify(source, candidate):
    code = source.stem
    folder = candidate / "offline" / code
    outputs = folder / "outputs/v1"
    data = json.loads((folder / "reviewed.json").read_bytes())
    report = json.loads((folder / "report.json").read_bytes())
    assert report["verified"] and report["failed_checks"] == 0
    assert not any(row["missing"] or row["inversions"] or not row["comparable"]
                   or row.get("untagged_pages") for row in report["order"].values())
    with ZipFile(outputs / "bundle.zip") as bundle:
        assert bundle.testzip() is None
        for name in ["accessible.pdf", "accessible.html", "canvas-snippet.html", "web-form.html"]:
            if name != "web-form.html" or (outputs / name).exists():
                assert bundle.read(name) == (outputs / name).read_bytes()
    if code in ("G5", "G6", "I6", "C6"):
        print(code, sequence(source, outputs), "source tokens present in order in three reading outputs")
        assert read_pdf(source).links <= read_pdf(outputs / "accessible.pdf").links
    if code in ("A6", "C5", "G5"):
        form_check(folder, {"A6": 57, "C5": 34, "G5": 14}[code])
    blocks = data["blocks"]
    kinds = Counter(b["type"] for b in blocks)
    if code == "A6":
        fields = [b for b in blocks if b["type"] == "form_field"]
        assert [b["options"] for b in fields if b["field_type"] == "radio"] == [["Yes", "No"]]
        assert sum(b["field_type"] == "checkbox" for b in fields) == 4
        for slot in ("Morning", "Afternoon"):
            assert sum(slot + " — " in b["label"] for b in fields) == 7
    if code == "C5":
        assert Counter(b["page"] for b in blocks if b["type"] == "form_field") == {1: 17, 2: 17}
    risks = []
    if code in ("A5", "C6"):
        if kinds["table"]:
            verify_grids(folder, blocks)
        else:
            risks.append("missing source grids")
    if code == "I5":
        figures = [b for b in blocks if b["type"] == "figure" and not b.get("is_decorative")]
        if (len(figures) != 11
                or any(not b.get("caption") or b.get("needs_human_alt_review")
                       or len((b.get("alt_text") or "").strip()) < 35
                       or "description needed" in (b.get("alt_text") or "").lower()
                       for b in figures)):
            risks.append("check graph associations and descriptions")
    if code in ("I5", "I6"):
        # Source exercises, derivative labels, calculus examples and set relations.
        if code == "I5":
            pages = [1, 2]
            min_per_page = {1: 10, 2: 3}
            req_ops = [
                ("fraction", r"\frac{1}{x}", "1 over x"),
                ("square root", r"\sqrt{x}", "square root of x"),
                ("exponential", r"e^{3x}", "e to the power of 3 x"),
                ("fractional exponent", r"^{3/2}", "3 over 2"),
                ("prime", "f'", "f prime"),
                ("double prime", "f''", "f double prime"),
            ]
        else:
            pages = [3, 4, 12, 13, 14, 15, 16]
            min_per_page = {3: 5, 4: 2, 12: 4, 13: 6, 14: 10, 15: 6, 16: 2}
            req_ops = [
                ("quotient fraction", r"\frac{f(x)}{g(x)}", "start fraction f of x over g of x end fraction"),
                ("integral", r"\int", "integral"),
                ("definite integral bounds", r"\int_{g(a)}^{g(b)}", "integral from g of a to g of b"),
                ("double integral", r"\iint", "double integral"),
                ("overbar complement", r"\overline{A}", "a bar"),
                ("big union", r"\bigcup_{i=1}^{n}", "union from i equals 1 to n"),
                ("big intersection", r"\bigcap_{i=1}^{n}", "intersection from i equals 1 to n"),
                ("set union", r"\cup", "union"),
                ("set intersection", r"\cap", "intersection"),
                ("empty set", r"\emptyset", "empty set"),
            ]
        risks.extend(check_equations(folder, blocks, pages, required_operators=req_ops, min_per_page=min_per_page))
    print(code, "verified", report["flagged_pages"], risks)
    return risks


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    results = [verify(source, args.candidate) for source in sources()]
    if any(results):
        raise SystemExit("Content review required. Structural verification alone cannot pass this gate.")
