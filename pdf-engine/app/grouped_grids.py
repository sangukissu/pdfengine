"""Restore grids with a printed group title above the border and no column-title row."""
import re

import pymupdf as fitz

from app.schemas import HeadingBlock, ParagraphBlock, TableBlock, TableCell, TextRun


def _emphasized(line):
    spans = [s for s in line["spans"] if s["text"].strip()]
    return all(s["flags"] & fitz.TEXT_FONT_BOLD or
               re.search(r"(?:medium|bold|heavy|black)", s["font"], re.I) for s in spans)


def _section(lines, top, left, right):
    """Only attach contiguous, emphasized lines. Leave preceding context in the document."""
    i = len(lines)
    edge = top
    while i:
        rect, text, strong = lines[i-1]
        centered = abs(rect.x0 + rect.x1 - left - right) < 8
        limit = (42 if centered else 18) if i == len(lines) else 6
        if (not strong or not -4 <= edge - rect.y1 <= limit
                or rect.x0 < left-4 or rect.x1 > right+4 or len(text) > 180):
            break
        i -= 1
        edge = rect.y0
    return lines[:i], "\n".join(text for _, text, _ in lines[i:])


def _prose(lines, page, prefix, headings):
    for i, (_, text, strong) in enumerate(lines):
        args = dict(page=page, id=f"p{page}-{prefix}-{i}")
        if text in headings:
            yield HeadingBlock(**args, text=text, level=headings[text])
        else:
            yield ParagraphBlock(**args, runs=[TextRun(text=text, bold=bool(strong))])


def grouped_grids(grids, source_lines, number, height, headings, prior):
    """Require repeated rectangular grids and distinct typography for data and titles."""
    if not 2 <= len(grids) <= 30 or any(
        not (2 <= g.col_count <= 8 and 1 <= g.row_count <= 50)
        or any(c is None for row in g.rows for c in row.cells) for g in grids
    ):
        return None
    lines = [(fitz.Rect(l["bbox"]), "".join(s["text"] for s in l["spans"]).strip(), _emphasized(l))
             for l in source_lines]
    result = []
    bottom = 0
    carry = None
    for i, grid in enumerate(sorted(grids, key=lambda g: g.bbox[1])):
        x0, y0, x1, y1 = grid.bbox
        if y0 < bottom or abs(grids[0].bbox[0]-x0) > 4 or abs(grids[0].bbox[2]-x1) > 4:
            return None
        bottom = y1
        before, after = [], []
        cells = [[[] for _ in r.cells] for r in grid.rows]
        for rect, text, strong in lines:
            center = (rect.tl + rect.br) / 2
            if center.y < y0:
                before.append((rect, text, strong))
            elif center.y >= y1:
                after.append((rect, text, strong))
            else:
                matches = [(r, c) for r, row in enumerate(grid.rows) for c, area in enumerate(row.cells)
                           if center in fitz.Rect(area)]
                if len(matches) != 1 or strong or "___" in text:
                    return None
                r, c = matches[0]
                area = grid.rows[r].cells[c]
                if rect.x0 < area[0]-3 or rect.x1 > area[2]+3:
                    return None
                cells[r][c].append(text)
        lines = after
        context, title = _section(before, y0, x0, x1)
        columns = [c[0] for c in grid.rows[0].cells] + [x1]
        if title:
            header = [TableCell(text=title, colspan=grid.col_count, is_header=True, header_scope="col")]
        elif (i == 0 and not before and y0 < height * .15 and prior and prior[0] == number-1
              and len(prior[2]) == 1 and prior[2][0].colspan == grid.col_count
              and len(prior[1]) == len(columns) and all(abs(a-b) <= 3 for a,b in zip(columns, prior[1]))):
            header = prior[2]
        else:
            return None
        if any(not any(row) for row in cells):
            return None
        result.extend(_prose(context, number, f"before{i}", headings))
        rows = [[TableCell(text=" ".join(parts)) for parts in row] for row in cells]
        result.append(TableBlock(id=f"p{number}-group{i}", page=number, rows=[header, *rows]))
        if bottom > height * .8:
            carry = (number, columns, header)
    result.extend(_prose(lines, number, "after", headings))
    return result, carry if not lines else None
