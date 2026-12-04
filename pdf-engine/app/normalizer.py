from __future__ import annotations

import re
from collections import Counter
from copy import deepcopy

from app.schemas import (
    Block,
    CodeBlock,
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    MathBlock,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)

BCP47_RE = re.compile(r"^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$")
ALLOWED_URL_SCHEMES = ("http://", "https://", "mailto:", "tel:")
ANCHOR_HREF_RE = re.compile(r"^#[A-Za-z0-9_.:-]+$")

# Unicode word tokenizer covering Latin, Arabic, Hebrew, Cyrillic, Greek, Devanagari, Thai + CJK characters
UNICODE_WORD_RE = re.compile(
    r"[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]|[^\W_]{2,}",
    re.UNICODE,
)
NUMERIC_TOKEN_RE = re.compile(r"(?:[$€£¥]\s*)?\d[\d,]*(?:\.\d+)?%?")
_FALLBACK_ALT_RE = re.compile(r"^(?:embedded figure|figure from page|image|graphic)\b", re.IGNORECASE)

_PUA_MAP: dict[str, str] = {
    "\uf020": " ",
    "\uf0b7": "•",
    "\uf0a7": "•",
    "\uf076": "•",
    "\uf0d8": "•",
    "\uf0a8": "•",
    "\uf06e": "•",
    "\uf075": "•",
    "\uf0fc": "✓",
    "\uf0fe": "✓",
    "\uf0fb": "✗",
    "\uf0fd": "✗",
    "\uf0ae": "→",
    "\uf0e0": "→",
    "\uf0de": "→",
    "\uf02d": "-",
    "\uf0b0": "°",
    "\uf0b1": "±",
    "\uf0b4": "×",
    "\uf0b8": "÷",
    "\uf0a3": "≤",
    "\uf0b3": "≥",
    "\uf0b9": "≠",
    "\uf0bb": "≈",
}


def sanitize_pua_and_control(text: str) -> str:
    """
    Normalizes MS Word Symbol/Wingdings PUA characters into standard Unicode
    and strips remaining unmappable PUA + stray C0 control characters so neither
    Typst PDF/UA-1 nor WCAG HTML emits tofu boxes or font errors.
    """
    if not text:
        return ""
    out: list[str] = []
    for ch in text:
        if ch in _PUA_MAP:
            out.append(_PUA_MAP[ch])
            continue
        cp = ord(ch)
        if cp < 32 and ch not in ("\n", "\r", "\t"):
            continue
        if (
            ch == "\ufffd"
            or (0x7F <= cp <= 0x9F)
            or (0xE000 <= cp <= 0xF8FF)
            or (0xF0000 <= cp <= 0xFFFFD)
            or (0x100000 <= cp <= 0x10FFFD)
        ):
            continue
        out.append(ch)
    return "".join(out)


def sanitize_lang(raw: str | None) -> str:
    if not raw:
        return "en"
    cleaned = raw.strip().replace("_", "-")
    if BCP47_RE.match(cleaned):
        return cleaned
    return "en"


def sanitize_href(href: str | None, *, blocked_urls: set[str] | None = None) -> str | None:
    if not href:
        return None
    cleaned = href.strip()
    if not cleaned:
        return None
    if blocked_urls and cleaned in blocked_urls:
        return None
    if ANCHOR_HREF_RE.match(cleaned):
        return cleaned
    lower = cleaned.lower()
    if lower.startswith(ALLOWED_URL_SCHEMES):
        if any(ch.isspace() for ch in cleaned):
            cleaned = cleaned.replace(" ", "%20")
        if blocked_urls and cleaned in blocked_urls:
            return None
        return cleaned
    return None


def _clean_runs(
    runs: list[TextRun],
    *,
    strip_all_links: bool = False,
    blocked_urls: set[str] | None = None,
) -> list[TextRun]:
    cleaned: list[TextRun] = []
    for run in runs:
        clean_text = sanitize_pua_and_control(run.text or "")
        clean_fn = sanitize_pua_and_control((run.footnote_text or "").strip()) or None
        has_inline_math = bool(run.math_latex and run.math_latex.strip())
        has_footnote = bool(clean_fn)
        if not clean_text and not has_inline_math and not has_footnote:
            continue
        href = (
            None
            if (strip_all_links or not clean_text.strip())
            else sanitize_href(run.href, blocked_urls=blocked_urls)
        )
        cleaned.append(
            TextRun(
                text=clean_text,
                bold=bool(run.bold),
                italic=bool(run.italic),
                code=bool(run.code),
                href=href,
                sup=bool(run.sup),
                sub=bool(run.sub),
                math_latex=(run.math_latex or "").strip() or None,
                math_spoken=sanitize_pua_and_control((run.math_spoken or "").strip()) or None,
                footnote_text=clean_fn,
                lang=sanitize_lang(run.lang) if run.lang else None,
            )
        )
    return cleaned


def _cell_display_text(cell: TableCell) -> str:
    if cell.text and cell.text.strip():
        return sanitize_pua_and_control(cell.text).strip()
    if cell.runs:
        return sanitize_pua_and_control("".join(r.text for r in cell.runs)).strip()
    return ""


def _compute_true_max_cols(non_empty_rows: list[list[TableCell]], header_rows: int) -> int:
    """
    Computes the true rectangular width of a table WITH active rowspans accounted for,
    so we widen `max_cols` instead of ever dropping cells via `break`.
    """
    total_rows = len(non_empty_rows)
    occupied: set[tuple[int, int]] = set()
    max_col_seen = 1

    for r_idx, row in enumerate(non_empty_rows):
        col = 0
        for cell in row:
            while (r_idx, col) in occupied:
                col += 1
            cspan = max(1, min(20, cell.colspan))
            max_rspan = (header_rows - r_idx) if r_idx < header_rows else (total_rows - r_idx)
            rspan = max(1, min(cell.rowspan, max(1, max_rspan)))
            for rr in range(r_idx, r_idx + rspan):
                for cc in range(col, col + cspan):
                    occupied.add((rr, cc))
            col += cspan
            if col > max_col_seen:
                max_col_seen = col
        # Also account for trailing occupied cells from earlier rowspans
        while (r_idx, col) in occupied:
            col += 1
            if col > max_col_seen:
                max_col_seen = col

    return max(1, max_col_seen)


def _regularize_table(
    block: TableBlock,
    flatten_spans: bool = False,
    *,
    strip_all_links: bool = False,
    blocked_urls: set[str] | None = None,
) -> TableBlock | None:
    """
    Guarantees every PDF/UA table has:
    - Non-empty rows
    - Strict rectangular grid (effective colspan sum per row == max_cols)
    - Zero dropped cells (widens `max_cols` to accommodate active rowspans)
    - **Rowspan-preserving `flatten_spans=True`**: tracks occupied `(row, col)` slots from
      vertical rowspans so subsequent rows NEVER shift financial columns left!
    - Explicit `header_rows >= 1` when rows exist
    """
    non_empty_rows = [row for row in block.rows if row]
    if not non_empty_rows:
        return None

    total_rows = len(non_empty_rows)
    header_rows = max(1, min(block.header_rows, total_rows - 1 if total_rows > 1 else 1))
    max_cols = _compute_true_max_cols(non_empty_rows, header_rows)

    if flatten_spans:
        # Rowspan-preserving flattener: materialize an exact (total_rows x max_cols) 2D grid
        # so cells under a rowspan stay in their exact original columns (zero left-shift!).
        grid: list[list[TableCell | None]] = [
            [None for _ in range(max_cols)] for _ in range(total_rows)
        ]
        for r_idx, row in enumerate(non_empty_rows):
            col_cursor = 0
            for cell in row:
                while col_cursor < max_cols and grid[r_idx][col_cursor] is not None:
                    col_cursor += 1
                if col_cursor >= max_cols:
                    # Dynamically widen grid if needed (never drop a cell!)
                    for gr in grid:
                        gr.append(None)
                    max_cols += 1

                cspan = max(1, min(20, cell.colspan))
                max_rspan = (header_rows - r_idx) if r_idx < header_rows else (total_rows - r_idx)
                rspan = max(1, min(cell.rowspan, max(1, max_rspan)))

                # Ensure grid is wide enough for cspan
                needed = col_cursor + cspan
                if needed > max_cols:
                    extra = needed - max_cols
                    for gr in grid:
                        gr.extend([None] * extra)
                    max_cols = needed

                clean_runs = (
                    _clean_runs(cell.runs, strip_all_links=strip_all_links, blocked_urls=blocked_urls)
                    if cell.runs
                    else None
                )
                primary = TableCell(
                    text=_cell_display_text(cell),
                    runs=clean_runs,
                    colspan=1,
                    rowspan=1,
                    is_header=cell.is_header,
                    header_scope=cell.header_scope,
                )
                grid[r_idx][col_cursor] = primary

                # Fill horizontal & vertical span footprint with placeholder cells so later rows align!
                for rr in range(r_idx, min(total_rows, r_idx + rspan)):
                    for cc in range(col_cursor, col_cursor + cspan):
                        if rr == r_idx and cc == col_cursor:
                            continue
                        if grid[rr][cc] is None:
                            grid[rr][cc] = TableCell(
                                text="",
                                colspan=1,
                                rowspan=1,
                                is_header=(rr < header_rows) or cell.is_header,
                                header_scope=cell.header_scope if rr < header_rows else "none",
                            )
                col_cursor += cspan

        flat_rows: list[list[TableCell]] = [
            [c if c is not None else TableCell(text="", colspan=1, rowspan=1) for c in gr]
            for gr in grid
        ]
        return TableBlock(
            id=block.id,
            page=block.page,
            caption=block.caption.strip() if block.caption else None,
            summary=block.summary.strip() if block.summary else None,
            header_rows=min(header_rows, len(flat_rows)),
            has_row_headers=block.has_row_headers,
            force_landscape=block.force_landscape,
            rows=flat_rows,
        )

    # Normal pass: preserve valid colspan/rowspan while widening max_cols so no cell is ever dropped
    occupied: dict[tuple[int, int], bool] = {}
    normalized_rows: list[list[TableCell]] = []

    for r_idx, row in enumerate(non_empty_rows):
        out_row: list[TableCell] = []
        col_cursor = 0

        def advance_occupied() -> None:
            nonlocal col_cursor
            while occupied.get((r_idx, col_cursor), False):
                col_cursor += 1

        advance_occupied()
        for cell in row:
            cspan = max(1, min(20, cell.colspan))
            if r_idx < header_rows:
                max_rspan = header_rows - r_idx
            else:
                max_rspan = total_rows - r_idx
            rspan = max(1, min(cell.rowspan, max(1, max_rspan)))

            if col_cursor + cspan > max_cols:
                max_cols = col_cursor + cspan

            conflict = False
            for rr in range(r_idx, r_idx + rspan):
                for cc in range(col_cursor, col_cursor + cspan):
                    if occupied.get((rr, cc), False):
                        conflict = True
                        break
                if conflict:
                    break
            if conflict:
                cspan = 1
                rspan = 1

            for rr in range(r_idx, r_idx + rspan):
                for cc in range(col_cursor, col_cursor + cspan):
                    occupied[(rr, cc)] = True

            clean_runs = (
                _clean_runs(cell.runs, strip_all_links=strip_all_links, blocked_urls=blocked_urls)
                if cell.runs
                else None
            )
            out_row.append(
                TableCell(
                    text=_cell_display_text(cell),
                    runs=clean_runs,
                    colspan=cspan,
                    rowspan=rspan,
                    is_header=cell.is_header,
                    header_scope=cell.header_scope,
                )
            )
            col_cursor += cspan
            advance_occupied()

        while col_cursor < max_cols:
            if not occupied.get((r_idx, col_cursor), False):
                occupied[(r_idx, col_cursor)] = True
                out_row.append(TableCell(text="", colspan=1, rowspan=1))
            col_cursor += 1

        if out_row:
            normalized_rows.append(out_row)

    # Final safety pad if an earlier row had fewer columns than a later row widened max_cols to
    for r_idx, out_row in enumerate(normalized_rows):
        row_width = sum(c.colspan for c in out_row)
        occupied_in_row = sum(
            1 for c in range(max_cols) if occupied.get((r_idx, c), False)
        )
        # Note: occupied_in_row tracks both explicit cells and inherited rowspans
        if occupied_in_row < max_cols:
            for c in range(max_cols):
                if not occupied.get((r_idx, c), False):
                    occupied[(r_idx, c)] = True
                    out_row.append(TableCell(text="", colspan=1, rowspan=1))

    if not normalized_rows:
        return None

    return TableBlock(
        id=block.id,
        page=block.page,
        caption=block.caption.strip() if block.caption else None,
        summary=block.summary.strip() if block.summary else None,
        header_rows=min(header_rows, len(normalized_rows)),
        has_row_headers=block.has_row_headers,
        force_landscape=block.force_landscape,
        rows=normalized_rows,
    )


def normalize_ast(
    ast: DocumentAST,
    repair_mode: bool = False,
    *,
    flatten_table_spans: bool = False,
    strip_urls: set[str] | None = None,
    strip_all_links: bool = False,
) -> DocumentAST:
    """
    Deterministic AST v2 normalizer guaranteeing structural validity for BOTH
    Typst `--pdf-standard ua-1` (ISO 14289-1) and WCAG 2.1 AA HTML:
    - Non-empty document title (rendered as the sole H1)
    - Valid BCP-47 language code
    - Monotonic heading levels starting at H2 (+1 shift when multiple body H1s exist)
    - Clamped nested ListItem indent (`<= prev + 1`, `0..4`)
    - Regular rectangular tables (widening `max_cols`, rowspan-preserving flattener)
    - Non-empty alt_text on every non-decorative figure (`needs_human_alt_review=True` on fallback)
    - Non-empty spoken_alt on every math equation
    - Safe sanitized URLs (`http/https/mailto/tel/#anchor`), surgical URL stripping without wiping all links
    """
    src = deepcopy(ast)
    effective_flatten = flatten_table_spans or repair_mode
    effective_strip_all_links = strip_all_links or repair_mode

    title = (src.title or "").strip()
    if not title:
        if src.source_filename:
            title = (
                re.sub(r"\.pdf$", "", src.source_filename, flags=re.I)
                .replace("_", " ")
                .replace("-", " ")
                .strip()
            )
        if not title:
            title = "Accessible Document"

    lang = sanitize_lang(src.lang)

    # Check if body contains non-duplicate H1 headings -> shift body headings +1 to preserve hierarchy
    body_h1_count = 0
    seen_first_h = False
    for blk in src.blocks:
        if isinstance(blk, HeadingBlock):
            t = re.sub(r"\s+", " ", (blk.text or "")).strip()
            if not t:
                continue
            if not seen_first_h and t.lower() == title.lower():
                seen_first_h = True
                continue
            seen_first_h = True
            if blk.level == 1:
                body_h1_count += 1
    heading_shift = 1 if body_h1_count >= 1 else 0

    normalized_blocks: list[Block] = []
    prev_heading_level = 1
    first_heading_seen = False

    for blk in src.blocks:
        if isinstance(blk, HeadingBlock):
            text = re.sub(r"\s+", " ", sanitize_pua_and_control(blk.text or "")).strip()
            if not text:
                continue
            # Hoist any inline footnote marker syntax if accidentally embedded in heading text
            if not first_heading_seen and text.lower() == title.lower():
                first_heading_seen = True
                continue
            first_heading_seen = True
            desired = max(2, min(6, blk.level + heading_shift))
            clamped = min(desired, prev_heading_level + 1)
            prev_heading_level = clamped
            normalized_blocks.append(
                HeadingBlock(id=blk.id, page=blk.page, level=clamped, text=text)
            )

        elif isinstance(blk, ParagraphBlock):
            runs = _clean_runs(
                blk.runs,
                strip_all_links=effective_strip_all_links,
                blocked_urls=strip_urls,
            )
            if not runs or not any(
                (r.text or "").strip() or r.math_latex or r.footnote_text for r in runs
            ):
                continue
            normalized_blocks.append(ParagraphBlock(id=blk.id, page=blk.page, runs=runs))

        elif isinstance(blk, ListBlock):
            clean_items: list[ListItem] = []
            prev_indent = -1
            for item in blk.items:
                runs = _clean_runs(
                    item.runs,
                    strip_all_links=effective_strip_all_links,
                    blocked_urls=strip_urls,
                )
                if not runs or not any(
                    (r.text or "").strip() or r.math_latex or r.footnote_text for r in runs
                ):
                    continue
                if prev_indent < 0:
                    clamped_indent = 0
                else:
                    clamped_indent = max(0, min(4, min(item.indent, prev_indent + 1)))
                prev_indent = clamped_indent
                clean_items.append(
                    ListItem(
                        indent=clamped_indent,
                        ordered=item.ordered,
                        runs=runs,
                    )
                )
            if not clean_items:
                continue
            normalized_blocks.append(
                ListBlock(id=blk.id, page=blk.page, ordered=blk.ordered, items=clean_items)
            )

        elif isinstance(blk, TableBlock):
            reg = _regularize_table(
                blk,
                flatten_spans=effective_flatten,
                strip_all_links=effective_strip_all_links,
                blocked_urls=strip_urls,
            )
            if reg is not None:
                normalized_blocks.append(reg)

        elif isinstance(blk, FigureBlock):
            if blk.is_decorative:
                continue
            alt = re.sub(r"\s+", " ", (blk.alt_text or "")).strip()
            needs_review = bool(blk.needs_human_alt_review)
            if not alt:
                alt = (blk.caption or "").strip() or f"Figure from page {blk.page}"
                needs_review = True
            elif _FALLBACK_ALT_RE.match(alt) and len(alt) < 40:
                needs_review = True
            normalized_blocks.append(
                FigureBlock(
                    id=blk.id,
                    page=blk.page,
                    r2_key=blk.r2_key,
                    image_r2_key=blk.image_r2_key,
                    local_path=blk.local_path,
                    image_data_uri=blk.image_data_uri,
                    bbox=blk.bbox,
                    alt_text=alt,
                    caption=(blk.caption or "").strip() or None,
                    is_decorative=False,
                    needs_human_alt_review=needs_review,
                )
            )

        elif isinstance(blk, MathBlock):
            latex = (blk.latex or "").strip()
            spoken = re.sub(r"\s+", " ", (blk.spoken_alt or "")).strip()
            if not latex and not spoken:
                continue
            if not spoken:
                spoken = f"Mathematical expression: {latex}"
            normalized_blocks.append(
                MathBlock(
                    id=blk.id,
                    page=blk.page,
                    latex=latex or spoken,
                    spoken_alt=spoken,
                    display=blk.display,
                )
            )

        elif isinstance(blk, QuoteBlock):
            runs = _clean_runs(
                blk.runs,
                strip_all_links=effective_strip_all_links,
                blocked_urls=strip_urls,
            )
            if not runs or not any(
                (r.text or "").strip() or r.math_latex or r.footnote_text for r in runs
            ):
                continue
            normalized_blocks.append(QuoteBlock(id=blk.id, page=blk.page, runs=runs))

        elif isinstance(blk, CodeBlock):
            code_txt = (blk.code or "").strip("\r\n")
            if not code_txt.strip():
                continue
            normalized_blocks.append(
                CodeBlock(id=blk.id, page=blk.page, language=blk.language, code=code_txt)
            )

        elif isinstance(blk, FormFieldBlock):
            label = re.sub(r"\s+", " ", (blk.label or "")).strip()
            fname = re.sub(r"[^A-Za-z0-9_.-]+", "_", (blk.field_name or blk.id)).strip("_") or blk.id
            if not label:
                label = fname.replace("_", " ").title()
            normalized_blocks.append(
                FormFieldBlock(
                    id=blk.id,
                    page=blk.page,
                    field_name=fname,
                    label=label,
                    field_type=blk.field_type,
                    required=bool(blk.required),
                    options=[o.strip() for o in blk.options if o and o.strip()],
                    section=(blk.section or "").strip() or None,
                    help_text=(blk.help_text or "").strip() or None,
                    value=(blk.value or "").strip() or None,
                )
            )

    if not normalized_blocks:
        normalized_blocks.append(
            ParagraphBlock(
                id="p-empty-fallback",
                page=1,
                runs=[TextRun(text="This document contained no extractable body text.")],
            )
        )

    return DocumentAST(
        title=title,
        lang=lang,
        author=(src.author or "").strip() or None,
        source_filename=src.source_filename,
        orientation=src.orientation,
        document_mode=src.document_mode,
        has_toc=src.has_toc,
        bookmarks=src.bookmarks,
        page_image_paths=src.page_image_paths,
        page_range_start=src.page_range_start,
        page_range_end=src.page_range_end,
        flagged_pages=src.flagged_pages,
        pages_meta=src.pages_meta,
        blocks=normalized_blocks,
    )


def extract_plain_text_from_blocks(blocks: list[Block]) -> str:
    parts: list[str] = []
    for blk in blocks:
        if isinstance(blk, HeadingBlock):
            parts.append(blk.text)
        elif isinstance(blk, (ParagraphBlock, QuoteBlock)):
            for r in blk.runs:
                if r.text:
                    parts.append(r.text)
                if r.math_latex:
                    parts.append(r.math_latex)
                if r.footnote_text:
                    parts.append(r.footnote_text)
        elif isinstance(blk, ListBlock):
            for item in blk.items:
                for r in item.runs:
                    if r.text:
                        parts.append(r.text)
                    if r.math_latex:
                        parts.append(r.math_latex)
                    if r.footnote_text:
                        parts.append(r.footnote_text)
        elif isinstance(blk, TableBlock):
            if blk.caption:
                parts.append(blk.caption)
            for row in blk.rows:
                parts.append(" ".join(_cell_display_text(c) for c in row))
        elif isinstance(blk, FigureBlock):
            if blk.caption:
                parts.append(blk.caption)
        elif isinstance(blk, MathBlock):
            parts.append(blk.latex)
            parts.append(blk.spoken_alt)
        elif isinstance(blk, CodeBlock):
            parts.append(blk.code)
        elif isinstance(blk, FormFieldBlock):
            parts.append(blk.label)
            if blk.options:
                parts.append(" ".join(blk.options))
            if blk.value:
                parts.append(blk.value)
    return " ".join(parts)


def compute_word_recall(native_text: str, blocks: list[Block]) -> tuple[float, int, int, list[str]]:
    """
    Unicode multiset `Counter` word recall across all scripts (Latin, Arabic, Hebrew,
    CJK ideographs/kana/hangul, Cyrillic, Greek, Devanagari, Thai).
    Returns `(recall_ratio, native_word_count, extracted_word_count, sample_missing_words)`.
    """
    native_words = [w.lower() for w in UNICODE_WORD_RE.findall(native_text or "")]
    if len(native_words) < 8:
        return (1.0, len(native_words), len(native_words), [])

    extracted_text = extract_plain_text_from_blocks(blocks)
    extracted_words = [w.lower() for w in UNICODE_WORD_RE.findall(extracted_text)]

    native_counts = Counter(native_words)
    extracted_counts = Counter(extracted_words)

    matched = sum((native_counts & extracted_counts).values())
    missing_counts = native_counts - extracted_counts
    missing = [w for w, _ in missing_counts.most_common(25)]

    recall = matched / max(len(native_words), 1)
    return (round(recall, 4), len(native_words), len(extracted_words), missing)


def _normalize_numeric_token(tok: str) -> str:
    return re.sub(r"[\s,$€£¥]", "", tok)


def compute_numeric_recall(native_text: str, blocks: list[Block]) -> tuple[float, int, int, list[str]]:
    """
    >=98% numeric/currency fidelity gate for financial tables & budgets.
    Uses multiset `Counter` over normalized numeric tokens.
    Returns `(numeric_recall, native_num_count, extracted_num_count, sample_missing_numbers)`.
    """
    raw_native = NUMERIC_TOKEN_RE.findall(native_text or "")
    native_nums = [_normalize_numeric_token(n) for n in raw_native if _normalize_numeric_token(n)]
    if len(native_nums) < 4:
        return (1.0, len(native_nums), len(native_nums), [])

    extracted_text = extract_plain_text_from_blocks(blocks)
    raw_ext = NUMERIC_TOKEN_RE.findall(extracted_text)
    ext_nums = [_normalize_numeric_token(n) for n in raw_ext if _normalize_numeric_token(n)]

    native_counts = Counter(native_nums)
    ext_counts = Counter(ext_nums)
    matched = sum((native_counts & ext_counts).values())
    missing = [n for n, _ in (native_counts - ext_counts).most_common(20)]

    recall = matched / max(len(native_nums), 1)
    return (round(recall, 4), len(native_nums), len(ext_nums), missing)
