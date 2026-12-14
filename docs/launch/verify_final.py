"""Separate mechanical checks from content blockers on the final, frozen inputs."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import unicodedata
from zipfile import ZipFile

import pymupdf

from run_final import sources
from verify_candidate import form_check, reading_outputs, read_pdf
from verify_grids import verify_grids
from verify_equations import check_equations


def tokens(text):
    text = unicodedata.normalize("NFKC", text).casefold()
    return re.findall(r"\w+", re.sub(r"page\s*\d+\s*of\s*\d+", "", text).replace("_", " "))


def sequence(source, outputs):
    with pymupdf.open(source) as doc:
        expected = tokens(" ".join(p.get_text() for p in doc))
    for fmt, text in zip(("PDF", "HTML", "Canvas"), reading_outputs(outputs), strict=True):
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
        if len(figures) != 11 or any(not b.get("caption") or b.get("needs_human_alt_review") for b in figures):
            risks.append("check graph associations and descriptions")
    if code in ("I5", "I6"):
        # Source exercises, derivative labels, calculus examples and set relations.
        pages = [1, 2] if code == "I5" else [3, 4, 12, 13, 14, 15]
        risks.extend(check_equations(folder, blocks, pages))
    print(code, "verified", report["flagged_pages"], risks)
    return risks


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    results = [verify(source, args.candidate) for source in sources()]
    if any(results):
        raise SystemExit("Content review required. Structural verification alone cannot pass this gate.")
