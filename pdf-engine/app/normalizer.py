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
from app.style_transfer import sanitize_color
from app.text_quality import _classify_char_script

BCP47_RE = re.compile(r"^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$")
ALLOWED_URL_SCHEMES = ("http://", "https://", "mailto:", "tel:")
ANCHOR_HREF_RE = re.compile(r"^#[A-Za-z0-9_.:-]+$")

# Unicode word tokenizer covering Latin, Arabic, Hebrew, Cyrillic, Greek, Devanagari, Thai + CJK characters
UNICODE_WORD_RE = re.compile(
    r"[\u4e00-\u9fff\u3400-\u4dbf\u3040-\u30ff\uac00-\ud7af]|[^\W_]{2,}",
    re.UNICODE,
)
NUMERIC_TOKEN_RE = re.compile(r"(?:[$€£¥]\s*)?\d[\d,]*(?:\.\d+)?%?")
_FALLBACK_ALT_RE = re.compile(
    r"^(?:embedded figure|figure from page|image|graphic|photo|photograph|picture|diagram|chart|logo|icon|figure|scan|illustration)\b",
    re.IGNORECASE,
)
_REDUNDANT_ALT_PREFIX_RE = re.compile(
    r"^(?:(?:an?\s+)?(?:image|picture|photo|photograph|graphic|illustration)\s+of\s+)",
    re.IGNORECASE,
)
_FILENAME_ALT_RE = re.compile(r"^[\w.\-/\\]+\.(?:png|jpe?g|gif|webp|svg|bmp|tiff?)$", re.IGNORECASE)
_GENERIC_SINGLE_ALT = frozenset(
    {"image", "photo", "photograph", "picture", "diagram", "chart", "logo", "graphic", "figure", "scan", "icon", "table", "box"}
)
_SCRIPT_TO_BCP47: dict[str, str] = {
    "Arabic": "ar",
    "Hebrew": "he",
    "CJK": "zh",
    "Devanagari": "hi",
    "Thai": "th",
    "Cyrillic": "ru",
    "Greek": "el",
}
_LANG_PRIMARY_SCRIPT: dict[str, str] = {
    "ar": "Arabic", "fa": "Arabic", "ur": "Arabic",
    "he": "Hebrew", "iw": "Hebrew", "yi": "Hebrew",
    "zh": "CJK", "ja": "CJK", "ko": "CJK",
    "hi": "Devanagari", "mr": "Devanagari", "ne": "Devanagari",
    "th": "Thai",
    "ru": "Cyrillic", "uk": "Cyrillic", "bg": "Cyrillic", "sr": "Cyrillic",
    "el": "Greek",
}
_DECORATIVE_ASCII_RUN_RE = re.compile(r"(?:\*{4,}|={5,}|~{5,}|-{6,}|#{5,})")
_ASCII_BOX_ASTERISK_RE = re.compile(r"(?:^\s*\*+\s+|\s+\*+\s+(?=\*)|\s+\*+\s*$|\s+\*\s+\*\s+)")
_ONLY_DECORATIVE_BORDER_RE = re.compile(r"^[\s*=_~#-]{4,}$")
_GENERIC_COL_HEADER_WORDS = frozenset(
    {
        "value", "values", "description", "details", "name", "item", "field",
        "institution", "organization", "affiliation", "page", "pages", "title",
        "category", "amount", "total", "notes", "date", "status", "type", "topic",
    }
)


def strip_decorative_ascii_borders(text: str) -> str:
    """
    Removes long decorative ASCII divider/box runs (e.g. `********`, `========`, `* *`)
    so screen readers never chant dozens of punctuation symbols aloud.
    """
    if not text:
        return ""
    if _ONLY_DECORATIVE_BORDER_RE.match(text):
        return ""
    if not _DECORATIVE_ASCII_RUN_RE.search(text):
        return text
    cleaned = _DECORATIVE_ASCII_RUN_RE.sub(" ", text)
    cleaned = _ASCII_BOX_ASTERISK_RE.sub(" ", cleaned)
    cleaned = re.sub(r"\s+\*\s+", " ", cleaned)
    cleaned = re.sub(r"^\s*\*\s+|\s+\*\s*$", "", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return "" if _ONLY_DECORATIVE_BORDER_RE.match(cleaned) else cleaned


def _looks_like_key_value_metadata_table(rows: list[list[TableCell]]) -> bool:
    """
    Detects 2-column key-value metadata sheets (e.g. ERIC Resume: TITLE | ..., INSTITUTION | ...,
    PUB DATE | ..., ABSTRACT | ...) where Row 1 is already a data pair rather than column headers.
    """
    if len(rows) < 3:
        return False
    if any(len(r) != 2 or r[0].colspan != 1 or r[1].colspan != 1 for r in rows[:4]):
        return False
    col0_vals = [_cell_display_text(r[0]).strip() for r in rows[:6] if _cell_display_text(r[0]).strip()]
    if len(col0_vals) < 3:
        return False
    # Also handle 2-col inline Contents tables (e.g. Introduction | 1, Why Keep History? | 2)
    # where col 1 consists of strictly increasing small page numbers starting on Row 0.
    col1_vals = [_cell_display_text(r[1]).strip() for r in rows[:6] if _cell_display_text(r[1]).strip()]
    if len(col1_vals) >= 3 and all(v.isdigit() and 1 <= int(v) <= 999 for v in col1_vals):
        nums = [int(v) for v in col1_vals]
        if all(a < b for a, b in zip(nums, nums[1:])):
            return True
    # Col 0 keys are short labels (mostly ALL-CAPS or ending with ":")
    key_like = sum(
        1
        for k in col0_vals
        if len(k) <= 28 and (k.isupper() or k.endswith(":"))
    )
    if key_like < max(3, int(len(col0_vals) * 0.75)):
        return False
    # Row 0 col 1 must look like an actual data value, not a generic column title like "Description"
    r0_val = _cell_display_text(rows[0][1]).strip()
    if not r0_val:
        return False
    if r0_val.lower() in _GENERIC_COL_HEADER_WORDS:
        return False
    # An all-caps first row (STATE | POPULATION 2020) is a heading row over a data table, not a pair.
    if r0_val.isupper():
        return False
    return len(r0_val) >= 16 or r0_val.endswith(".") or any(ch.isdigit() for ch in r0_val)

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


def _infer_foreign_run_lang(text: str, doc_lang: str) -> str | None:
    """
    Deterministic WCAG 3.1.2 (Language of Parts) fallback: tags a pure foreign-script phrase
    (e.g. Arabic/Hebrew/CJK/Devanagari/Thai/Cyrillic) inside a document whose primary language
    uses a different script. Requires >= 4 letters (>= 6 for Greek to avoid STEM variables).
    """
    if not text or len(text.strip()) < 4:
        return None
    doc_prefix = (doc_lang or "en").split("-")[0].lower()
    doc_script = _LANG_PRIMARY_SCRIPT.get(doc_prefix, "Latin")
    counts: Counter[str] = Counter()
    for ch in text:
        sc = _classify_char_script(ch)
        if sc:
            counts[sc] += 1
    if len(counts) != 1:
        return None
    script, cnt = next(iter(counts.items()))
    if script == doc_script or script not in _SCRIPT_TO_BCP47:
        return None
    min_needed = 6 if script == "Greek" else 4
    if cnt < min_needed:
        return None
    return _SCRIPT_TO_BCP47[script]


def _clean_runs(
    runs: list[TextRun],
    *,
    strip_all_links: bool = False,
    blocked_urls: set[str] | None = None,
    doc_lang: str = "en",
) -> list[TextRun]:
    cleaned: list[TextRun] = []
    for run in runs:
        clean_text = sanitize_pua_and_control(run.text or "")
        if not run.code:
            clean_text = _tidy_line_breaks(strip_decorative_ascii_borders(clean_text))
        # A footnote is one line of text: a newline in it would read as markup in the PDF.
        clean_fn = re.sub(r"\s+", " ", sanitize_pua_and_control(run.footnote_text or "")).strip() or None
        has_inline_math = bool(run.math_latex and run.math_latex.strip())
        has_footnote = bool(clean_fn)
        if not clean_text and not has_inline_math and not has_footnote:
            continue
        href = (
            None
            if (strip_all_links or not clean_text.strip())
            else sanitize_href(run.href, blocked_urls=blocked_urls)
        )
        run_lang = sanitize_lang(run.lang) if run.lang else (
            None if run.code else _infer_foreign_run_lang(clean_text, doc_lang)
        )
        # Drop redundant run_lang when identical to document's base language
        if run_lang and run_lang.lower() == (doc_lang or "en").lower():
            run_lang = None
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
                lang=run_lang,
                color=None if href else sanitize_color(run.color),
            )
        )
    return _keep_meaningful_breaks(cleaned)


# ------------------------------------------------------------------------------
# Line breaks inside a block
# ------------------------------------------------------------------------------
#
# A newline inside a paragraph, list item, quote or table cell is a line break the reader
# sees (an address, a signature or contact block, a verse). Both compilers keep it, so the
# text must only carry the breaks the source meant: never the page's own line wrapping.

_BREAK_SPACING_RE = re.compile(r"[ \t]*\n\s*")


def _tidy_line_breaks(text: str) -> str:
    """One newline between two lines, no spaces around it: CR LF, blank lines and indents fold in."""
    if "\n" not in text and "\r" not in text:
        return text
    return _BREAK_SPACING_RE.sub("\n", text.replace("\r\n", "\n").replace("\r", "\n"))


def _is_wrapped_line(line: str, next_line: str) -> bool:
    """
    The line ran out of room mid-phrase (it ends on a word or a hyphen, not on punctuation)
    and the next one goes on in lower case. Verse lines mostly end on punctuation, so a poem
    whose lines start in lower case still keeps its lines.
    """
    end, start = line.rstrip(), next_line.lstrip()
    return bool(end and start) and (end[-1].isalnum() or end[-1] == "-") and start[0].islower()


def _copies_page_wrapping(text: str) -> bool:
    """
    Most breaks fall mid-sentence with the next line in lower case: the extraction kept the
    page's line wrapping. Lines the source starts on purpose begin with a capital, a digit or
    a symbol (an address, a name and title, a phone number), so they are never mistaken for it.
    Scripts without letter case never match, and keep their breaks.
    """
    lines = text.split("\n")
    breaks = len(lines) - 1
    if breaks < 1:
        return False
    wrapped = sum(1 for a, b in zip(lines, lines[1:]) if _is_wrapped_line(a, b))
    return wrapped * 2 > breaks


def _join_wrapped_lines(text: str) -> str:
    """Breaks become spaces; a word hyphenated across a break ("re-\\ninventing") closes up."""
    out: list[str] = []
    for i, ch in enumerate(text):
        if ch != "\n":
            out.append(ch)
            continue
        prev = text[i - 1] if i else ""
        nxt = text[i + 1] if i + 1 < len(text) else ""
        out.append("" if prev == "-" and nxt.islower() else " ")
    return "".join(out)


def _keep_meaningful_breaks_text(text: str) -> str:
    """The plain-text version of `_keep_meaningful_breaks`, for table cells without runs."""
    text = _tidy_line_breaks(text).strip("\n")
    return _join_wrapped_lines(text) if _copies_page_wrapping(text) else text


def _keep_meaningful_breaks(runs: list[TextRun]) -> list[TextRun]:
    """Drops breaks at the block's edges, and every break when the block copied the page's wrapping."""
    texts = [r.text or "" for r in runs]
    if not any("\n" in t for t in texts):
        return runs
    joined = "".join(texts)
    if _copies_page_wrapping(joined.strip("\n")):
        texts = [t if r.code else _join_wrapped_lines(t) for r, t in zip(runs, texts)]
    # Nothing to break before the first line or after the last one.
    for i in range(len(texts)):
        texts[i] = texts[i].lstrip("\n")
        if texts[i] or runs[i].math_latex:
            break
    for i in reversed(range(len(texts))):
        texts[i] = texts[i].rstrip("\n")
        if texts[i] or runs[i].math_latex:
            break
    out = [r.model_copy(update={"text": t}) for r, t in zip(runs, texts)]
    return [r for r in out if r.text or r.math_latex or r.footnote_text]


# ------------------------------------------------------------------------------
# Document-level structure repair (runs on every normalize, idempotent)
# ------------------------------------------------------------------------------

# Leading list label typed into an item's text: "7. ", "3) ", "(2) ", "[6] ", "b. ", "C) "
_LIST_MARKER_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("1.", re.compile(r"^\s*(\d{1,3})\.\s+(?=\S)")),
    ("1)", re.compile(r"^\s*(\d{1,3})\)\s+(?=\S)")),
    ("(1)", re.compile(r"^\s*\((\d{1,3})\)\s+(?=\S)")),
    ("[1]", re.compile(r"^\s*\[(\d{1,3})\]\s+(?=\S)")),
    ("a.", re.compile(r"^\s*([a-z])\.\s+(?=\S)")),
    ("a)", re.compile(r"^\s*([a-z])\)\s+(?=\S)")),
    ("(a)", re.compile(r"^\s*\(([a-z])\)\s+(?=\S)")),
    ("A.", re.compile(r"^\s*([A-Z])\.\s+(?=\S)")),
    ("A)", re.compile(r"^\s*([A-Z])\)\s+(?=\S)")),
)
_DIGIT_STYLES = frozenset({"1.", "1)", "(1)", "[1]"})
_SENTENCE_END_RE = re.compile(r"[.!?:;…][\"'”’)\]]*\s*$")
_NUMBERED_HEADING_RE = re.compile(r"^(\d{1,2}(?:\.\d{1,2}){0,4})\.?\s+\S")


def _runs_text(runs: list[TextRun]) -> str:
    return "".join(r.text or "" for r in runs)


def _parse_list_marker(text: str) -> tuple[str, int, int] | None:
    """(style, value, length of the label incl. trailing space) or None."""
    for style, rx in _LIST_MARKER_PATTERNS:
        m = rx.match(text)
        if m:
            raw = m.group(1)
            value = int(raw) if raw.isdigit() else (ord(raw.lower()) - ord("a") + 1)
            return style, value, m.end()
    return None


def _strip_leading_chars(runs: list[TextRun], count: int) -> list[TextRun]:
    """Removes the first `count` characters of text across runs (the typed label)."""
    out: list[TextRun] = []
    remaining = count
    for run in runs:
        if remaining > 0 and run.text and not run.math_latex:
            take = min(remaining, len(run.text))
            remaining -= take
            rest = run.text[take:]
            if remaining == 0:
                rest = rest.lstrip()
            if rest or run.footnote_text:
                out.append(run.model_copy(update={"text": rest}))
            continue
        out.append(run)
    return out


def _item_marker(item: ListItem) -> tuple[str, int, int] | None:
    # Only when the label sits in plain leading text (not inside math/code/link)
    first = next((r for r in item.runs if (r.text or "").strip() or r.math_latex), None)
    if first is None or first.math_latex or first.code or first.href:
        return None
    return _parse_list_marker(_runs_text(item.runs))


def _sequence_ok(values: list[int]) -> bool:
    """Consecutive (+1), allowing restarts at the first value (nested lists restart)."""
    if not values:
        return False
    first = values[0]
    for a, b in zip(values, values[1:]):
        if b != a + 1 and b != first:
            return False
    return True


def _strip_typed_list_labels(blk: ListBlock) -> None:
    """
    Gemini sometimes keeps the source's "1." / "[6]" labels inside item text. Typst would
    then print a second label (and tag a nested list). Moves consistent labels into
    `ListItem.number` and `ListBlock.numbering`, per indent level.
    """
    if any(it.number is not None for it in blk.items):
        return  # already done (normalize is idempotent)

    level_styles: dict[int, str] = {}
    for level in sorted({it.indent for it in blk.items}):
        level_items = [it for it in blk.items if it.indent == level]
        markers = [_item_marker(it) for it in level_items]
        if not markers or any(m is None for m in markers):
            continue
        styles = {m[0] for m in markers if m}
        if len(styles) != 1:
            continue
        style = next(iter(styles))
        values = [m[1] for m in markers if m]
        if len(level_items) == 1 and style not in _DIGIT_STYLES:
            continue  # a lone "A. Smith wrote..." is not a label
        if not _sequence_ok(values):
            continue
        # Nested letters/brackets need a known parent pattern; keep nested to digits
        if level > 0 and style != "1." and 0 not in level_styles:
            continue
        for it, m in zip(level_items, markers):
            assert m is not None
            it.runs = _strip_leading_chars(it.runs, m[2])
            it.number = m[1]
            it.ordered = True
        level_styles[level] = style

    if 0 in level_styles:
        blk.ordered = True
        pattern = ""
        for level in range(0, 5):
            if level not in level_styles:
                break
            pattern += level_styles[level]
        blk.numbering = None if pattern == "1." else pattern


def _list_style(blk: ListBlock) -> str:
    return blk.numbering or ("1." if blk.ordered else "•")


def _next_top_number(blk: ListBlock) -> int:
    n = 0
    for it in blk.items:
        if it.indent == 0:
            n = it.number if it.number is not None else n + 1
    return n + 1


def _first_top_number(blk: ListBlock) -> int | None:
    for it in blk.items:
        if it.indent == 0:
            return it.number
    return None


def _lists_continue(prev: ListBlock, cur: ListBlock) -> bool:
    if prev.ordered != cur.ordered or _list_style(prev) != _list_style(cur):
        return False
    if prev.ordered:
        first = _first_top_number(cur)
        if first is not None and first != _next_top_number(prev):
            return False
    return True


def _append_runs(item: ListItem, runs: list[TextRun]) -> None:
    prev_text = _runs_text(item.runs).rstrip()
    if prev_text.endswith("-") and len(prev_text) >= 2 and prev_text[-2].isalpha():
        # word hyphenated across the page break
        last = item.runs[-1]
        last.text = (last.text or "").rstrip()[:-1]
        item.runs.extend(runs)
        return
    item.runs.append(TextRun(text=" "))
    item.runs.extend(runs)


_CONTINUES_RE = re.compile(
    r"(?:[,\-–—(/]|\b(?:and|or|the|of|to|a|an|in|on|with|for|by|as|at|from|that|which|is|are))\s*$",
    re.IGNORECASE,
)


def _typed_next_item(prev: ListBlock, blk: ParagraphBlock) -> ListItem | None:
    """A paragraph that is really the list's next item, label typed in ("[6] ...", "7. ...")."""
    if not prev.ordered:
        return None
    raw = _runs_text(blk.runs)
    marker = _parse_list_marker(raw.strip())
    if not marker or marker[0] != _list_style(prev) or marker[1] != _next_top_number(prev):
        return None
    lead = len(raw) - len(raw.lstrip()) + marker[2]
    return ListItem(indent=0, ordered=True, number=marker[1], runs=_strip_leading_chars(blk.runs, lead))


def _merge_lists_across_pages(blocks: list[Block]) -> list[Block]:
    """
    Gemini reads one page at a time, so a list that runs over a page break comes back
    as list + loose paragraph + new list numbered from 1. Rejoins them when the break
    is the only thing between them.
    """
    out: list[Block] = []
    last_page: dict[int, int] = {}
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        prev = out[-1] if out else None
        if isinstance(prev, ListBlock) and prev.items and isinstance(blk, ParagraphBlock) and blk.runs:
            # 1. The paragraph is the next item with its label typed in ("[6] ..."), on any page
            typed = _typed_next_item(prev, blk)
            if typed is not None:
                prev.items.append(typed)
                last_page[id(prev)] = max(blk.page, last_page.get(id(prev), prev.page))
                i += 1
                continue
        if isinstance(prev, ListBlock) and prev.items and blk.page > last_page.get(id(prev), prev.page):
            # 2. The list simply continues on the next page
            if isinstance(blk, ListBlock) and blk.items and _lists_continue(prev, blk):
                prev.items.extend(blk.items)
                last_page[id(prev)] = blk.page
                i += 1
                continue
            if isinstance(blk, ParagraphBlock) and blk.runs:
                text = _runs_text(blk.runs).strip()
                # 3. The paragraph is the rest of the last item, cut by the page break. Either the
                # list resumes right after it, or the last item stops mid-sentence ("... with a",
                # "... the following,") or the paragraph opens in lower case. A paragraph that ends
                # in ":" introduces what follows, so it is never glued onto the item above.
                nxt = blocks[i + 1] if i + 1 < len(blocks) else None
                resumes = (
                    isinstance(nxt, ListBlock)
                    and nxt.page == blk.page
                    and bool(nxt.items)
                    and _lists_continue(prev, nxt)
                )
                last_text = _runs_text(prev.items[-1].runs).rstrip()
                dangling = bool(text) and (text[0].islower() or bool(_CONTINUES_RE.search(last_text)))
                is_intro = text.endswith(":")
                if _parse_list_marker(text) is None and not is_intro and (resumes or dangling):
                    _append_runs(prev.items[-1], blk.runs)
                    last_page[id(prev)] = blk.page
                    i += 1
                    if resumes:
                        assert isinstance(nxt, ListBlock)
                        prev.items.extend(nxt.items)
                        i += 1
                    continue
        out.append(blk)
        i += 1
    return out


def _relevel_numbered_headings(blocks: list[Block]) -> None:
    """
    Each page picks its own heading levels, so "8.1" can come back as H3 and "8.2" as
    H2. When the document numbers its sections, the numbers decide the levels.
    """
    numbered: list[tuple[HeadingBlock, int]] = []
    for blk in blocks:
        if isinstance(blk, HeadingBlock):
            m = _NUMBERED_HEADING_RE.match((blk.text or "").strip())
            if m:
                numbered.append((blk, m.group(1).count(".") + 1))
    top = [h.level for h, depth in numbered if depth == 1]
    if len(numbered) < 3 or not top or len({d for _, d in numbered}) < 2:
        return
    base = Counter(top).most_common(1)[0][0]
    for h, depth in numbered:
        h.level = max(1, min(6, base + depth - 1))


# A label the source typed into an item: "(A)", "(ii)", "c.", "3)", "[6]", "§ 4". Broader than
# `_LIST_MARKER_PATTERNS` (which only moves labels it can renumber): an item that keeps its own
# label is printed without an automatic bullet, so legal numbering reads exactly as written.
_OWN_LABEL_RE = re.compile(
    r"^\s*(?:\((?:\d{1,3}|[a-zA-Z]{1,2}|[ivxlcdmIVXLCDM]{1,7})\)"
    r"|\[\d{1,3}\]"
    r"|(?:\d{1,3}|[a-zA-Z]|[ivxlcdmIVXLCDM]{1,7})[.)]"
    r"|§+\s*\d[\w.]*)\s+(?=\S)"
)
# Bullet glyphs the reading sometimes copies into item text, on top of the list's own bullet.
_BULLET_GLYPH_RE = re.compile(r"^\s*[•▪◦‣●○■□►▶➢➤✓✔⁃∙·]\s*")


def item_has_own_label(item: ListItem) -> bool:
    first = next((r for r in item.runs if (r.text or "").strip() or r.math_latex), None)
    if first is None or first.math_latex or first.code:
        return False
    return bool(_OWN_LABEL_RE.match(_runs_text(item.runs)))


def labelled_list_depths(blk: ListBlock) -> set[int]:
    """Depths where every item carries its own typed label and no number of ours: no bullet there."""
    depths: dict[int, bool] = {}
    for it in blk.items:
        own = it.number is None and item_has_own_label(it)
        depths[it.indent] = depths.get(it.indent, True) and own
    return {d for d, all_own in depths.items() if all_own}


def _strip_bullet_glyphs(blk: ListBlock) -> None:
    for it in blk.items:
        text = _runs_text(it.runs)
        m = _BULLET_GLYPH_RE.match(text)
        if m and text[m.end():].strip():
            it.runs = _strip_leading_chars(it.runs, m.end())


def _label_key(text: str) -> str:
    text = _BULLET_GLYPH_RE.sub("", text or "")
    return re.sub(r"\s+", " ", text).strip().rstrip(":.;, ").strip().lower()


def _drop_repeated_field_labels(blocks: list[Block]) -> list[Block]:
    """
    The reading often returns a form's label twice: once as text, then as the field's own label
    ("My fees are $" + field "My fees are $"). The field prints its label, so the copy goes.
    """
    out: list[Block] = []
    for blk in blocks:
        if isinstance(blk, FormFieldBlock) and not blk.source_field and out:
            prev = out[-1]
            prev_text: str | None = None
            if isinstance(prev, ParagraphBlock):
                prev_text = _runs_text(prev.runs)
            elif isinstance(prev, ListBlock) and len(prev.items) == 1:
                prev_text = _runs_text(prev.items[0].runs)
            key = _label_key(blk.label)
            if prev_text is not None and _label_key(prev_text) and _label_key(prev_text) == key:
                out.pop()
            elif isinstance(prev, ParagraphBlock) and prev_text and len(key.split()) >= 4:
                # "...I have also tendered to the witness the fees ... in the amount of $" + a field
                # labelled with that sentence's tail: the paragraph keeps its start, the field the tail.
                tail = _tail_matching(prev_text, blk.label)
                if tail is not None:
                    prev.runs = _cut_text_spans(prev.runs, [tail])
        out.append(blk)
    return out


def _tail_matching(text: str, label: str) -> tuple[int, int] | None:
    """The span at the end of `text` that repeats `label` word for word, if what is left is text."""
    words = [re.escape(w) for w in re.findall(r"\S+", label.strip().rstrip(":"))]
    if not words:
        return None
    m = re.search(r"\s*" + r"\s+".join(words) + r"[\s:]*$", text)
    if m is None or not re.search(r"\w", text[: m.start()]):
        return None
    return m.start(), len(text)


_WEEKDAY = r"(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day"
_MONTH = (
    r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|"
    r"Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?"
)
_DATE = rf"(?:{_MONTH}\s+\d{{1,2}},?\s+\d{{4}}|\d{{1,2}}[-/.]\d{{1,2}}[-/.]\d{{2,4}})"
_PAGE_OF = r"Page\s+\d{1,4}\s+of\s+\d{1,4}"
# "Monday, March 21, 2011", "Date: 3-27-26 ~ Page 1 of 5", "Page 2 of 7": stamps a printer or
# database added to every page, not part of the document.
_PRINT_STAMP_RE = re.compile(
    rf"^\s*(?:(?:Date|Printed)\s*:\s*)?(?P<weekday>{_WEEKDAY},?\s+)?(?P<date>{_DATE})?"
    rf"\s*[~|•·,–—-]?\s*(?P<page>{_PAGE_OF})?\s*$",
    re.IGNORECASE,
)
_BARE_PAGE_NUM_RE = re.compile(
    r"^\s*(?:(?:page|pg\.?|p\.?)\s*\d{1,5}(?:\s*(?:of|/)\s*\d{1,5})?|[-–—]\s*\d{1,5}\s*[-–—])\s*$",
    re.IGNORECASE,
)
_PURE_INT_RE = re.compile(r"^\s*(\d{1,5})\s*$")


def _is_print_stamp(text: str, *, page_edge: bool) -> bool:
    m = _PRINT_STAMP_RE.match(text or "")
    if not m or not (m.group("date") or m.group("page")):
        return False
    if m.group("page"):
        return True  # a page count is always the printer's
    # A dated line alone is the document's own date (a memo, a letter), unless it carries the
    # weekday a print stamp has and sits at a page edge.
    return bool(m.group("weekday")) and page_edge


def _plain_text_for_stamp(blk: Block) -> str | None:
    if isinstance(blk, ParagraphBlock):
        if any(r.math_latex or r.footnote_text for r in blk.runs):
            return None
        return _runs_text(blk.runs)
    if isinstance(blk, HeadingBlock):
        return blk.text or ""
    return None


def _is_edge_page_number(text: str, page: int, prev_text: str | None) -> bool:
    """A standalone page number ("2", "- 2 -", "Page 2") leaked at the top or bottom of a page."""
    s = (text or "").strip()
    if not s:
        return False
    if _BARE_PAGE_NUM_RE.match(s):
        return True
    m = _PURE_INT_RE.match(s)
    if m and int(m.group(1)) == page:
        # Never drop a numeric value that answers a preceding label ("Score:\n2") or sits in a number run.
        if prev_text and (prev_text.rstrip().endswith(":") or _PURE_INT_RE.match(prev_text)):
            return False
        return True
    return False


def _drop_print_stamps(blocks: list[Block]) -> list[Block]:
    cur = list(blocks)
    for _ in range(2):
        page_counts = Counter(b.page for b in cur)
        keep: list[Block] = []
        dropped = False
        for i, blk in enumerate(cur):
            nxt = cur[i + 1] if i + 1 < len(cur) else None
            prv = cur[i - 1] if i > 0 else None
            last_on_page = nxt is None or nxt.page != blk.page
            first_on_later_page = blk.page > 1 and (prv is None or prv.page != blk.page)
            page_edge = last_on_page or first_on_later_page

            prev_same_page_text: str | None = None
            if keep and keep[-1].page == blk.page:
                prev_same_page_text = _plain_text_for_stamp(keep[-1])

            if isinstance(blk, ParagraphBlock):
                if _is_print_stamp(_runs_text(blk.runs), page_edge=page_edge):
                    dropped = True
                    continue
                if page_edge and page_counts[blk.page] >= 2:
                    txt = _plain_text_for_stamp(blk)
                    if txt is not None and _is_edge_page_number(txt, blk.page, prev_same_page_text):
                        dropped = True
                        continue
            elif isinstance(blk, HeadingBlock) and page_edge and page_counts[blk.page] >= 2:
                txt = blk.text or ""
                m_stamp = _PRINT_STAMP_RE.match(txt)
                if (m_stamp and m_stamp.group("page")) or _is_edge_page_number(
                    txt, blk.page, prev_same_page_text
                ):
                    dropped = True
                    continue
            keep.append(blk)
        cur = keep
        if not dropped:
            break
    return cur


def _cut_text_spans(runs: list[TextRun], spans: list[tuple[int, int]]) -> list[TextRun]:
    """Removes character spans of the runs' joined text (as `_runs_text` joins it), across runs."""
    if not spans:
        return runs
    out: list[TextRun] = []
    pos = 0
    for run in runs:
        text = run.text or ""
        if run.math_latex or not text:
            out.append(run)
            pos += len(text)
            continue
        keep = "".join(ch for i, ch in enumerate(text, start=pos) if not any(a <= i < b for a, b in spans))
        pos += len(text)
        if keep:
            out.append(run.model_copy(update={"text": keep}))
    return out


def _strip_unbalanced_bracket_runs(blk: ParagraphBlock) -> None:
    """Form captions draw a column of ")" beside the party names; the reading copies it as ")))))"."""
    text = _runs_text(blk.runs)
    if text.count(")") - text.count("(") < 2:
        return
    blk.runs = _cut_text_spans(blk.runs, [m.span() for m in re.finditer(r"\s*\){2,}", text)])


_LABEL_TOKEN_RE = re.compile(r"^\s*(?P<o>[(\[]?)(?P<v>\d{1,3}|[A-Za-z]{1,7})(?P<c>[.)\]])\s+(?=\S)")
_ROMAN_RE = re.compile(r"^(?=[ivxlcdm]+$)m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$")
_ROMAN_VALUES = {"i": 1, "v": 5, "x": 10, "l": 50, "c": 100, "d": 500, "m": 1000}


def _roman_value(text: str) -> int:
    total, prev = 0, 0
    for ch in reversed(text.lower()):
        v = _ROMAN_VALUES[ch]
        total = total - v if v < prev else total + v
        prev = max(prev, v)
    return total


def _label_families(items: list[ListItem]) -> list[str] | None:
    """
    The kind of typed label on each item ("(A)" upper letter, "(ii)" roman, "(1)" number),
    or None when any item has none. "(i)" is roman unless it follows "(h)"; "(v)", "(x)" and
    the like are roman only right after the roman number before them.
    """
    fams: list[str] = []
    last: dict[str, str] = {}
    for it in items:
        m = _LABEL_TOKEN_RE.match(_runs_text(it.runs))
        if not m:
            return None
        wrap = m.group("o") + m.group("c")
        if wrap not in ("()", "[]", ".", ")"):
            return None
        v = m.group("v")
        if v.isdigit():
            kind = "1"
        else:
            upper = v.isupper()
            letter, roman = ("A", "I") if upper else ("a", "i")
            low = v.lower()
            is_roman = bool(_ROMAN_RE.match(low))
            prev_roman = last.get(wrap + roman)
            if len(v) > 1:
                if not is_roman:
                    return None
                kind = roman
            elif is_roman and (
                (prev_roman is not None and _roman_value(low) == _roman_value(prev_roman) + 1)
                or (low == "i" and last.get(wrap + letter, "").lower() != "h")
            ):
                kind = roman
            else:
                kind = letter
        key = wrap + kind
        last[key] = v
        fams.append(key)
    return fams


def _relevel_labelled_items(blk: ListBlock) -> None:
    """
    When every item carries its own typed label, the label kind decides the depth: "(A)" and
    "(B)" are siblings even when the reading indented one of them, and "(i)" sits one level
    under them. Depths follow the order the kinds first appear in.
    """
    if len(blk.items) < 2 or any(it.number is not None for it in blk.items):
        return
    fams = _label_families(blk.items)
    if fams is None:
        return
    order: dict[str, int] = {}
    for f in fams:
        order.setdefault(f, len(order))
    if len(order) > 5:
        return
    for it, f in zip(blk.items, fams):
        it.indent = order[f]


def _nest_labelled_lists(blocks: list[Block]) -> list[Block]:
    """
    "(1) For Other Discovery. A subpoena may command:" followed by its own "(A) ... (B) ..."
    list is one outline: the labelled list nests under the numbered item before it.
    """
    out: list[Block] = []
    for blk in blocks:
        prev = out[-1] if out else None
        if (
            isinstance(blk, ListBlock)
            and isinstance(prev, ListBlock)
            and blk.items
            and prev.items
            and 0 <= blk.page - prev.page <= 1
            and prev.items[-1].number is not None
            and all(it.number is None and item_has_own_label(it) for it in blk.items)
        ):
            base = prev.items[-1].indent + 1
            if base + max(it.indent for it in blk.items) <= 4:
                for it in blk.items:
                    it.indent = base + it.indent
                    it.ordered = False
                prev.items.extend(blk.items)
                continue
        out.append(blk)
    return out


def _infer_prompt_field_type(label: str) -> str:
    low = label.lower().strip()
    if "signature" in low:
        return "signature"
    if "email" in low:
        return "email"
    if "phone" in low or "tel" in low:
        return "tel"
    if low == "date" or (low.startswith("date") and "time" not in low):
        return "date"
    return "text"


def _convert_form_prompt_tables(blocks: list[Block]) -> list[Block]:
    """
    Converts degenerate form-layout grid boxes (e.g. AO 88's `Place: | Courtroom No.: / Date and Time:`)
    where every non-empty cell is a short colon-terminated prompt with zero data cells into
    proper `FormFieldBlock`s so compilers never emit illegal header-only 0-<TD> tables.
    """
    out: list[Block] = []
    for blk in blocks:
        if not isinstance(blk, TableBlock) or not blk.rows or len(blk.rows) > 4:
            out.append(blk)
            continue
        texts = [_cell_display_text(c) for r in blk.rows for c in r if _cell_display_text(c)]
        if (
            1 <= len(texts) <= 12
            and all(len(t) <= 55 and t.endswith(":") for t in texts)
        ):
            for idx, txt in enumerate(texts, start=1):
                clean_lbl = txt.rstrip(":").strip()
                if not clean_lbl:
                    continue
                fname = re.sub(r"[^a-z0-9]+", "_", clean_lbl.lower()).strip("_") or f"field_{idx}"
                out.append(
                    FormFieldBlock(
                        id=f"{blk.id}-ff{idx}",
                        page=blk.page,
                        field_name=fname,
                        label=clean_lbl,
                        field_type=_infer_prompt_field_type(clean_lbl),  # type: ignore[arg-type]
                        source_field=False,
                    )
                )
            continue
        out.append(blk)
    return out


def repair_document_structure(blocks: list[Block]) -> list[Block]:
    """Labels, page-break joins, form-prompt tables, and heading levels. Safe to run any number of times."""
    blocks = _convert_form_prompt_tables(blocks)
    for blk in blocks:
        if isinstance(blk, ListBlock):
            _strip_bullet_glyphs(blk)
            _relevel_labelled_items(blk)
            _strip_typed_list_labels(blk)
        elif isinstance(blk, ParagraphBlock):
            _strip_unbalanced_bracket_runs(blk)
    merged = _merge_lists_across_pages(_drop_print_stamps(blocks))
    merged = _nest_labelled_lists(merged)
    merged = _drop_repeated_field_labels(merged)
    _relevel_numbered_headings(merged)
    return merged


def document_metadata_title(ast: DocumentAST) -> str:
    """
    The title screen readers announce and tabs show. A first section heading such as
    "0. Guidelines" is a poor name for the file; a descriptive filename is better.
    """
    title = (ast.title or "").strip()
    weak = (not title) or bool(_NUMBERED_HEADING_RE.match(title)) or len(title) < 4
    if weak and ast.source_filename:
        from_name = re.sub(r"\.pdf$", "", ast.source_filename, flags=re.I)
        from_name = re.sub(r"[_\-]+", " ", from_name)
        from_name = re.sub(r"\s+", " ", from_name).strip()
        if len(re.findall(r"[A-Za-z]{3,}", from_name)) >= 2:
            return from_name
    return title or "Accessible Document"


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


def _ensure_table_has_data_cells(
    rows: list[list[TableCell]],
    header_rows: int,
    has_row_headers: bool,
) -> tuple[list[list[TableCell]], int, bool]:
    """
    Guarantees a compiled data table never renders as all-<TH> with zero <TD> cells.
    """
    if not rows:
        return rows, header_rows, has_row_headers
    if len(rows) > 1 and header_rows >= len(rows):
        header_rows = len(rows) - 1
    body_rows = rows[header_rows:]
    if not body_rows:
        return rows, header_rows, has_row_headers

    def _renders_as_th(c_idx: int, cell: TableCell) -> bool:
        return bool(
            cell.is_header
            or cell.header_scope in ("row", "both")
            or (has_row_headers and c_idx == 0 and bool(_cell_display_text(cell)))
        )

    has_any_td = any(
        not _renders_as_th(ci, cell)
        for r in body_rows
        for ci, cell in enumerate(r)
    )
    if has_any_td:
        return rows, header_rows, has_row_headers

    # Every body cell was flagged as a header: clear header flags on data columns so <TD> exists.
    max_body_cols = max((len(r) for r in body_rows), default=1)
    if max_body_cols == 1:
        has_row_headers = False
        for r in body_rows:
            for cell in r:
                cell.is_header = False
                cell.header_scope = "none"
    else:
        for r in body_rows:
            for ci, cell in enumerate(r):
                if ci > 0 or not has_row_headers:
                    cell.is_header = False
                    cell.header_scope = "none"
    return rows, header_rows, has_row_headers


def _regularize_table(
    block: TableBlock,
    flatten_spans: bool = False,
    *,
    strip_all_links: bool = False,
    blocked_urls: set[str] | None = None,
    doc_lang: str = "en",
) -> TableBlock | None:
    """
    Guarantees every PDF/UA table has:
    - Non-empty rows
    - Strict rectangular grid (effective colspan sum per row == max_cols)
    - Zero dropped cells (widens `max_cols` to accommodate active rowspans)
    - **Rowspan-preserving `flatten_spans=True`**: tracks occupied `(row, col)` slots from
      vertical rowspans so subsequent rows NEVER shift financial columns left!
    - `header_rows: 0` kept when the source has no row of column titles (a header row is
      never invented: a screen reader would announce the first data row over every column)
    """
    non_empty_rows = [row for row in block.rows if row]
    if not non_empty_rows:
        return None

    total_rows = len(non_empty_rows)
    has_row_headers = bool(block.has_row_headers)
    is_kv_meta = (
        (block.header_rows == 0 and has_row_headers)
        or _looks_like_key_value_metadata_table(non_empty_rows)
    )
    if is_kv_meta:
        header_rows = 0
        has_row_headers = True
    elif block.header_rows <= 0:
        header_rows = 0
    else:
        header_rows = max(1, min(block.header_rows, total_rows - 1 if total_rows > 1 else 1))
    max_cols = _compute_true_max_cols(non_empty_rows, max(1, header_rows))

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
                    _clean_runs(
                        cell.runs,
                        strip_all_links=strip_all_links,
                        blocked_urls=blocked_urls,
                        doc_lang=doc_lang,
                    )
                    if cell.runs
                    else None
                )
                primary_text = _keep_meaningful_breaks_text(_cell_display_text(cell))
                primary = TableCell(
                    text=primary_text,
                    runs=clean_runs,
                    colspan=1,
                    rowspan=1,
                    is_header=cell.is_header,
                    header_scope=cell.header_scope,
                )
                grid[r_idx][col_cursor] = primary

                # Fill horizontal & vertical span footprint so later rows stay aligned.
                # Propagate header text across horizontally spanned column headers so flattened
                # tables never leave screen-reader columns with blank <TH> titles!
                for rr in range(r_idx, min(total_rows, r_idx + rspan)):
                    for cc in range(col_cursor, col_cursor + cspan):
                        if rr == r_idx and cc == col_cursor:
                            continue
                        if grid[rr][cc] is None:
                            propagated_text = (
                                primary_text if (rr < header_rows and cspan > 1 and primary_text) else ""
                            )
                            grid[rr][cc] = TableCell(
                                text=propagated_text,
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
        flat_rows, header_rows, has_row_headers = _ensure_table_has_data_cells(
            flat_rows, min(header_rows, len(flat_rows)), has_row_headers
        )
        return TableBlock(
            id=block.id,
            page=block.page,
            caption=block.caption.strip() if block.caption else None,
            summary=block.summary.strip() if block.summary else None,
            header_rows=header_rows,
            has_row_headers=has_row_headers,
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
                _clean_runs(
                    cell.runs,
                    strip_all_links=strip_all_links,
                    blocked_urls=blocked_urls,
                    doc_lang=doc_lang,
                )
                if cell.runs
                else None
            )
            out_row.append(
                TableCell(
                    text=_keep_meaningful_breaks_text(_cell_display_text(cell)),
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

    normalized_rows, header_rows, has_row_headers = _ensure_table_has_data_cells(
        normalized_rows, min(header_rows, len(normalized_rows)), has_row_headers
    )
    return TableBlock(
        id=block.id,
        page=block.page,
        caption=block.caption.strip() if block.caption else None,
        summary=block.summary.strip() if block.summary else None,
        header_rows=header_rows,
        has_row_headers=has_row_headers,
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
    keep_decorative_figures: bool = False,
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
    - Decorative figures are left out of the output; with `keep_decorative_figures` (the stored
      review AST) those that have a cropped image stay, still marked decorative, so a person can
      see them and undo a wrong call in the review studio. The compilers never pass it.
    """
    src = deepcopy(ast)
    src.blocks = repair_document_structure(list(src.blocks))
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
                doc_lang=lang,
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
                    doc_lang=lang,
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
                        number=item.number,
                    )
                )
            if not clean_items:
                continue
            normalized_blocks.append(
                ListBlock(
                    id=blk.id,
                    page=blk.page,
                    ordered=blk.ordered,
                    items=clean_items,
                    numbering=_sanitize_numbering(blk.numbering),
                )
            )

        elif isinstance(blk, TableBlock):
            reg = _regularize_table(
                blk,
                flatten_spans=effective_flatten,
                strip_all_links=effective_strip_all_links,
                blocked_urls=strip_urls,
                doc_lang=lang,
            )
            if reg is not None:
                normalized_blocks.append(reg)

        elif isinstance(blk, FigureBlock):
            if blk.is_decorative:
                has_image = bool(blk.local_path or blk.image_r2_key or blk.r2_key or blk.image_data_uri)
                if keep_decorative_figures and has_image:
                    normalized_blocks.append(blk.model_copy(update={"needs_human_alt_review": False}))
                continue
            alt = re.sub(r"\s+", " ", (blk.alt_text or "")).strip()
            # Strip redundant "Image of " / "Picture of " prefixes so screen readers don't double-announce
            stripped_alt = _REDUNDANT_ALT_PREFIX_RE.sub("", alt).strip()
            if stripped_alt:
                alt = stripped_alt[0].upper() + stripped_alt[1:] if len(stripped_alt) > 1 else stripped_alt
            clean_caption = (blk.caption or "").strip() or None
            needs_review = bool(blk.needs_human_alt_review)
            if not alt:
                alt = clean_caption or f"Figure from page {blk.page}"
                needs_review = True
            elif (
                _FILENAME_ALT_RE.match(alt)
                or alt.lower().rstrip(".!") in _GENERIC_SINGLE_ALT
                or (_FALLBACK_ALT_RE.match(alt) and len(alt) < 40)
                or (clean_caption is not None and alt.lower().rstrip(".") == clean_caption.lower().rstrip("."))
            ):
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
                    caption=clean_caption,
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
                doc_lang=lang,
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
                    source_field=blk.source_field,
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
        style=src.style,
    )


_NUMBERING_RE = re.compile(r"^(?:[\[(]?[1aAiI][.)\]]){1,5}$")


def _sanitize_numbering(pattern: str | None) -> str | None:
    """Only label patterns the compilers know ("1.", "(a)", "[1]", "1.a." ...)."""
    if not pattern:
        return None
    p = pattern.strip()
    if p == "1." or not _NUMBERING_RE.match(p):
        return None
    return p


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
                if item.number is not None:
                    first_txt = item.runs[0].text.lstrip() if item.runs else ""
                    num_s = str(item.number)
                    if not first_txt.startswith((num_s, f"({num_s})")):
                        parts.append(num_s)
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
    return word_recall_from_text(native_text, extract_plain_text_from_blocks(blocks))


def word_recall_from_text(native_text: str, extracted_text: str) -> tuple[float, int, int, list[str]]:
    """`compute_word_recall` against text already taken out of the blocks."""
    native_words = [w.lower() for w in UNICODE_WORD_RE.findall(native_text or "")]
    if len(native_words) < 8:
        return (1.0, len(native_words), len(native_words), [])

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
    return numeric_recall_from_text(native_text, extract_plain_text_from_blocks(blocks))


def numeric_recall_from_text(native_text: str, extracted_text: str) -> tuple[float, int, int, list[str]]:
    """`compute_numeric_recall` against text already taken out of the blocks."""
    raw_native = NUMERIC_TOKEN_RE.findall(native_text or "")
    native_nums = [_normalize_numeric_token(n) for n in raw_native if _normalize_numeric_token(n)]
    if len(native_nums) < 4:
        return (1.0, len(native_nums), len(native_nums), [])

    raw_ext = NUMERIC_TOKEN_RE.findall(extracted_text)
    ext_nums = [_normalize_numeric_token(n) for n in raw_ext if _normalize_numeric_token(n)]

    native_counts = Counter(native_nums)
    ext_counts = Counter(ext_nums)
    matched = sum((native_counts & ext_counts).values())
    missing = [n for n, _ in (native_counts - ext_counts).most_common(20)]

    recall = matched / max(len(native_nums), 1)
    return (round(recall, 4), len(native_nums), len(ext_nums), missing)


def compute_numeric_hallucinations(native_text: str, blocks: list[Block]) -> list[str]:
    """
    Detects numeric/currency values present in extracted blocks that do NOT exist in
    `native_text` (e.g., an altered dollar figure `$14,250` -> `$14,520`).
    Ignores trivial single-digit list indices (`0`..`9`).
    """
    raw_native = NUMERIC_TOKEN_RE.findall(native_text or "")
    native_set = {_normalize_numeric_token(n) for n in raw_native if _normalize_numeric_token(n)}
    if not native_set:
        return []

    extracted_text = extract_plain_text_from_blocks(blocks)
    raw_ext = NUMERIC_TOKEN_RE.findall(extracted_text)
    extras: list[str] = []
    seen: set[str] = set()
    for n in raw_ext:
        norm = _normalize_numeric_token(n)
        if not norm or len(norm) <= 1 or norm in native_set or norm in seen:
            continue
        seen.add(norm)
        extras.append(n)
        if len(extras) >= 20:
            break
    return extras
