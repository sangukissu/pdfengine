"""Recover a sideways ruled matrix with repeated, aligned subcolumns."""
from collections import defaultdict
from string import ascii_uppercase

import pymupdf as fitz

from app.schemas import ParagraphBlock, TableBlock, TableCell, TextRun


def _symbols(page, box):
    """Pair small matching vector marks in the grid and key without guessing their meaning."""
    shapes = defaultdict(list)
    for d in page.get_drawings():
        r = d["rect"]
        if (d["type"] != "f" or not (3 <= r.width <= 14 and 3 <= r.height <= 14)
                or not 3 <= len(d["items"]) <= 24 or any(a[0] != "l" for a in d["items"])):
            continue
        signature = tuple((round(p.x-r.x0, 1), round(p.y-r.y0, 1)) for _, a, b in d["items"] for p in (a, b))
        shapes[signature].append(r)
    names = iter(ascii_uppercase)
    for copies in shapes.values():
        if not any(r in box for r in copies) or sum(r.x0 > box.x1 for r in copies) != 1:
            continue
        key = next(names, None)
        if not key:
            break
        for r in copies:
            yield (*r, f"Symbol {key}")


def _text(words):
    return " ".join(w[4] for w in sorted(words, key=lambda w: (round(w[0]/3), -w[3])))


def _notes(words, page, name):
    """Read columns separated by continuous white space, then lines in each column."""
    columns = []
    edge = None
    for w in sorted(words, key=lambda w: -w[3]):
        if edge is None or edge - w[3] > 20:
            columns.append([])
        columns[-1].append(w)
        edge = w[1] if edge is None else min(edge, w[1])
    groups = []
    for column in columns:
        lines = []
        for w in sorted(column, key=lambda w: (w[0]+w[2])/2):
            if not lines or abs(w[0]+w[2]-lines[-1][0][0]-lines[-1][0][2]) > 7:
                lines.append([])
            lines[-1].append(w)
        # Adjacent columns may be a label/value list. Require every value
        # to line up with its own label, allowing a standalone heading.
        if groups and len(lines) >= 3 and len(groups[-1]) - len(lines) in (0, 1):
            labels = groups[-1][-len(lines):]
            if all(abs(_center(a[0])[0] - _center(b[0])[0]) <= 3 for a,b in zip(labels, lines)):
                for a,b in zip(labels, lines):
                    a.extend(b)
                continue
        groups.append(lines)
    for i, lines in enumerate(groups):
        for j, row in enumerate(lines):
            text = " ".join(w[4] for w in sorted(row, key=lambda w: -w[3]))
            yield ParagraphBlock(id=f"p{page}-{name}{i}-{j}", page=page, runs=[TextRun(text=text)])


def _center(w):
    return (w[0]+w[2])/2, (w[1]+w[3])/2


def _matrix(grid, words, number):
    # Each physical row is a logical column. A merged first cell spans both header levels.
    columns = [row.cells for row in reversed(grid.rows)]
    if not all(col[0] for col in columns) or columns[0][1] or sum(bool(c[1]) for c in columns) < 2:
        return None
    first, second, splits = [], [], []
    pattern = None
    for col in columns:
        title = _text([w for w in words if _center(w) in fitz.Rect(col[0])])
        if not title:
            return None
        if col[1] is None:
            first.append(TableCell(text=title, rowspan=2, is_header=True, header_scope="col"))
            splits.append([])
            continue
        labels = sorted((w for w in words if _center(w) in fitz.Rect(col[1])), key=lambda w: -w[3])
        centers = [_center(w)[1] for w in labels]
        if not 2 <= len(labels) <= 10 or any(a-b < 7 for a, b in zip(centers, centers[1:])):
            return None
        if pattern and pattern != [w[4] for w in labels]:
            return None
        pattern = [w[4] for w in labels]
        first.append(TableCell(text=title, colspan=len(labels), is_header=True, header_scope="col"))
        second.extend(TableCell(text=s, is_header=True, header_scope="col") for s in pattern)
        splits.append(centers)
    if sum(c.colspan for c in first) > 28:
        return None
    rows = [first, second]
    extras = []
    for i in range(2, grid.col_count):
        row = []
        cells = [col[i] for col in columns]
        if not any(cells):
            return None
        if not all(cells):
            # A partial trailing row of totals can have a printed title just outside its border.
            k = next(j for j, c in enumerate(cells) if c)
            if i != grid.col_count-1 or not k or not all(cells[k:]) or any(splits[k:]):
                return None
            r = fitz.Rect(cells[k])
            margin = [w for w in words if r.x0 <= _center(w)[0] < r.x1 and _center(w)[1] >= r.y1]
            label = [w for w in margin if _center(w)[1] <= columns[k-1][0][3]]
            if not label:
                return None
            extras.extend(w for w in margin if w not in label)
            row = [TableCell(text=_text(label))] + [TableCell() for _ in range(sum(c.colspan for c in first[:k])-1)]
        for box, centers in zip(cells, splits):
            if not box:
                continue
            parts = [[] for _ in range(len(centers) or 1)]
            for w in words:
                if _center(w) not in fitz.Rect(box):
                    continue
                offset = 0
                if centers:
                    distances = [abs(_center(w)[1]-v) for v in centers]
                    offset = distances.index(min(distances))
                    if sorted(distances)[1]-min(distances) < 3:
                        return None
                parts[offset].append(w)
            row.extend(TableCell(text=_text(part)) for part in parts)
        if not row or not row[0].text:
            return None
        rows.append(row)
    return TableBlock(id=f"p{number}-matrix", page=number, rows=rows, has_row_headers=True, header_rows=2), extras


def sideways_grid(page, grid, number, figures, tokens, expected):
    """Only replace when every source token survives and no artwork overlaps the grid."""
    box = fitz.Rect(grid.bbox)
    if not 3 <= grid.row_count <= 16 or not 4 <= grid.col_count <= 80:
        return None
    for f in figures:
        if not f.bbox or f.bbox[3] * page.rect.width / 1000 > box.x0:
            return None
    marks = list(_symbols(page, box))
    words = page.get_text("words") + marks
    inside = [w for w in words if _center(w) in box]
    built = _matrix(grid, inside, number)
    if not built:
        return None
    table, extra = built
    before = [w for w in words if _center(w)[0] < box.x0]
    after = [w for w in words if _center(w)[0] >= box.x1]
    text = _text(before + after + extra) + " " + " ".join(c.text for row in table.rows for c in row)
    if tokens(text) != expected + tokens(_text(marks)):
        return None
    return [*figures, *_notes(before, number, "pre"), table, *_notes(extra + after, number, "post")]
