"""Map captions to write-in lines in an already validated printed form layout."""
from collections import Counter
import re

from app.schemas import FormFieldBlock, ParagraphBlock, TextRun

_BLANK = re.compile(r"_{3,}")
_PHONE = re.compile(r"(.*?)\(\s*_{3,5}\s*\)\s*_{3,}(.*)$")


def _plain(line):
    return (len(line.text) <= 85 and any(c.isalpha() for c in line.text)
            and not re.search(r"[□☐☑☒]|___", line.text))


def _captions(lines, i, used):
    line = lines[i]
    parts = _BLANK.split(line.text)
    prefix = parts[0].strip()
    if any(c.isalpha() for c in prefix):
        if any(not any(c.isalpha() for c in s) for s in parts[:-1]):
            return None
        return [s.strip() for s in parts[:-1]], [], parts[-1].strip()
    if parts[-1].strip() or any(s.strip() for s in parts[1:-1]) or not re.fullmatch(r"(?:\d+[.)]|\$)?", prefix):
        return None
    r = line.box
    if len(parts) == 2 and i and i-1 not in used and _plain(lines[i-1]):
        left = lines[i-1]
        if abs(left.box.y0 - r.y0) <= 3 and -2 <= r.x0 - left.box.x1 <= 80:
            return [f"{left.text} {prefix}".strip()], [i-1], ""
    # A series of empty lines followed by exactly as many short, aligned captions.
    below = [j for j in range(i+1, len(lines)) if j not in used and _plain(lines[j])
             and -3 <= lines[j].box.y0 - r.y1 <= 10 and r.x0-3 <= lines[j].box.x0 < r.x1]
    if len(below) != len(parts)-1 or abs(lines[below[0]].box.x0 - r.x0) > 5:
        return None
    captions = [lines[j].text for j in below]
    if prefix:
        captions[0] = f"{prefix} {captions[0]}"
    return captions, below, ""


def labeled_blanks(lines, page, *, excluded=frozenset()):
    mapped = {}
    used = set()
    for i, line in enumerate(lines):
        if i in excluded or not _BLANK.search(line.text) or re.search(r"[□☐☑☒]", line.text):
            continue
        phone = _PHONE.fullmatch(line.text)
        if phone:
            label = phone[1].strip()
            consumed = []
            if not label and i and _plain(lines[i-1]) and i-1 not in used:
                left = lines[i-1]
                if abs(left.box.y0 - line.box.y0) <= 3 and -2 <= line.box.x0-left.box.x1 <= 80:
                    label = left.text
                    consumed = [i-1]
            if not re.search(r"phone|tel[eé]fono|mobile|fax", label, re.I) or "___" in label + phone[2]:
                continue
            captions = [label.rstrip(":") + " — area code", label.rstrip(":") + " — number"]
            suffix = phone[2].strip()
        else:
            result = _captions(lines, i, used | excluded)
            if not result:
                continue
            captions, consumed, suffix = result
        if any(len(c) > 140 for c in captions):
            continue
        used.update(consumed)
        bid = f"p{page}-line{i}"
        mapped[i] = [FormFieldBlock(id=f"{bid}-blank{k}", page=page, field_name=f"{bid}-blank{k}",
                                    label=label) for k, label in enumerate(captions)]
        if suffix:
            mapped[i].append(ParagraphBlock(id=bid+"-note", page=page, runs=[TextRun(text=suffix)]))
    fields = [f for items in mapped.values() for f in items if isinstance(f, FormFieldBlock)]
    counts = Counter(f.label for f in fields)
    seen = Counter()
    for f in fields:
        if counts[f.label] > 1:
            seen[f.label] += 1
            f.label = f"{f.label} ({seen[f.label]})"
    return mapped, used
