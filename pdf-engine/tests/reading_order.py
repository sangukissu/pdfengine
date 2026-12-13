"""Compare unique text spans in the reviewed sequence against exported reading order."""
import json
from pathlib import Path
import subprocess
import unicodedata

from app.export_inventory import read_html


def _normalize(value):
    return "".join(c for c in unicodedata.normalize("NFKC", value).casefold() if c.isalnum())


def _runs(obj):
    return "".join(run["text"] for run in obj.get("runs") or []) or obj.get("text", "")


def anchors(blocks):
    for block in blocks:
        kind = block["type"]
        if kind in ("heading", "paragraph", "quote"):
            values = [_runs(block)]
        elif kind == "list":
            values = [_runs(item) for item in block["items"]]
        elif kind == "table":
            values = ["".join(map(_runs, row)) for row in block["rows"]]
        else:
            continue
        for i, value in enumerate(values):
            key = _normalize(value)[:48]
            if len(key) >= 12:
                yield f"{block['id']}:{i}", key


def compare(sequence, text):
    target = _normalize(text)
    seen = set()
    previous = None
    matched = ambiguous = 0
    reversed_pairs = []
    absent = []
    for label, key in sequence:
        pos = target.find(key)
        if key in seen or (pos >= 0 and target.find(key, pos + 1) >= 0):
            ambiguous += 1
            continue
        seen.add(key)
        if pos < 0:
            absent.append(label)
            continue
        if previous and pos < previous[0]:
            reversed_pairs.append([previous[1], label])
        previous = (pos, label)
        matched += 1
    return dict(matched=matched, ambiguous=ambiguous, missing=len(absent), examples=absent[:5],
                inversions=len(reversed_pairs), pairs=reversed_pairs[:5],
                comparable=matched >= 2 and matched > len(absent))


def verify_order(work: Path):
    blocks = json.loads((work / "reviewed.json").read_bytes())["blocks"]
    expected = list(anchors(blocks))
    out = work / "outputs/v1"
    script = Path(__file__).resolve().parents[2] / "web/tests/tagged_order.mjs"
    pages = json.loads(subprocess.check_output(["node", str(script), str(out / "accessible.pdf")]))
    result = {"pdf": compare(expected, "".join(p or "" for p in pages))}
    result["pdf"]["untagged_pages"] = [i for i, p in enumerate(pages, 1) if p is None]
    for name, filename in [("html", "accessible.html"), ("canvas", "canvas-snippet.html")]:
        inventory = read_html((out / filename).read_text(encoding="utf8"))
        result[name] = compare(expected, "".join(inventory.text))
    return result
