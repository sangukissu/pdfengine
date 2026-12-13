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


def _choice_panel(prefix, grid, grids, table):
    """Map short printed choices by the source column spans, never a guessed model span."""
    if len(prefix) < 3 or len(prefix[0]) < 3 or not prefix[0][0].text.strip().endswith(":"):
        return None
    nested = [g for g in grids if g is not grid and grid.bbox[0] <= g.bbox[0] < g.bbox[2] <= grid.bbox[2]
              and grid.bbox[1] <= g.bbox[1] < g.bbox[3] <= grid.rows[0].bbox[3]]
    if len(nested) != 1:
        return None
    values = nested[0].extract()
    if len(values) < 2 or len(values[0]) < 3 or not any(v == "" for row in values[1:] for v in row):
        return None
    heading, *categories = [_text(c.text) for c in prefix[0]]
    headers = [_text(c) for c in values[0] if c]
    if headers != [_text(c.text) for c in prefix[1]]:
        return None
    # The enclosing cell must actually contain the individual category labels.
    printed = _text(grid.extract()[0][0] or "")
    if heading not in printed or any(label not in printed for label in categories):
        return None
    options = [_text(v) for row in values[1:] for v in row if v]
    supplied = [line.strip() for row in prefix[2:] for c in row for line in c.text.splitlines() if line.strip()]
    if Counter(options) != Counter(supplied) or len(options) < 2:
        return None
    if any(not s or len(s.split()) > 4 or any(c.isdigit() for c in s) for s in categories + headers + options):
        return None
    result = [HeadingBlock(id=table.id + "-choices", page=table.page, text=heading, level=3)]

    def add(label, kind="checkbox", section=heading):
        bid = f"{table.id}-option{len(result)}"
        result.append(FormFieldBlock(id=bid, field_name=bid, page=table.page,
                                     field_type=kind, label=label, section=section))

    for category in categories:
        add(category)
    # A merged column header owns each choice underneath it. Keep checkboxes
    # independent because a paper grid cannot establish mutual exclusion.
    parent = ""
    for col, header in enumerate(values[0]):
        if header:
            parent = _text(header)
            add(parent)
        if not parent:
            return None
        for row in values[1:]:
            if row[col]:
                choice = _text(row[col])
                add(f"{parent} — {choice}", "text" if choice.startswith("#") else "checkbox", parent)
    return result


def recover_boxed_prompts(page, blocks, meta):
    tables = [b for b in blocks if isinstance(b, TableBlock)]
    if (meta.text_layer_trust != "high" or meta.was_two_up_split or meta.is_scanned
            or len(tables) != 1 or page.first_widget or not any(isinstance(b, FormFieldBlock) for b in blocks)):
        return
    table = tables[0]
    if not table.rows or any(c.runs for row in table.rows for c in row):
        return
    grids = ruled_grids(page)
    for grid in grids:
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
            controls = _choice_panel(prefix, grid, grids, table)
            replacements[:0] = controls or [table.model_copy(update={"rows": prefix})]
        blocks[index:index+1] = replacements
        meta.review_warnings.append(
            "Writing boxes were converted to inputs. Check the sections and choices. "
            "Confirm which choices may be selected together."
        )
        return
