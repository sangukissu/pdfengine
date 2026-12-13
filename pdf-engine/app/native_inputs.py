"""Reconstruct dense blank AcroForms from actual controls and their printed coordinates."""
from collections import Counter, defaultdict
from dataclasses import dataclass
import re

import pymupdf as fitz
from app.choice_groups import group_native_pairs

from app.schemas import FigureBlock, FormFieldBlock, HeadingBlock, ParagraphBlock, TextRun
from app.source_layer import _humanize_name, _to_block, _widget_spec


@dataclass
class Line:
    box: fitz.Rect
    text: str
    bold: bool


def _lines(page):
    data = page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)
    for block in data["blocks"]:
        for line in block.get("lines", []):
            text = "".join(s["text"] for s in line["spans"]).strip()
            if text and any(c.isprintable() for c in text):
                yield Line(fitz.Rect(line["bbox"]), text, all(s["flags"] & 16 for s in line["spans"]))


def _column_names(specs, lines, used):
    """A repeated column of blank boxes can have a single heading above its first row."""
    columns = defaultdict(list)
    for i, spec in enumerate(specs):
        rect = spec["rect"]
        if spec["type"] in ("text", "textarea"):
            columns[round(rect.x0 / 3), round(rect.x1 / 3)].append(i)
    labels = {}
    groups = []
    for column in columns.values():
        group = []
        for i in column:
            if group and specs[i]["rect"].y0 - specs[group[-1]]["rect"].y1 > 8:
                groups.append(group)
                group = []
            group.append(i)
        groups.append(group)
    for indices in groups:
        if len(indices) < 2:
            continue
        first = specs[indices[0]]["rect"]
        above = [l for l in lines if first.x0 - 2 <= l.box.x0 and l.box.x1 <= first.x1 + 2
                 and -2 <= first.y0 - l.box.y1 <= 7 and l.text.strip(":")]
        if len(above) == 1:
            used.add(lines.index(above[0]))
            for n, i in enumerate(indices, 1):
                labels[i] = f"{above[0].text} ({n})"
    return labels


def _adjacent(spec, lines, used, specs):
    """Match text on the control's own row. A checkbox may precede or follow its prompt."""
    r = spec["rect"]
    # A box labelled on top may have a different prompt to its left in the same row.
    if spec["type"] in ("text", "textarea"):
        above = [i for i, l in enumerate(lines) if i not in used and abs(l.box.x0 - r.x0) <= 3
                 and r.x1 >= l.box.x1 and -1 <= r.y0 - l.box.y1 <= 6 and l.text.endswith(":")]
        if len(above) == 1:
            idx = above[0]
            prior = [i for i, l in enumerate(lines) if i not in used and abs(l.box.x0 - r.x0) <= 3
                     and r.x1 >= l.box.x1 and abs(l.box.y1 - lines[idx].box.y0) < 2]
            used.update(prior + above)
            return " ".join(lines[i].text for i in prior + above)
    if spec["type"] == "signature":
        below = [i for i, l in enumerate(lines) if i not in used and r.x0 <= l.box.x0
                 and l.box.x1 <= r.x1 and 0 <= l.box.y0 - r.y1 <= 7]
        if len(below) == 1:
            used.update(below)
            return lines[below[0]].text
    left = max((s["rect"].x1 for s in specs if s["rect"].x1 <= r.x0 and
                s["rect"].y0 < r.y1 and s["rect"].y1 > r.y0), default=0)
    paired = spec["type"] == "checkbox" and any(
        s is not spec and s["type"] == "checkbox" and abs(s["rect"].y0 - r.y0) <= 2
        and abs(s["rect"].x0 - r.x0) <= 3 * r.width for s in specs
    )
    choices = []
    for i, line in enumerate(lines):
        b = line.box
        if i in used or not re.search(r"\w", line.text):
            continue
        if paired and r.x0 - 1 <= b.x0 and b.x1 <= r.x1 + 1 and abs(b.y1-r.y0) <= 2:
            choices.append((-1, 0, i))
        if not r.y0 - 2 <= (b.y0 + b.y1) / 2 <= r.y1 + 2:
            continue
        if spec["type"] == "checkbox" and -2 <= b.x0 - r.x1 <= 12:
            choices.append((0, abs(b.x0 - r.x1), i))
        limit = 130 if spec["type"] == "checkbox" else 72
        if spec["type"] != "checkbox" and not line.text.endswith(":") and len(line.text) <= 3 and line.text.isalpha():
            continue
        if -4 <= r.x0 - b.x1 <= limit and left <= b.x0 < r.x0 and len(line.text) < 120:
            choices.append((1, abs(r.x0 - b.x1), i))
    if not choices:
        # A negative checkbox can sit between the question and the writing box.
        if spec["type"] != "checkbox" and any(s["type"] == "checkbox" and s["rect"].x1 == left for s in specs):
            if any(s["type"] == "checkbox" and s["rect"].x1 < left and
                   s["rect"].y0 < r.y1 and s["rect"].y1 > r.y0 for s in specs):
                return ""
            prompt = [i for i, l in enumerate(lines) if i not in used and l.box.x1 < left
                      and r.y0 <= (l.box.y0 + l.box.y1) / 2 <= r.y1 and len(l.text) <= 100]
            if prompt:
                used.update(prompt)
                return " ".join(lines[i].text for i in sorted(prompt, key=lambda i: (lines[i].box.x0, lines[i].box.y0)))
        return ""
    position, _, idx = min(choices)
    match = lines[idx]
    group = [idx]
    if position == -1:
        # Compact options printed above neighbouring checkboxes share the question
        # to their left. Keep its wrapped lines together in each accessible name.
        peers = [s["rect"] for s in specs if s["type"] == "checkbox"
                 and abs(s["rect"].y0 - r.y0) <= 2 and abs(s["rect"].x0 - r.x0) <= 3 * r.width]
        edge = min(box.x0 for box in peers)
        prompt = [j for j, l in enumerate(lines) if l.box.x1 < edge and
                  r.y0 - r.height < (l.box.y0 + l.box.y1) / 2 < r.y1 + r.height]
        prompt.sort(key=lambda j: lines[j].box.y0)
        if (prompt and lines[prompt[-1]].text.endswith("?")
                and all(abs(lines[j].box.x0 - lines[prompt[0]].box.x0) <= 3 for j in prompt)):
            group.extend(prompt)
            used.update(group)
            return " ".join(lines[j].text for j in prompt) + " — " + match.text
    if match.box.x0 < r.x0:
        group += [j for _, _, j in choices if j != idx and abs(lines[j].box.x0 - match.box.x0) <= 2]
    used.update(group)
    return " ".join(lines[j].text for j in sorted(group, key=lambda j: lines[j].box.y0))


def _rebuild(specs, lines, blocks, page_num, page_rect=None):
    headings = {b.text.casefold() for b in blocks if isinstance(b, HeadingBlock)}
    used = set()
    columns = _column_names(specs, lines, used)
    entries = []
    for figure in (b for b in blocks if isinstance(b, FigureBlock)):
        # Figure positions are normalized to the source page. Never lose the crop,
        # alternate text or asset key when replacing the surrounding text flow.
        if not figure.bbox or len(figure.bbox) != 4 or page_rect is None:
            return []
        y, x = figure.bbox[:2]
        entries.append((page_rect.height * y / 1000, page_rect.width * x / 1000, figure))
    # Reserve short choice captions before adjacent text boxes can consume them.
    for i, spec in sorted(enumerate(specs), key=lambda pair: pair[1]["type"] != "checkbox"):
        r = spec["rect"]
        field = _to_block(spec, page_num, f"p{page_num}-input{i}", source_field=False)
        # Field names are often reused for different questions on the same page.
        field.field_name = field.id
        field.help_text = None
        caption = columns.get(i) or _adjacent(spec, lines, used, specs)
        if field.field_type == "signature" and caption.casefold() == "date":
            field.field_type = "date"
            caption = _humanize_name(spec["name"]) or caption
        if not caption or not any(c.isalpha() for c in caption):
            name = _humanize_name(spec["name"])
            label = name if name and not name.isdecimal() else spec["label"]
            caption = " ".join(filter(None, (caption, label)))
        if spec["type"] == "checkbox":
            field.value = "yes" if spec["value"] else None
        field.label = caption
        entries.append((r.y0, r.x0, field))
    for i, line in enumerate(lines):
        if i in used:
            continue
        args = dict(id=f"p{page_num}-prompt{i}", page=page_num)
        if line.text.casefold() in headings:
            block = HeadingBlock(**args, level=2, text=line.text)
        else:
            block = ParagraphBlock(**args, runs=[TextRun(text=line.text, bold=line.bold)])
        entries.append((line.box.y0, line.box.x0, block))
    entries.sort(key=lambda entry: entry[0])
    # Within a visual row use x order even when the box tops differ by a point or two.
    ordered = []
    start = 0
    while start < len(entries):
        end = start + 1
        while end < len(entries) and entries[end][0] - entries[start][0] <= 3:
            end += 1
        ordered.extend(b for _, _, b in sorted(entries[start:end], key=lambda entry: entry[1]))
        start = end
    ordered = group_native_pairs(ordered)
    counts = Counter(b.label for b in ordered if isinstance(b, FormFieldBlock))
    occurrences = Counter()
    section = ""
    for b in ordered:
        if isinstance(b, HeadingBlock):
            section = b.text
        elif isinstance(b, FormFieldBlock):
            b.section = section or None
    fields = [b for b in ordered if isinstance(b, FormFieldBlock)]
    within = Counter((b.section, b.label) for b in fields)
    for b in fields:
        if counts[b.label] > 1:
            occurrences[b.label] += 1
            text = b.label.rstrip(":")
            b.label = (f"{b.section} — {text}" if b.section and len(b.section) < 42
                       and within[b.section, b.label] == 1 else f"{text} ({occurrences[b.label]})")
    return ordered


def recover_native_inputs(page, blocks, meta):
    """Rebuild only on verified gaps. Keep richer readings and populated forms intact."""
    if (meta.text_layer_trust != "high" or meta.is_scanned or meta.was_two_up_split or page.rotation
            or page.get_links()):
        return
    words = page.get_text("words")
    specs = [s for w in page.widgets() if (s := _widget_spec(w, words))]
    if not 8 <= len(specs) <= 200 or len(words) > 1500:
        return
    if any(s["readonly"] or s["type"] in ("radio", "select") or
           (s["value"] and s["type"] != "checkbox") for s in specs):
        return
    if any(s["type"] == "checkbox" and sum(t["name"] == s["name"] for t in specs) > 1 for s in specs):
        return
    fields = [b for b in blocks if isinstance(b, FormFieldBlock)]
    if len(fields) == len(specs) and len({b.field_name for b in fields}) == len(fields):
        return
    lines = list(_lines(page))
    if not lines or any("___" in l.text for l in lines):
        return
    specs.sort(key=lambda s: (s["rect"].y0, s["rect"].x0))
    rebuilt = _rebuild(specs, lines, blocks, meta.page, page.rect)
    if not rebuilt or any(isinstance(b, FormFieldBlock) and not b.label.strip() for b in rebuilt):
        return
    blocks[:] = rebuilt
    meta.native_input_count = sum(isinstance(b, FormFieldBlock) for b in rebuilt)
    meta.review_warnings.append(
        "The first reading did not match the original inputs. Fields were rebuilt from their positions. "
        "Compare the labels, choices and order with the original."
    )
