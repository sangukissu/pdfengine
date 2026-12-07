"""How much of the original's own text made it into the fixed document.

Each page's reading is compared with the words and numbers in the source PDF's text layer
(`compute_word_recall` / `compute_numeric_recall`). This sums those per-page results into the
line the certificate prints: "4,812 of 4,820 words and 312 of 312 numbers match the original".
Scanned pages have no reliable text layer, so they are left out and named as such.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Optional

from app.normalizer import extract_plain_text_from_blocks, numeric_recall_from_text, word_recall_from_text
from app.schemas import Block, HeadingBlock, PageMeta


@dataclass(frozen=True)
class Fidelity:
    words_matched: int
    words_total: int
    numbers_matched: Optional[int]
    numbers_total: Optional[int]
    pages_compared: int
    pages_total: int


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
    these are the ones the certificate reports. Pages the reading didn't compare stay as they are."""
    by_page: dict[int, list[Block]] = {}
    for b in blocks:
        by_page.setdefault(b.page, []).append(b)
    has_body_h1 = any(isinstance(b, HeadingBlock) and b.level == 1 for b in blocks)
    for meta in pages_meta:
        native = native_text_by_page.get(meta.page)
        if meta.word_recall is None or not native:
            continue
        text = extract_plain_text_from_blocks(by_page.get(meta.page, []))
        if meta.page == first_page and title and not has_body_h1:
            text = f"{title}\n{text}"
        meta.word_recall, meta.native_word_count, meta.extracted_word_count, _ = word_recall_from_text(native, text)
        meta.numeric_recall, meta.native_number_count, _, _ = numeric_recall_from_text(native, text)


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
            f"{skipped:,} scanned {'page has' if skipped == 1 else 'pages have'} no reliable text to compare)"
        )
    return sentence + "."
