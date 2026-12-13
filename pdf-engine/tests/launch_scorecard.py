"""Summarize saved development runs without API requests or customer data."""
import argparse
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pdf-engine"))
from app.export_inventory import read_html, read_pdf


def ordered(source, output):
    """Word subsequence only. PDF content streams can differ from the intended reading order."""
    def words(value):
        return re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", value).casefold().replace("\u200c", ""))

    expected = words(source)
    if not expected:
        return "unknown"
    tokens = iter(words(output))
    return "yes" if all(word in tokens for word in expected) else "review"


def summarize(case, folder, mode, requests):
    work = folder / case["id"]
    report = json.loads((work / "report.json").read_bytes())
    path = ROOT / "launch-inputs" / "development" / (case["id"] + ".pdf")
    if not (hashlib.sha256(path.read_bytes()).hexdigest() == case["sha256"] == report["sha256"]):
        raise ValueError(f"Source changed for {work}")
    if report["pages"] != case["pages"] or report["status"] != "complete":
        raise ValueError(f"Incomplete benchmark for {work}")
    exports = work / "outputs/v1"
    files = ["accessible.pdf", "accessible.html", "canvas-snippet.html"]
    form = exports / "web-form.html"
    if form.exists():
        files.append(form.name)
    with zipfile.ZipFile(exports / "bundle.zip") as bundle:
        intact = bundle.testzip() is None and all(bundle.read(f) == (exports / f).read_bytes() for f in files)
    source = read_pdf(path)
    pdf = read_pdf(exports / files[0])
    html, canvas = [read_html((exports / file).read_text(encoding="utf8")) for file in files[1:3]]
    delivery = report["delivery"]
    order = report["order"]
    checked = [order[key] for key in ("pdf", "html", "canvas")]
    complete_text = delivery["pages_compared"] + delivery["pages_blank"] == case["pages"]
    return dict(
        case=case["id"], mode=mode, pages=case["pages"], calls=requests, verified=report["verified"],
        zip_ok=intact, min_recall=report["recall"], flagged_pages=" ".join(map(str, report["flagged_pages"])),
        findings=" ".join(sorted({f["code"] for f in delivery["findings"]})),
        source_controls=source.fields, pdf_controls=pdf.fields,
        form_controls=read_html(form.read_text(encoding="utf8")).fields if form.exists() else "",
        html_tables=len(html.tables), lost_pdf_links=len(source.links - pdf.links),
        pdf_matched=order["pdf"]["matched"], pdf_ambiguous=order["pdf"]["ambiguous"],
        comparable=all(r["comparable"] and not r.get("untagged_pages") for r in checked),
        missing=sum(r["missing"] for r in checked), inversions=sum(r["inversions"] for r in checked),
        source_sequence=" ".join(ordered(" ".join(source.text), value) for value in (
            " ".join(pdf.text), "".join(html.text), "".join(canvas.text)
        )) if complete_text else "unknown",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", type=Path)
    parser.add_argument("replay", help="Saved replay folder name inside runs")
    parser.add_argument("--candidate", action="store_true", help="Summarize the new offline and replay runs only")
    args = parser.parse_args()
    calls = Counter((args.runs / "phase2-requests.log").read_text().splitlines())
    cases = json.loads((ROOT / "docs/launch/acceptance.json").read_bytes())
    rows = []
    for case in cases:
        if case["stage"] != "development":
            continue
        if args.candidate:
            work = args.runs / args.replay
            if not case["live"]:
                rows.append(summarize(case, work / "offline", "offline", 0))
            if case["live"] or calls[case["id"]]:
                rows.append(summarize(case, work / "replay", "replay", 0))
            continue
        primary = "live" if case["live"] else "offline"
        modes = [primary]
        if (args.runs / "followup" / case["id"]).is_dir():
            modes.append("followup")
        if calls[case["id"]]:
            modes.append("replay")
        for mode in modes:
            folder = args.runs / (args.replay if mode == "replay" else mode)
            count = calls[case["id"]] if mode in ("live", "followup") else 0
            rows.append(summarize(case, folder, mode, count))
    if not args.candidate and sum(r["calls"] for r in rows) != sum(calls.values()):
        raise ValueError("Unreconciled request ledger")
    writer = csv.DictWriter(sys.stdout, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)


if __name__ == "__main__":
    main()
