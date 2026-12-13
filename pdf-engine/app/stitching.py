"""Join continuations without treating column count alone as a matching schema."""
from __future__ import annotations

import re

from app.schemas import Block, ParagraphBlock, TableBlock, TextRun

_SENTENCE_END_RE = re.compile(r'[.!?:;"\u201d)\]]\s*$')
_CONTINUED_CAPTION_RE = re.compile(r"\s*\(?\bcont(?:inued|\.)\b\)?\s*", re.IGNORECASE)


def _normalize_caption_for_stitch(caption: str | None) -> str:
    if not caption:
        return ""
    cleaned = _CONTINUED_CAPTION_RE.sub(" ", caption).strip().lower()
    return re.sub(r"\s+", " ", cleaned)


def _headers_compatible(first: TableBlock, following: TableBlock) -> bool:
    """A new column label changes the meaning of every cell underneath it."""
    if not following.header_rows:
        return True
    if first.header_rows != following.header_rows:
        return False

    def signature(table: TableBlock) -> list:
        rows = []
        for row in table.rows[:table.header_rows]:
            cells = []
            for cell in row:
                text = cell.text or "".join(run.text for run in cell.runs or [])
                cells.append((cell.colspan, cell.rowspan, " ".join(text.casefold().split())))
            rows.append(cells)
        return rows

    return signature(first) == signature(following)


def stitch_cross_page_blocks(blocks: list[Block]) -> list[Block]:
    """
    Cross-page semantic stitching:
    1) True cross-page paragraph stitching (merges sentences split across page P -> P+1,
       handling hyphenated word breaks cleanly).
    2) Fixed 3+ page table stitching: tracks `last_page` of each merged table so tables
       spanning 3, 4, or 10+ pages merge continuously; deduplicates multi-row repeated headers;
       aborts merge when captions differ meaningfully.
    """
    stitched: list[Block] = []
    table_last_page: dict[int, int] = {}

    for blk in blocks:
        if stitched:
            prev = stitched[-1]

            # 1. Cross-page paragraph stitching
            if (
                isinstance(blk, ParagraphBlock)
                and isinstance(prev, ParagraphBlock)
                and blk.page == prev.page + 1
                and prev.runs
                and blk.runs
            ):
                prev_text = "".join(r.text for r in prev.runs).rstrip()
                cur_text = "".join(r.text for r in blk.runs).lstrip()
                if (
                    prev_text
                    and cur_text
                    and not _SENTENCE_END_RE.search(prev_text)
                    and cur_text[0].islower()
                ):
                    if prev_text.endswith("-") and len(prev_text) >= 2 and prev_text[-2].isalpha():
                        # Rejoin hyphenated word split across page break
                        last_run = prev.runs[-1]
                        last_run.text = last_run.text.rstrip()[:-1]
                        prev.runs.extend(blk.runs)
                    else:
                        prev.runs.append(TextRun(text=" "))
                        prev.runs.extend(blk.runs)
                    continue

            # 2. 3+ page table stitching
            if isinstance(blk, TableBlock) and isinstance(prev, TableBlock):
                prev_last_page = table_last_page.get(id(prev), prev.page)
                if (
                    blk.page == prev_last_page + 1
                    and blk.rows
                    and prev.rows
                    and sum(c.colspan for c in blk.rows[0]) == sum(c.colspan for c in prev.rows[0])
                ):
                    prev_cap = _normalize_caption_for_stitch(prev.caption)
                    cur_cap = _normalize_caption_for_stitch(blk.caption)
                    captions_compatible = (not cur_cap) or (not prev_cap) or (cur_cap == prev_cap)
                    if captions_compatible and _headers_compatible(prev, blk):
                        rows_to_add = blk.rows[blk.header_rows:]
                        prev.rows.extend(rows_to_add)
                        table_last_page[id(prev)] = blk.page
                        continue

        stitched.append(blk)
        if isinstance(blk, TableBlock):
            table_last_page[id(blk)] = blk.page

    return stitched
