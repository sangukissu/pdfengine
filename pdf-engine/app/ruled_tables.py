"""Recover ruled data tables when extraction produced only flat, verbatim text."""
from collections import Counter
import re

import pymupdf as fitz

from app.grouped_grids import grouped_grids
from app.sideways_grid import sideways_grid
from app.schemas import FigureBlock, HeadingBlock, ParagraphBlock, TableBlock, TableCell, TextRun


def ruled_grids(page):
    """Use vector rules only. Older PyMuPDF versions have no layout keyword."""
    if page.rotation or not 4 <= len(page.get_drawings()) <= 1500:
        return []
    try:
        return page.find_tables(use_layout=False).tables
    except TypeError as exc:
        if "use_layout" not in str(exc):
            raise
        return page.find_tables().tables


def _center(rect):
    return (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2


def _tokens(text):
    return Counter(re.findall(r"\w+|[^\w\s]", text))


def _table(grid, lines, page, index, previous):
    xs = sorted({c[0] for row in grid.rows for c in row.cells if c} | {grid.bbox[2]})
    ys = sorted({row.bbox[1] for row in grid.rows} | {grid.bbox[3]})
    if len(xs) != grid.col_count + 1 or len(ys) != grid.row_count + 1:
        return None
    header = [bold for box, _, bold in lines if _center(box)[1] < ys[1]]
    rows = []
    for r, row in enumerate(grid.rows):
        cells = []
        for rect in row.cells:
            if rect is None:
                continue
            cell = fitz.Rect(rect)
            content = []
            for box, text, _ in lines:
                if _center(box) in cell:
                    if box[0] < cell.x0 - 3 or box[2] > cell.x1 + 3:
                        return None
                    content.append(text)
            width = sum(rect[0] < x <= rect[2] for x in xs)
            height = sum(rect[1] < y <= rect[3] for y in ys)
            if not 1 <= width <= 20 or not 1 <= height <= 20:
                return None
            cells.append(TableCell(text=" ".join(content), colspan=width, rowspan=height))
        if not cells:
            return None
        rows.append(cells)
    if not header or not all(header):
        # A continuation requires a matching previous grid with the same column boundaries.
        if (not previous or previous[0] != page - 1 or len(previous[1]) != len(xs)
                or any(abs(a-b) > 4 for a,b in zip(previous[1], xs)) or any(header)):
            return None
        rows.insert(0, previous[2])
    if any(not c.text or c.rowspan > 1 for c in rows[0]):
        return None
    for cell in rows[0]:
        cell.is_header, cell.header_scope = True, "col"
    return TableBlock(id=f"p{page}-grid{index}", page=page, rows=rows), xs


def restore_tables(page, blocks, meta, prior):
    """Replace only fully accounted-for prose on simple pages, never an edited AST."""
    if (meta.text_layer_trust != "high" or meta.is_scanned or meta.was_two_up_split
            or page.first_widget or page.get_links() or not blocks
            or any(not isinstance(b, (HeadingBlock, ParagraphBlock, FigureBlock)) for b in blocks)
            or any(r.href or r.math_latex or r.footnote_text or r.code or r.lang
                   for b in blocks if isinstance(b, ParagraphBlock) for r in b.runs)):
        return None
    grids = ruled_grids(page)
    if not grids or len(grids) > 100:
        return None
    lines = []
    raw = []
    for b in page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]:
        for line in b.get("lines", []):
            spans = [s for s in line["spans"] if s["text"].strip()]
            text = "".join(s["text"] for s in line["spans"]).strip()
            if text:
                raw.append(line)
                lines.append((line["bbox"], text, all(s["flags"] & 16 for s in spans)))
    figures = [b for b in blocks if isinstance(b, FigureBlock)]
    flat = " ".join(b.text if isinstance(b, HeadingBlock) else "".join(r.text for r in b.runs)
                    for b in blocks if not isinstance(b, FigureBlock))
    expected = _tokens(" ".join(line[1] for line in lines))
    if not lines or expected != _tokens(flat) or len(lines) > 1500:
        return None
    headings = {b.text: b.level for b in blocks if isinstance(b, HeadingBlock)}
    if len(grids) == 1 and all(l["dir"] == (0, -1) for l in raw):
        rebuilt = sideways_grid(page, grids[0], meta.page, figures, _tokens, expected)
        if rebuilt:
            blocks[:] = rebuilt
            meta.review_warnings.append(
                "Check the restored subcolumns, dates and symbols against the source key. "
                "Outlined printing outside the grid may be missing."
            )
        return None
    if any(l["dir"] != (1, 0) for l in raw):
        return None
    if not figures and len(grids) > 1:
        grouped = grouped_grids(grids, raw, meta.page, page.rect.height, headings, prior)
        if grouped:
            blocks[:], carry = grouped
            return carry
    if any(not (2 <= t.col_count <= 16 and 3 <= t.row_count <= 100) for t in grids):
        return None
    lines.sort(key=lambda line: (round(line[0][1] / 3), line[0][0]))
    positioned = []
    carry = None
    for i, grid in enumerate(sorted(grids, key=lambda t: t.bbox[1])):
        box = fitz.Rect(grid.bbox)
        inside = [l for l in lines if _center(l[0]) in box]
        if not inside or any(l[0][0] < box.x0 - 3 or l[0][2] > box.x1 + 3 for l in inside):
            return None
        result = _table(grid, inside, meta.page, i, prior if i == 0 and box.y0 < page.rect.height * .15 else None)
        if not result:
            return None
        table, xs = result
        data = table.rows[-grid.row_count:]
        if _tokens(" ".join(c.text for row in data for c in row)) != _tokens(" ".join(l[1] for l in inside)):
            return None
        positioned.append((box.y0, table))
        lines = [l for l in lines if _center(l[0]) not in box]
        if box.y1 > page.rect.height * .8:
            carry = (meta.page, xs, table.rows[0])
    for figure in figures:
        if not figure.bbox or len(figure.bbox) != 4:
            return None
        top, _, bottom, _ = figure.bbox
        top, bottom = (v * page.rect.height / 1000 for v in (top, bottom))
        if any(top < g.bbox[3] and bottom > g.bbox[1] for g in grids):
            return None
        positioned.append((top, figure))
    for j, (rect, text, bold) in enumerate(lines):
        args = dict(id=f"p{meta.page}-line{j}", page=meta.page)
        block = (HeadingBlock(**args, text=text, level=headings[text]) if text in headings else
                 ParagraphBlock(**args, runs=[TextRun(text=text, bold=bold)]))
        positioned.append((rect[1], block))
    blocks[:] = [b for _, b in sorted(positioned, key=lambda entry: entry[0])]
    return carry
