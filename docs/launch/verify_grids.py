"""Independent source expectations for the two Phase 6 layout failures."""
from datetime import date, timedelta
import json
from pathlib import Path
import re
import subprocess
import unicodedata

import pymupdf

from verify_candidate import read_html, reading_outputs, ruled_grids, ROOT


def clean(text):
    return "".join(unicodedata.normalize("NFKC", text).split())


def table_cells(folder, tables):
    out = folder / "outputs/v1"
    expected = []
    markup = []
    for table in tables:
        rows = []
        for i, row in enumerate(table["rows"]):
            values = []
            for j, c in enumerate(row):
                value = clean(c["text"])
                values.append((c["colspan"], c["rowspan"], value))
                header = i < table["header_rows"] or (table["has_row_headers"] and j == 0)
                if value:
                    expected.append(("TH" if header else "TD", value))
            rows.append(values)
        markup.append(rows)
    script = ROOT / "web/tests/tagged_order.mjs"
    pages = json.loads(subprocess.check_output(["node", str(script), str(out/"accessible.pdf"), "--cells"]))
    # PDF.js can expose empty shell cells on both pages for one spanning table.
    assert [(role, clean(text)) for page in pages for role, text in page if clean(text)] == expected
    for file in ("accessible.html", "canvas-snippet.html"):
        saved = read_html((out/file).read_text(encoding="utf8")).tables
        assert [[[(w, h, clean(v)) for w, h, v in row] for row in t] for t in saved] == markup
    print(folder.name, len(expected), "nonempty tagged PDF cells and both markup grids verified")


def calendar(folder, tables):
    assert len(tables) == 2
    first, second = tables
    assert first["has_row_headers"] and first["header_rows"] == 2
    rows = [[c["text"] for c in row] for row in first["rows"]]
    assert rows[0] == ["School Months", "First Week", "Second Week", "Third Week", "Fourth Week",
                       "Instructional Days", "Non-Work Days", "Outside School Year"]
    assert [c["colspan"] for c in first["rows"][0]] == [1,5,5,5,5,1,1,1]
    assert rows[1] == list("MTWTF"*4)
    assert len(rows) == 15 and rows[-1][-3:] == ["183","25","14"]
    # Dates and codes transcribed independently of the converter. Row boundaries
    # follow four consecutive work weeks, including the final partial week.
    codes = {
        "B": "1126 1128 1224 1231", "C": "0618", "Symbol A": "0902",
        "L": "0901 1111 1127 1225 0101 0119 0216 0330 0525 0619",
        "R": "1124 1125 1222 1223 1226 1229 1230 0102 0323 0324 0325 0326 0327",
        "S": "0825 0826 0827 0828 0829 0622 0623 0624 0625 0626 0629 0630",
    }
    markers = {key: code for code, dates in codes.items() for key in dates.split()}
    count = 0
    for i, row in enumerate(rows[2:-1]):
        assert len(row) == 24
        start = date(2025, 8, 25) + timedelta(weeks=i*4)
        end = min(start + timedelta(days=25), date(2026, 6, 30))
        assert row[0] == f"{start:%B} {start.day} {end:%B} {end.day}"
        for j, cell in enumerate(row[1:21]):
            day = start + timedelta(days=7*(j//5)+j%5)
            if day > end:
                assert not cell
                continue
            code = markers.get(day.strftime("%m%d"), "")
            assert cell in [f"{code} {day.day}".strip(), f"{day:%b} {day.day}" if not code else None]
            count += 1
    assert count == 222
    with pymupdf.open(ROOT/"launch-inputs/final/A5.pdf") as src:
        source = ruled_grids(src[1])[0].extract()
        assert [[clean(c["text"]) for c in r] for r in second["rows"]] == [[clean(s) for s in r] for r in source]
    for text in reading_outputs(folder/"outputs/v1"):
        for phrase in ("Labor Day September 1", "Veterans Day November 11", "Symbol A School Year Starts",
                       "C School Year Closes", "B Board Holiday", "L Legal Holiday", "N Non-Duty Days",
                       "R Board Recess Days", "S Outside of 2025-26 School Year", "Juneteenth Day June 19"):
            assert clean(phrase) in clean(text)


def packet(tables):
    original = []
    with pymupdf.open(ROOT/"launch-inputs/final/C6.pdf") as src:
        for page in list(src)[2:5]:
            for grid in ruled_grids(page):
                original.append([[clean(s) for s in row] for row in grid.extract()])
    assert len(original) == 15
    original[9].extend(original.pop(10))  # The same titled group spans pages 4 and 5.
    assert len(tables) == len(original)
    # Printed titles and timing must belong to the right set of entries.
    keys = ["ACE Inhibitors", "Receptor Blockers", "Diuretics", "IF WEEKLY INJECTABLE",
            "SGLT2", "Diabetic Oral", "Diabetic Subcutaneous", "Long-Acting", "Weight Loss",
            "Stimulants", "Monoamine", "Herbal", "Recreational", "Direct Oral"]
    for table, rows, key in zip(tables, original, keys, strict=True):
        header, *data = table["rows"]
        assert len(header) == 1 and header[0]["colspan"] == len(rows[0])
        assert key in header[0]["text"] and table["header_rows"] == 1
        assert [[clean(c["text"]) for c in r] for r in data] == rows


def verify_grids(folder, blocks):
    tables = [b for b in blocks if b["type"] == "table"]
    if folder.name == "A5":
        calendar(folder, tables)
    else:
        packet(tables)
    table_cells(folder, tables)
