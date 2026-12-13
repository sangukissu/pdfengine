"""Keep printed checkboxes interactive when a reliable text layer contains the choices."""
import re

from app.choice_groups import group_printed
from app.printed_blanks import labeled_blanks
from app.native_inputs import _lines
from app.schemas import FormFieldBlock, HeadingBlock, ParagraphBlock, TextRun

_MARK = re.compile(r"[□☐☑☒]")


def _options(text):
    parts = re.split(r"([□☐☑☒])", text)
    if len(parts) == 3 and parts[0].strip() and not parts[2].strip():
        parts[0], parts[2] = "", parts[0]
    if parts[0].strip():
        return []
    return list(zip(parts[1::2], parts[2::2]))


def _controls(blocks):
    return sum(max(1, len(b.options)) for b in blocks
               if isinstance(b, FormFieldBlock) and b.field_type in ("checkbox", "radio"))


def recover_printed_choices(page, blocks, meta, native):
    if not native or meta.is_scanned or meta.was_two_up_split or meta.text_layer_trust != "high":
        return
    n = len(_MARK.findall(native))
    if n < 2 or _controls(blocks) >= n or page.first_widget:
        return
    meta.review_warnings.append(
        "This page contains printed choices. Compare each question and its options with the original, "
        "including any choices that must be mutually exclusive."
    )
    # Replace only simple, blank layouts with authoritative text and no rich content.
    if (page.rotation or page.get_links() or n > 150 or "___" not in native
            or any(not isinstance(b, (HeadingBlock, ParagraphBlock, FormFieldBlock)) for b in blocks)
            or any(b.required or b.value or b.options for b in blocks if isinstance(b, FormFieldBlock))
            or any(r.href or r.math_latex or r.lang or r.code or r.footnote_text
                   for b in blocks if isinstance(b, ParagraphBlock) for r in b.runs)):
        return
    lines = sorted(_lines(page), key=lambda l: (l.box.y0, l.box.x0))
    if not lines or len(lines) > 500 or sum(len(_MARK.findall(l.text)) for l in lines) != n:
        return
    # A caption may wrap to the next indented line before another box in its column.
    consumed = set()
    for i, line in enumerate(lines):
        if _MARK.fullmatch(line.text):
            # A standalone square can introduce an indented, wrapped statement.
            end = line.box.y1
            for j in range(i+1, len(lines)):
                other = lines[j]
                if (not 5 <= other.box.x0 - line.box.x0 <= 32 or _MARK.search(other.text)
                        or "___" in other.text or other.box.y0 - end > 6):
                    break
                if len(line.text) == 1 and abs(line.box.y0 - other.box.y0) > 8:
                    break
                line.text += " " + other.text
                consumed.add(j)
                end = other.box.y1
            continue
        if not _MARK.match(line.text) or line.text.strip() in ("□", "☐", "☑", "☒"):
            continue
        end = line.box.y1
        for j in range(i+1, len(lines)):
            other = lines[j]
            if other.box.y0 - end > 14:
                break
            if abs(other.box.x0 - line.box.x0) < 3 and _MARK.match(other.text):
                break
            if (j not in consumed and 8 <= other.box.x0 - line.box.x0 <= 18
                    and -4 <= other.box.y0 - end and not _MARK.search(other.text)
                    and (line.text.endswith(("/", " or", " to")) or line.text.count("(") > line.text.count(")"))):
                line.text += " " + other.text
                end = other.box.y1
                consumed.add(j)
    # Box glyphs can have a much taller font box than the question beside them.
    # Read a common baseline left to right before advancing to the next row.
    def middle(l):
        return (l.box.y0 + l.box.y1) / 2

    ordered = sorted((l for j, l in enumerate(lines) if j not in consumed), key=middle)
    lines = []
    start = 0
    while start < len(ordered):
        end = start + 1
        while end < len(ordered) and middle(ordered[end]) - middle(ordered[start]) <= 5:
            end += 1
        lines.extend(sorted(ordered[start:end], key=lambda l: l.box.x0))
        start = end
    headings = {b.text for b in blocks if isinstance(b, HeadingBlock)}
    blanks, captions = labeled_blanks(lines, meta.page)
    result = []
    controls = {}
    for i, line in enumerate(lines):
        bid = f"p{meta.page}-line{i}"
        text = line.text
        if not _MARK.search(text):
            if text in headings and "___" not in text:
                result.append(HeadingBlock(id=bid, page=meta.page, level=2, text=text))
            else:
                result.append(ParagraphBlock(id=bid, page=meta.page, runs=[TextRun(text=text, bold=line.bold)]))
            continue
        options = _options(text)
        if not options:
            return
        result.append(None)  # one slot per source line, including multi-option lines
        controls[i] = []
        for k, (mark, option) in enumerate(options):
            label = re.sub(r"_{3,}$", "", option.strip()).strip()
            if not label or "___" in label or len(label) > 900:
                return
            fid = f"{bid}-choice{k}"
            field = FormFieldBlock(id=fid, page=meta.page, field_name=fid, field_type="checkbox",
                                   label=label, value="yes" if mark in "☑☒" else None)
            controls[i].append(field)
            if option.rstrip().endswith("___"):
                controls[i].append(FormFieldBlock(id=fid+"-detail", page=meta.page, field_name=fid+"-detail",
                                             label=label, field_type="text"))
    result = group_printed(lines, result, controls, blanks, captions)
    if _controls(result) != n:
        return
    blocks[:] = result
    meta.native_input_count = sum(isinstance(b, FormFieldBlock) for b in result)
