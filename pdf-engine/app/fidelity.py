"""How much of the original's own text made it into the fixed document.

Each page's reading is compared with the words and numbers in the source PDF's text layer
(`compute_word_recall` / `compute_numeric_recall`). This sums those per-page results into the
summary shown in Review Studio: "4,812 of 4,820 words and 312 of 312 numbers match the original".
Scanned pages have no reliable text layer, so they are left out and named as such.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable, Optional

from app.config import settings
from app.normalizer import extract_plain_text_from_blocks, numeric_recall_from_text, word_recall_from_text
from app.schemas import Block, HeadingBlock, ListBlock, MathBlock, PageMeta, ParagraphBlock, QuoteBlock, TableBlock

NUMERIC_RECALL_THRESHOLD = 0.995


@dataclass(frozen=True)
class Fidelity:
    words_matched: int
    words_total: int
    numbers_matched: Optional[int]
    numbers_total: Optional[int]
    pages_compared: int
    pages_total: int


def _restore_page_boundaries(
    texts: dict[int, str], by_page: dict[int, list[Block]], native: dict[int, str]
) -> None:
    """Stitching attributes a paragraph/list to its opening page. Move an exact
    continuation back for counting only. Never credit the same occurrence twice."""
    for page in sorted(texts):
        prior = page - 1
        if prior not in texts or not by_page.get(prior):
            continue
        last = by_page[prior][-1]
        if not isinstance(last, (ParagraphBlock, ListBlock, TableBlock)):
            continue
        tail = extract_plain_text_from_blocks([last])
        if not texts[prior].endswith(tail):
            continue
        spans = list(re.finditer(r"\w+", tail))
        tokens = [m.group().casefold() for m in spans]
        opening = [w.casefold() for w in re.findall(r"\w+", native[page])]
        # Require a phrase, not a coincidental page number or single word.
        if len(opening) < 3:
            continue
        for i in range(max(0, len(tokens) - len(opening)), len(tokens) - 2):
            if tokens[i:i + 3] != opening[:3] or tokens[i:] != opening[:len(tokens) - i]:
                continue
            # Use original string offsets even when casefold expands a character.
            cut = spans[i].start()
            suffix = tail[cut:]
            kept = texts[prior][:-len(suffix)]
            if all(
                score(native[prior], kept)[0] == score(native[prior], texts[prior])[0]
                for score in (word_recall_from_text, numeric_recall_from_text)
            ):
                texts[prior] = kept
                texts[page] = suffix + " " + texts[page]
            break


def recount_fidelity(
    pages_meta: list[PageMeta],
    blocks: list[Block],
    native_text_by_page: dict[int, str],
    title: Optional[str],
    first_page: int,
) -> None:
    """Counts each readable page once more against what the fixed document is built from: its
    blocks plus, on the first page, the title (the reading often lifts a page's title out of the
    blocks, and the document prints it as its heading). The per-page reading counts drive retries;
    these are the ones Review Studio reports. Pages the reading didn't compare stay as they are."""
    by_page: dict[int, list[Block]] = {}
    for b in blocks:
        by_page.setdefault(b.page, []).append(b)
    has_body_h1 = any(isinstance(b, HeadingBlock) and b.level == 1 for b in blocks)
    texts = {
        m.page: extract_plain_text_from_blocks(by_page.get(m.page, []))
        for m in pages_meta if m.word_recall is not None and native_text_by_page.get(m.page)
    }
    if first_page in texts and title and not has_body_h1:
        texts[first_page] = f"{title}\n{texts[first_page]}"
    _restore_page_boundaries(texts, by_page, native_text_by_page)
    for meta in pages_meta:
        if meta.page not in texts:
            continue
        native, text = native_text_by_page[meta.page], texts[meta.page]
        meta.word_recall, meta.native_word_count, meta.extracted_word_count, _ = word_recall_from_text(native, text)
        meta.numeric_recall, meta.native_number_count, _, _ = numeric_recall_from_text(native, text)
        if meta.word_recall < settings.WORD_RECALL_THRESHOLD or meta.numeric_recall < NUMERIC_RECALL_THRESHOLD:
            meta.low_recall_warning = True


def fidelity_summary(pages_meta: Iterable[PageMeta]) -> Optional[Fidelity]:
    pages = [m for m in pages_meta if not m.is_blank]
    compared = [m for m in pages if m.word_recall is not None and m.native_word_count > 0]
    if not compared:
        return None
    words_total = sum(m.native_word_count for m in compared)
    words_matched = sum(round(m.word_recall * m.native_word_count) for m in compared)

    with_numbers = [m for m in compared if m.numeric_recall is not None and m.native_number_count > 0]
    numbers_total = sum(m.native_number_count for m in with_numbers) if with_numbers else None
    numbers_matched = (
        sum(round(m.numeric_recall * m.native_number_count) for m in with_numbers) if with_numbers else None
    )
    return Fidelity(
        words_matched=min(words_matched, words_total),
        words_total=words_total,
        numbers_matched=min(numbers_matched, numbers_total) if numbers_total is not None and numbers_matched is not None else None,
        numbers_total=numbers_total,
        pages_compared=len(compared),
        pages_total=len(pages),
    )


def fidelity_sentence(f: Optional[Fidelity]) -> Optional[str]:
    if f is None:
        return None
    parts = [f"{f.words_matched:,} of {f.words_total:,} words"]
    if f.numbers_total:
        parts.append(f"{f.numbers_matched or 0:,} of {f.numbers_total:,} numbers")
    sentence = f"{' and '.join(parts)} in the original's text match the fixed document"
    if f.pages_compared < f.pages_total:
        skipped = f.pages_total - f.pages_compared
        sentence += (
            f" ({f.pages_compared:,} of {f.pages_total:,} pages compared; "
            f"{skipped:,} {'page has' if skipped == 1 else 'pages have'} no reliable text to compare)"
        )
    return sentence + "."


def flag_math_pages(pages_meta: list[PageMeta], blocks: list[Block], detected: set[int]) -> None:
    """Compare source hints with editable equations left after normalization."""
    if not detected:
        return
    recovered = set()
    for block in blocks:
        if block.page not in detected:
            continue
        if isinstance(block, MathBlock):
            if block.latex.strip():
                recovered.add(block.page)
            continue
        if isinstance(block, (ParagraphBlock, QuoteBlock)):
            groups = [block.runs]
        elif isinstance(block, ListBlock):
            groups = [item.runs for item in block.items]
        elif isinstance(block, TableBlock):
            groups = [cell.runs or [] for row in block.rows for cell in row]
        else:
            continue
        if any((run.math_latex or "").strip() for runs in groups for run in runs):
            recovered.add(block.page)
    for meta in pages_meta:
        if meta.page in detected:
            meta.review_warnings.append(
                "Check the equations against the original, especially powers, subscripts and spoken descriptions."
                if meta.page in recovered else
                "This page may contain math, but no editable formula was recovered here. "
                "Check powers, subscripts, symbols and fractions against the original. "
                "Under Add to page, choose Formula for missing equations and their spoken descriptions."
            )


def flag_flattened_grids(pages_meta: list[PageMeta], blocks: list[Block]) -> None:
    """A cell containing several rows of numbers may hide a second, untagged grid."""
    def looks_like_grid(text: str) -> bool:
        numeric_rows = 0
        for line in text.splitlines():
            tokens = line.split()
            if len(tokens) >= 3 and all(token.isdecimal() for token in tokens):
                numeric_rows += 1
                if numeric_rows >= 2:
                    return True
        return False

    suspect = {
        b.page for b in blocks if isinstance(b, TableBlock)
        and any(looks_like_grid(c.text) for row in b.rows for c in row)
    }
    for meta in pages_meta:
        if meta.page in suspect:
            meta.review_warnings.append(
                "Multiple rows of numbers appear inside a single table cell. Check that each value "
                "can be understood with its heading when read aloud."
            )
