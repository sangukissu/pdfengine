"""Check localized rewrites inside otherwise verbatim, trusted paragraphs."""
import re

from app.schemas import Block, PageMeta, ParagraphBlock


def check_passages(blocks: list[Block], meta: PageMeta, native: str | None) -> None:
    if not native or meta.text_layer_trust != "high" or meta.is_scanned or meta.was_two_up_split:
        return
    source = " ".join(native.split())
    restored = uncertain = False
    for block in blocks:
        if not isinstance(block, ParagraphBlock) or len(block.runs) != 1:
            continue
        run = block.runs[0]
        if run.href or run.math_latex or run.footnote_text or run.code or run.sup or run.sub:
            continue
        words = run.text.split()
        if len(words) < 20 or " ".join(words) in source:
            continue
        # Require unique, verbatim context on both sides in the same order.
        opening, closing = " ".join(words[:8]) + " ", " " + " ".join(words[-8:])
        if source.count(opening) != 1 or source.count(closing) != 1:
            continue
        start, end = source.index(opening), source.index(closing) + len(closing)
        if (end <= start or end - start > len(run.text) + 200
                or (start and source[start - 1] != " ") or (end < len(source) and source[end] != " ")):
            continue
        original = source[start:end].split()
        if len(original) < 17:
            continue
        left, right = 8, 8
        shorter = min(len(original), len(words))
        while left + right < shorter and original[left] == words[left]:
            left += 1
        while left + right < shorter and original[-right - 1] == words[-right - 1]:
            right += 1
        before, after = original[left:-right], words[left:-right]
        if len(after) < 4 or len(before) < 3:
            continue
        # A long addition absent from the source is stronger evidence than line-wrap differences.
        if all(" ".join(after[i:i+4]) in source for i in range(len(after) - 3)):
            continue
        phrase = " ".join(before)
        # Cross-line replacements could import words from a neighbouring column.
        if (max(len(before), len(after)) > 24 or phrase not in native or source.count(phrase) != 1
                or re.search(r"[\d_@:/]", phrase + " ".join(after))
                or len(set(after) - set(before)) < 3):
            uncertain = True
            continue
        run.text = " ".join(original)
        restored = True
    if restored:
        meta.review_warnings.append(
            "An extracted passage differed from the original. The original wording was restored. "
            "Compare this page with the source before publishing."
        )
    if uncertain:
        meta.review_warnings.append(
            "A passage may have been rewritten. Compare the wording on this page with the original."
        )
