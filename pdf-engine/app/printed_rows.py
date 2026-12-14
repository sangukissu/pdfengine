"""Turn printed form rows into answers once, in reading order, during fallback extraction."""
import re

import pymupdf as fitz

from app.native_inputs import Line
from app.printed_blanks import labeled_blanks
from app.ruled_tables import ruled_grids
from app.schemas import FormFieldBlock

_PAIR = re.compile(r"([^_?]+\?)\s*(yes|no|sí)\s*_{2,}\s*(yes|no|sí)\s*_{2,}", re.I)
_RULE = re.compile(r"_{3,}")


def _blank_matrices(page, lines, replacements, skip, number):
    """Only expand a completely empty rectangle with explicit, unique labels on both axes."""
    for grid in ruled_grids(page):
        if not (3 <= grid.row_count <= 16 and 3 <= grid.col_count <= 16):
            continue
        rows = grid.extract()
        columns = rows[0][1:]
        names = [r[0] for r in rows[1:]]
        if (rows[0][0] != "" or any(v != "" for r in rows[1:] for v in r[1:])
                or not all(x and x.strip() for x in names + columns)
                or len(set(names)) != len(names) or len(set(columns)) != len(columns)):
            continue
        box = fitz.Rect(grid.bbox)
        indices = [i for i, line in enumerate(lines) if box.contains((line.box.tl + line.box.br) / 2)]
        if not indices or any(i in skip or i in replacements for i in indices):
            continue
        if "".join("".join(lines[i].text.split()) for i in indices) != "".join("".join(s.split()) for s in columns + names):
            continue
        fields = []
        for name in names:
            for column in columns:
                key = f"p{number}-grid{indices[0]}-{len(fields)}"
                fields.append(FormFieldBlock(id=key, page=number, field_name=key, label=f"{name} — {column}"))
        replacements[indices[0]] = fields
        skip.update(indices[1:])


def printed_rows(page, number, blocks):
    """Return mixed source dictionaries and typed answers. Keep unrecognized lines verbatim."""
    if page.first_widget or page.rotation or page.get_links():
        return None
    lines = []
    entries = []
    for block in blocks:
        if block["type"] != 0:
            entries.append((None, block))
            continue
        for line in block["lines"]:
            spans = line["spans"]
            text = "".join(s["text"] for s in spans).strip()
            if not text:
                continue
            entries.append((len(lines), dict(block, lines=[line], bbox=line["bbox"])))
            lines.append(Line(fitz.Rect(line["bbox"]), text, all(s["flags"] & 16 for s in spans)))
    if len(lines) > 500 or sum(bool(_RULE.search(l.text)) for l in lines) < 4:
        return None
    # A full-width writing area belongs to the question above, never to the next section.
    replacements = {}
    skip = set()
    multi_select = False
    for i, line in enumerate(lines):
        if i in skip:
            continue
        key = f"p{number}-row{i}"
        if re.match(r"^(?:check|mark|select)\s+(?:all|any)\b", line.text, re.I):
            multi_select = True
            continue
        if multi_select:
            # Short marks following a check-all instruction, including a
            # detached mark aligned to the same baseline as its prompt.
            label = re.fullmatch(r"(.+?)\s*_{2,10}", line.text)
            next_line = lines[i+1] if i+1 < len(lines) else None
            if (not label and next_line and re.fullmatch(r"_{2,10}", next_line.text)
                    and abs(line.box.y0 - next_line.box.y0) <= 3 and next_line.box.x0 > line.box.x1):
                label = re.fullmatch(r"(.+)", line.text)
                skip.add(i+1)
            if label and "___" not in label[1]:
                replacements[i] = [FormFieldBlock(id=key, page=number, field_name=key,
                                                  label=label[1], field_type="checkbox")]
                continue
            multi_select = False
        pairs = list(_PAIR.finditer(line.text))
        if (pairs and "".join(m[0] for m in pairs) == line.text
                and all({m[2].lower(), m[3].lower()} in ({"yes", "no"}, {"sí", "no"}) for m in pairs)):
            replacements[i] = [
                FormFieldBlock(id=f"{key}-{j}", page=number, field_name=f"{key}-{j}",
                               label=m[1].strip(), field_type="radio", options=[m[2], m[3]])
                for j, m in enumerate(pairs)
            ]
            continue
        if not (line.text.endswith(("?", ":", ")")) and not _RULE.search(line.text)):
            continue
        j = i + 1
        while (j < len(lines) and _RULE.fullmatch(lines[j].text)
               and abs(lines[j].box.x0 - line.box.x0) <= 4
               and lines[j].box.width >= page.rect.width / 2
               and 0 < lines[j].box.y0 - lines[j-1].box.y0 <= 28):
            j += 1
        if j > i + 1:
            replacements[i] = [FormFieldBlock(id=key, page=number, field_name=key, label=line.text,
                                               field_type="textarea" if j > i + 2 else "text")]
            skip.update(range(i + 1, j))
    mapped, used = labeled_blanks(lines, number, excluded=skip | set(replacements))
    if len(mapped) < 3:
        return None
    replacements.update(mapped)
    skip.update(used)
    _blank_matrices(page, lines, replacements, skip, number)
    return [part for i, block in entries if i not in skip for part in replacements.get(i, [block])]
