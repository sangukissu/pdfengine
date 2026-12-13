"""Use the form's printed captions to recover controls missed in the page reading."""

from __future__ import annotations

import re
from collections import Counter

from app.schemas import Block, DocumentAST, FormFieldBlock, HeadingBlock, ParagraphBlock, TableBlock, TextRun
from app.source_layer import _caption_left_of, _caption_under_widget, _to_block


def _key(text: str) -> str:
    return " ".join(text.split()).rstrip(":").casefold()


def qualify_symbol_fields(blocks, native):
    """Recover a short caption split from a symbol-only blank by a line break."""
    if not native:
        return
    printed = " ".join(native.split())
    for previous, field in zip(blocks, blocks[1:]):
        if (not isinstance(field, FormFieldBlock) or field.label.strip() not in {"#", "$", "%"}
                or not isinstance(previous, HeadingBlock) or previous.page != field.page):
            continue
        title = " ".join(previous.text.split())
        caption = f"{title} {field.label.strip()}"
        if (len(title) <= 60 and any(c.isalpha() for c in title)
                and re.search(r"(?<!\S)" + re.escape(caption) + r"\s*_{3,}", printed)):
            field.label = caption


def printed_prompts(native: str | None, candidates: list[str]) -> set[str]:
    """Require a whole printed caption for every occurrence, including repeated prompts."""
    if not native or not candidates:
        return set()
    lines = Counter(
        " ".join(re.sub(r"^_{3,}|_{3,}$", "", line.strip()).split())
        for line in native.splitlines()
    )
    return {
        text for text, count in Counter(candidates).items()
        if 0 < len(text) <= 100 and any(c.isalpha() for c in text)
        and lines[text] == count
    }


def _matches_caption(part: str, spec: dict) -> bool:
    """Match a printed short label or initials to the input's native accessible name."""
    tokens = re.findall(r"[^\W_]+", _key(spec["label"]))
    return bool(tokens) and (
        _key(part) == " ".join(tokens)
        or (len(part) >= 3 and _key(part) == tokens[-1])
        or (len(tokens) >= 2 and part.isupper() and part.casefold() == "".join(t[0] for t in tokens))
    )


def _recover_shared_caption(blocks: list[Block], specs: list[dict], words: list[tuple]) -> None:
    """Split a combined prompt only when stacked widgets confirm every printed part."""
    fields = [b for b in blocks if isinstance(b, FormFieldBlock)]
    missing = len(specs) - len(fields)
    if missing < 1 or any(not s.get("name") or s.get("rect") is None for s in specs):
        return
    ordered = sorted(specs, key=lambda s: (s["rect"].y0, s["rect"].x0))
    for index, block in enumerate(blocks):
        if not isinstance(block, FormFieldBlock) or block.field_type not in ("text", "textarea"):
            continue
        if block.value or block.hide_label or block.help_text or block.options:
            continue
        prefix, _, caption = block.label.rstrip(":").rpartition("(")
        labels = re.split(r"\s*[,;/]\s*", caption.rstrip(")"))
        if len(labels) != missing + 1 or len(set(labels)) != len(labels):
            continue
        groups = []
        for start in range(len(ordered) - missing):
            group = ordered[start:start + len(labels)]
            if any(s["type"] != "text" or s.get("readonly") or not _matches_caption(label, s)
                   for label, s in zip(labels, group)):
                continue
            rects = [s["rect"] for s in group]
            if any(abs(a.x0 - b.x0) > 2 or abs(a.x1 - b.x1) > 2 or not 0 <= b.y0 - a.y1 <= 6
                   for a, b in zip(rects, rects[1:])):
                continue
            a = rects[0]
            above = [w for w in words if a.x0 <= (w[0] + w[2]) / 2 <= a.x1 and 0 <= a.y0 - w[1] <= 18]
            if _key(" ".join(w[4] for w in above)) == _key(block.label):
                groups.append(group)
        if len(groups) != 1:
            continue
        matches = groups[0]
        if len({s["name"] for s in matches}) != len(matches):
            continue
        if any(f is not block and (f.field_name == s["name"] or _key(f.label) == _key(s["label"]))
               for f in fields for s in matches):
            continue
        replacements: list[Block] = []
        if prefix.strip():
            replacements.append(ParagraphBlock(
                id=f"{block.id}-caption", page=block.page, runs=[TextRun(text=prefix.strip())]
            ))
        for n, (label, spec) in enumerate(zip(labels, matches)):
            field = _to_block(spec, block.page, f"{block.id}-input{n}", source_field=False)
            field.label = label
            field.section = block.section
            replacements.append(field)
        blocks[index:index + 1] = replacements
        return


def recover_printed_fields(
    blocks: list[Block], specs: list[dict], words: list[tuple], native: str
) -> None:
    """Replace only whole, unique captions. Never turn a substring of prose into a field."""
    if not specs or not words or not native:
        return
    _recover_shared_caption(blocks, specs, words)
    lines = Counter(_key(line) for line in native.splitlines())
    seen = {_key(b.label) for b in blocks if isinstance(b, FormFieldBlock)}
    candidates: dict[str, list[dict]] = {}
    placeholders: dict[str, list[dict]] = {}
    for spec in specs:
        rect = spec.get("rect")
        if rect is None or spec["type"] in ("radio", "checkbox"):
            continue
        # The printed placeholder inside a drop-down can look like multiple
        # fill-in blanks. Only replace a complete, unique line inside its box.
        if spec["type"] == "select" and spec["options"] and not spec.get("value"):
            inside = " ".join(
                w[4] for w in words if (0.5 * (w[0] + w[2]), 0.5 * (w[1] + w[3])) in rect
            )
            if "___" in inside and lines[_key(inside)] == 1:
                placeholders.setdefault(_key(inside), []).append(spec)
                # The caption and the placeholder belong to the same widget.
                # Leave the caption as prose so it cannot create a second input.
                continue
        caption = _caption_left_of(words, rect) or _caption_under_widget(words, rect, rect.x0 - 8, rect.x1 + 8)
        if caption and _key(caption) not in seen:
            candidates.setdefault(_key(caption), []).append(spec)

    has_select = any(isinstance(b, FormFieldBlock) and b.field_type == "select" for b in blocks)
    recovered: list[Block] = []
    for block in blocks:
        if not isinstance(block, ParagraphBlock) or not block.runs or any(
            r.href or r.math_latex or r.code or r.footnote_text for r in block.runs
        ):
            recovered.append(block)
            continue
        runs = [r for r in block.runs if r.text.strip()]
        # Separate runs for whole printed lines sometimes arrive without a space.
        if len(runs) > 1 and all(lines[_key(r.text)] for r in runs):
            for left, right in zip(runs, runs[1:]):
                if not left.text[-1].isspace() and not right.text[0].isspace():
                    left.text += " "
        if runs and not has_select and (len(runs) == 1 or all(lines[_key(r.text)] for r in runs)):
            choices = placeholders.pop(_key(runs[0].text), [])
            if len(choices) == 1:
                field = _to_block(choices[0], block.page, f"{block.id}-choice", source_field=False)
                printed = " ".join(re.sub(r"_{3,}", " ", runs[0].text).split())
                field.hide_label = not printed
                field.label = printed or field.label
                recovered.append(field)
                if len(runs) > 1:
                    recovered.append(block.model_copy(update={"runs": block.runs[block.runs.index(runs[0]) + 1:]}))
                continue
        labels = [r.text.strip() for r in runs]
        joined = "".join(r.text for r in block.runs).strip()
        if _key(joined) in candidates:
            labels = [joined]
        keys = [_key(label) for label in labels]
        if (
            not keys or len(set(keys)) != len(keys)
            or any(lines[k] != 1 or len(candidates.get(k, [])) != 1 or k in seen for k in keys)
        ):
            recovered.append(block)
            continue
        for i, (key, label) in enumerate(zip(keys, labels), 1):
            field = _to_block(candidates[key][0], block.page, f"{block.id}-input{i}", source_field=False)
            field.label = label
            recovered.append(field)
            seen.add(key)
    blocks[:] = recovered


def flag_field_gaps(
    ast: DocumentAST, widgets: dict[int, list[dict]], incomplete_reads: dict[int, int] | None = None,
) -> None:
    """Compare logical fields after reflow. Radio groups and multiline answers count once."""
    counts: Counter[int] = Counter()
    selects: Counter[int] = Counter()
    interactive = set()
    static_grids = set()
    for b in ast.blocks:
        if isinstance(b, FormFieldBlock) and not b.source_field:
            interactive.add(b.page)
            counts[b.page] += 1
            selects[b.page] += int(b.field_type == "select")
        elif isinstance(b, ParagraphBlock):
            counts[b.page] += len(re.findall(r"_{3,}", "".join(r.text for r in b.runs)))
        elif isinstance(b, TableBlock):
            counts[b.page] += sum(len(re.findall(r"_{3,}", c.text)) for row in b.rows for c in row)
            # Empty cells in multiple body rows alongside actual inputs might be answer slots.
            # Warn only. Inferring questions or values here could change the meaning of a form.
            if sum(any(not c.text.strip() and not c.runs for c in row) for row in b.rows[b.header_rows:]) >= 2:
                static_grids.add(b.page)
    for meta in ast.pages_meta:
        expected = widgets.get(meta.page, [])
        floor = meta.native_input_count or max(len(expected), (incomplete_reads or {}).get(meta.page, 0))
        if counts[meta.page] < floor:
            meta.review_warnings.append(
                "Some fillable fields may be missing or combined. Compare the inputs with the original before publishing."
            )
        elif meta.page in interactive and meta.page in static_grids:
            meta.review_warnings.append(
                "This form includes a table with empty cells. Check whether anyone needs to type into those cells "
                "before publishing. Empty table cells are not fillable."
            )
        if selects[meta.page] < sum(s["type"] == "select" for s in expected):
            meta.review_warnings.append(
                "A drop-down list may have become a text input. Check the available choices against the original."
            )
