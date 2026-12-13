"""Infer one answer only when both source layout and wording support it."""
from collections import Counter
import re

from app.schemas import FormFieldBlock, HeadingBlock, ParagraphBlock

_ONE = re.compile(r"(?:check|select|choose|pick|mark)\s+(?:only\s+)?one(?:\s+only)?[.:]?", re.I)
_OR = re.compile(r"[-–—]*\s*or\s*[-–—]*", re.I)


def single_answer(fields, prompt, options, *, explicit=False):
    if not 2 <= len(options) == len(fields) <= 20 or not prompt:
        return None
    if any(f.field_type != "checkbox" or f.options or f.required or f.help_text
           or f.value not in (None, "yes") for f in fields):
        return None
    if not explicit and (not prompt.endswith("?") or re.search(r"\ball\b.*\bapply\b", prompt, re.I)
                         or {s.casefold() for s in options} not in ({"yes", "no"}, {"sí", "no"})):
        return None
    if any("," in option for option in options) or len(set(s.casefold() for s in options)) != len(fields):
        return None
    checked = [s for f, s in zip(fields, options) if f.value]
    if len(checked) > 1:
        return None
    return fields[0].model_copy(update=dict(
        field_type="radio", label=prompt, options=options, value=checked[0] if checked else None,
    ))


def group_native_pairs(entries):
    """Only pair adjacent captions assigned the same question by the widget geometry."""
    result = []
    counts = Counter(f.label.rpartition(" — ")[0] for f in entries
                     if isinstance(f, FormFieldBlock) and f.field_type == "checkbox")
    for block in entries:
        if (result and isinstance(block, FormFieldBlock) and isinstance(result[-1], FormFieldBlock)
                and block.field_type == result[-1].field_type == "checkbox"):
            question, _, first = result[-1].label.rpartition(" — ")
            other, _, second = block.label.rpartition(" — ")
            if question and question == other and counts[question] == 2:
                group = single_answer([result[-1], block], question, [first, second])
                if group:
                    result[-1] = group
                    continue
        result.append(block)
    return result


def _explicit_pairs(lines, controls, blanks, skip):
    """A printed OR can sit in a separate column alongside unrelated write-ins."""
    for i, line in enumerate(lines):
        if not _OR.fullmatch(line.text):
            continue
        column = [j for j, l in enumerate(lines)
                  if abs(l.box.x0 - line.box.x0) <= 3 and abs(l.box.y0 - line.box.y0) < 36]
        pos = column.index(i)
        if not pos or pos == len(column)-1:
            continue
        a, b = column[pos-1], column[pos+1]
        if any(j in skip or len(controls.get(j, [])) != 1 for j in (a, b)):
            continue
        if any(j not in skip and j != i and (j not in blanks or lines[j].box.x1 > line.box.x0)
               for j in range(a+1, b)):
            continue
        # Don't pair part of a longer chain.
        if any(_OR.fullmatch(lines[j].text) for j in column if j != i):
            continue
        pair = [controls[j][0] for j in (a, b)]
        group = single_answer(pair, "Choose one", [f.label for f in pair], explicit=True)
        if group:
            controls[a] = [group]
            skip.update((i, b))
            last = b
            for j in range(b + 1, len(lines)):
                other = lines[j]
                if other.box.y0 - lines[last].box.y1 > 16:
                    break
                if other.box.x0 < line.box.x0 - 3:
                    continue
                if j not in controls or not 6 <= other.box.x0 - line.box.x0 <= 60:
                    break
                for child in controls[j]:
                    child.section = pair[1].label
                last = j
            # Finish the left column before presenting the choice and its indented options.
            left = [j for j in range(a+1, last) if j in blanks and lines[j].box.x1 <= line.box.x0]
            if left and all(j in left or j in skip for j in range(a+1, left[-1]+1)):
                blanks[left[-1]].append(group)
                skip.add(a)


def group_printed(lines, blocks, controls, blanks, captions):
    """Use contiguous source runs, before suffixing duplicate captions or generating write-ins."""
    skip = set(captions)
    _explicit_pairs(lines, controls, blanks, skip)
    for i in sorted(controls):
        if i in skip or not i or i-1 in controls or i-1 in skip:
            continue
        prompt = lines[i-1].text
        explicit = bool(_ONE.fullmatch(prompt))
        if not (explicit or prompt.endswith(("?", ":"))) or lines[i].box.y0 - lines[i-1].box.y1 > 18:
            continue
        end = i
        while (end in controls and end not in skip
               and lines[end].box.y0 - lines[end-1].box.y1 <= 18):
            end += 1
        fields = [f for j in range(i, end) for f in controls[j]]
        group = single_answer(fields, prompt, [f.label for f in fields], explicit=explicit)
        if group:
            controls[i] = [group]
            skip.update(range(i+1, end))
            if isinstance(blocks[i-1], ParagraphBlock):
                skip.add(i-1)
        else:
            for field in fields:
                field.section = prompt
                if prompt.endswith("?") and len(fields) > 1 and field.field_type == "checkbox":
                    field.label = f"{prompt} — {field.label}"
    result = []
    for i, block in enumerate(blocks):
        if i not in skip:
            result.extend(controls.get(i, blanks.get(i, [block])))
    counts = Counter(b.label for b in result if isinstance(b, FormFieldBlock) and b.field_type != "text")
    seen = Counter()
    section = None
    for field in result:
        if isinstance(field, HeadingBlock):
            section = field.text
        if isinstance(field, FormFieldBlock) and not field.section:
            field.section = section
        if isinstance(field, FormFieldBlock) and counts[field.label] > 1:
            if field.field_type != "text":
                seen[field.label] += 1
            field.label = f"{field.label} ({seen[field.label]})"
    return result
