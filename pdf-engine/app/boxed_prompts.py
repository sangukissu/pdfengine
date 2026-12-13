"""Read labelled writing boxes in flat forms without making data tables editable."""
from collections import Counter

from app.ruled_tables import ruled_grids
from app.schemas import FormFieldBlock, HeadingBlock, TableBlock


def _text(value):
    return " ".join(value.split())


def _box_rows(grid):
    """Require short prompts and physical space to write. Leave dense choice grids alone."""
    rows = []
    for row, values in zip(grid.rows, grid.extract()):
        cells = [(rect, text) for rect, text in zip(row.cells, values) if rect and text and text.strip()]
        if not cells:
            continue
        if any(len(text.split()) > 10 or len(text.splitlines()) > 2 or not any(c.isalpha() for c in text)
               or any(c.isdigit() for c in text) for _, text in cells):
            rows.clear()
            continue
        if len(cells) > 3:
            rows.clear()
            continue
        writing = any(rect[3] - rect[1] >= 26 and rect[2] - rect[0] >= 100 for rect, _ in cells)
        empty_box = any(rect and rect[2] - rect[0] >= 100 and not value
                        for rect, value in zip(row.cells, values))
        if not writing and not empty_box and len(cells) > 1:
            rows.clear()
            continue
        labels = [line.strip() for _, value in cells for line in value.splitlines() if line.strip()]
        heading = not (writing or empty_box) or (len(cells) > 1 and labels[0].isupper() and len(labels[0].split()) > 1)
        rows.append((labels, heading))
    return rows


def recover_boxed_prompts(page, blocks, meta):
    tables = [b for b in blocks if isinstance(b, TableBlock)]
    if (meta.text_layer_trust != "high" or meta.was_two_up_split or meta.is_scanned
            or len(tables) != 1 or page.first_widget or not any(isinstance(b, FormFieldBlock) for b in blocks)):
        return
    table = tables[0]
    if not table.rows or any(c.runs for row in table.rows for c in row):
        return
    for grid in ruled_grids(page):
        rows = _box_rows(grid)
        if len(rows) < 4 or len(rows) > len(table.rows):
            continue
        # Each printed row must agree with the reading, including cell sequence.
        tail = table.rows[-len(rows):]
        if any(_text(" ".join(c.text for c in row)) != _text(" ".join(labels))
               for row, (labels, _) in zip(tail, rows)):
            continue
        if sum(1 for labels, _ in rows if len(labels) > 1) < 2:
            continue
        if sum(1 for labels, _ in rows for label in labels if label.endswith((":", "#", "$"))) < 2:
            continue
        replacements = []
        section = None
        counts = Counter(label for labels, _ in rows for label in labels)
        for labels, heading in rows:
            for j, label in enumerate(labels):
                bid = f"{table.id}-box{len(replacements)}"
                if heading and not j:
                    section = label
                    block = HeadingBlock(id=bid, page=meta.page, level=3, text=label)
                else:
                    if j and counts[label] > 1:
                        label = f"{labels[0]} — {label}"
                    block = FormFieldBlock(id=bid, page=meta.page, label=label, field_name=bid, section=section)
                replacements.append(block)
        index = blocks.index(table)
        prefix = table.rows[:-len(rows)]
        if prefix:
            replacements.insert(0, table.model_copy(update={"rows": prefix}))
        blocks[index:index+1] = replacements
        meta.review_warnings.append(
            "Writing boxes were converted to inputs. Check the section boundaries and any choices "
            "that still appear as a table."
        )
        return
