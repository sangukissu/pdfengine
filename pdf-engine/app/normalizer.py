from __future__ import annotations

import re
from collections import Counter
from collections.abc import Callable
from copy import deepcopy
from itertools import groupby

from app.math_speech import (
    canonicalize_latex,
    latex_to_spoken,
    promote_algebraic_runs,
    split_aligned_latex,
)
from app.preprocess import (
    GIANT_FIGURE_AREA_GUARD,
    NON_INFORMATIONAL_FIGURE_KINDS,
    is_giant_figure_bbox,
)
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
from app.source_layer import parse_colon_joined_form_prompts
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
_ONLY_DECORATIVE_BORDER_RE = re.compile(
    r"^(?:[\s*=~#-]{4,}|(?:\s*[)|│┃}]\s*){3,}|(?:\s*[(\\|│┃{]\s*){3,}|\s*[.,;:]\s*)$"
)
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
    and stacked court-caption right-parenthesis braces (`)\\n)\\n) Civil Action No.\\n)`)
    so screen readers never chant dozens of punctuation symbols aloud.
    """
    if not text:
        return ""
    if _ONLY_DECORATIVE_BORDER_RE.match(text):
        return ""
    if "\n" in text:
        lines = text.splitlines()
        paren_lines = sum(1 for ln in lines if re.match(r"^\s*[)|│┃](?:\s+\S.*)?\s*$", ln))
        lone_parens = sum(1 for ln in lines if re.match(r"^\s*[)|│┃]\s*$", ln))
        if paren_lines >= 2 and lone_parens >= 1:
            kept: list[str] = []
            for ln in lines:
                if re.match(r"^\s*[)|│┃]\s*$", ln):
                    continue
                kept.append(re.sub(r"^\s*[)|│┃]\s+(?=\S)", "", ln))
            text = "\n".join(kept)
            if not text.strip() or _ONLY_DECORATIVE_BORDER_RE.match(text):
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
    if any(len(r) != 2 or r[0].colspan != 1 or r[1].colspan != 1 for r in rows[:6]):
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


_GLUED_YEAR_DATE_RE = re.compile(
    r"((?:19|20)\d{2}|\b\d{3}[ \t-]\d{3}|\b\d{5,6})"
    r"((?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:19|20)\d{2})\b"
)
_GLUED_CODE_SUFFIX_RE = re.compile(r"(?:(?:19|20)\d{2}|\b\d{3}[ \t-]\d{3}|\b\d{5,6})\Z")
_NUMERIC_DATE_PREFIX_RE = re.compile(
    r"^(?:0?[1-9]|[12]\d|3[01])[./-](?:0?[1-9]|1[0-2])[./-](?:19|20)\d{2}\b"
)
_PACKET_DIVIDER_CAPTION_RE = re.compile(
    r"^\s*(?:Academic\s+Year|Exhibit|Attachment|Enclosure|Appendix|Sample\s+Scanned|Certificate|Document)\b",
    re.IGNORECASE,
)
_EXPLICIT_PACKET_DIVIDER_RE = re.compile(
    r"^\s*(?:Academic\s+Year\s*[:–—-]\s*\S.*|(?:Exhibit|Attachment|Enclosure|Appendix)\s+[A-Z0-9IVX]+\b.*|Sample\s+Scanned\s+Copy\s*:?)\s*$",
    re.IGNORECASE,
)
_SCANNED_INSTITUTION_HEADER_RE = re.compile(
    r"^\s*(?:[A-Z][A-Z\s,&().'\-]{5,75}|(?:[A-Z][A-Za-z.&'\-]*\s+){0,6}(?:University|College|Institute|Institution|Faculty|Department|Centre|Center|Ministry|Directorate)(?:\s+of\s+[A-Za-z\s,&'\-]+)?(?:\s*\([^)]+\))?(?:,\s*[A-Za-z\s.\-]+)?)\s*$"
)
_PROSE_LATEX_ORDINAL_RE = re.compile(
    r"\$\s*([-–]?\s*\d{1,4})\s*\^\s*(?:\{\s*(?:\\(?:text|mathrm|textrm)\s*\{\s*)?(st|nd|rd|th)\s*\}?\s*\}|(st|nd|rd|th))\s*\$",
    re.IGNORECASE,
)
_BARE_CARET_ORDINAL_RE = re.compile(
    r"\b(\d{1,4})\s*\^\s*\{\s*(?:\\(?:text|mathrm|textrm)\s*\{\s*)?(st|nd|rd|th)\s*\}?\s*\}",
    re.IGNORECASE,
)
_PROSE_LATEX_FRAC_RE = re.compile(
    r"\$\s*(?:\\(?:frac|tfrac|dfrac)\s*\{\s*(\d{1,4})\s*\}\s*\{\s*(\d{1,4})\s*\}|(\d{1,4})\s*/\s*(\d{1,4}))\s*\$"
)
_INLINE_MATH_ORDINAL_ONLY_RE = re.compile(
    r"^\s*([-–]?\s*\d{1,4})\s*\^\s*(?:\{\s*(?:\\(?:text|mathrm|textrm)\s*\{\s*)?(st|nd|rd|th)\s*\}?\s*\}|(st|nd|rd|th))\s*$",
    re.IGNORECASE,
)


def _normalize_prose_latex_and_dates(text: str) -> str:
    """
    Cleans OCR/LLM artifacts in non-code prose:
    - Separates glued 4-digit years or 5/6-digit postal/PIN codes from `dd.mm.yyyy` dates
      (`201418.08.2014` -> `2014 18.08.2014`, `630 61214.10.2016` -> `630 612 14.10.2016`).
    - Unwraps raw LaTeX delimiters around English ordinals (`$-18^{th}$` -> `-18th`, `$5^{th}$` -> `5th`)
      and simple integer fractions (`$2/3$` / `$\\frac{2}{3}$` -> `2/3`) without touching currency (`$100`).
    """
    if not text:
        return ""
    # Print-only dot leaders and long runs of nonbreaking spaces can push
    # words beyond the physical page even in a structurally valid PDF.
    out = re.sub(r"[.\u2026\u2025\u00b7]{6,}", " ", text)
    out = re.sub(r"(?<=[^\W\d_])\u00a0(?=\w)", " ", out)
    out = _GLUED_YEAR_DATE_RE.sub(r"\1 \2", out)
    if "$" in out or "^" in out:
        out = _PROSE_LATEX_ORDINAL_RE.sub(
            lambda m: f"{re.sub(r'\s+', '', m.group(1))}{m.group(2) or m.group(3)}",
            out,
        )
        out = _BARE_CARET_ORDINAL_RE.sub(r"\1\2", out)
        out = _PROSE_LATEX_FRAC_RE.sub(
            lambda m: f"{m.group(1)}/{m.group(2)}" if m.group(1) else f"{m.group(3)}/{m.group(4)}",
            out,
        )
    return out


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
        math_latex_val = canonicalize_latex(run.math_latex or "") or None
        math_spoken_val = sanitize_pua_and_control((run.math_spoken or "").strip()) or None
        if math_latex_val and not clean_text:
            m_ord = _INLINE_MATH_ORDINAL_ONLY_RE.match(math_latex_val)
            if m_ord:
                clean_text = f"{re.sub(r'\s+', '', m_ord.group(1))}{m_ord.group(2) or m_ord.group(3)}"
                math_latex_val = None
                math_spoken_val = None
        if math_latex_val and not math_spoken_val:
            math_spoken_val = latex_to_spoken(math_latex_val) or f"Mathematical expression: {math_latex_val}"
        if math_latex_val and clean_text:
            # Visual output renders from math_latex; strip combining diacritics from fallback text so anchor matching stays clean.
            clean_text = re.sub(r"[\u0300-\u036f]", "", clean_text)
        if not run.code:
            if len(runs) > 1 and clean_text and not clean_text.strip():
                clean_text = " "
            else:
                # Font changes can isolate a decimal point, thousands separator or
                # sentence boundary in its own span. Judge these at paragraph level.
                if len(runs) == 1 or not re.fullmatch(r"\s*[.,;:]\s*", clean_text):
                    clean_text = strip_decorative_ascii_borders(clean_text)
                clean_text = _tidy_line_breaks(clean_text)
                clean_text = re.sub(r"[ \t]{2,}", " ", clean_text)
                clean_text = _normalize_prose_latex_and_dates(clean_text)
        # A footnote is one line of text: a newline in it would read as markup in the PDF.
        clean_fn = re.sub(r"\s+", " ", sanitize_pua_and_control(run.footnote_text or "")).strip() or None
        has_inline_math = bool(math_latex_val)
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
        if (
            cleaned
            and not run.code
            and not href
            and not has_inline_math
            and not has_footnote
            and re.match(r"^\([^()\n]{2,60}\)$", clean_text.strip())
            and cleaned[-1].text.strip().lower() == clean_text.strip().lower()
        ):
            continue
        if (
            cleaned
            and not run.code
            and not run.sup
            and not run.sub
            and not cleaned[-1].code
            and not cleaned[-1].sup
            and not cleaned[-1].sub
            and not cleaned[-1].text.endswith(("\n", "\r", " ", "\t", "(", "[", "{", "“", '"', "/", "-", "–", "—"))
        ):
            prev_txt = cleaned[-1].text
            style_changed = (cleaned[-1].bold, cleaned[-1].italic) != (bool(run.bold), bool(run.italic))
            needs_boundary_space = (
                len(prev_txt.strip()) >= 2
                and len(clean_text.strip()) >= 2
                and re.search(r"[a-z.)\]:;,_]\Z", prev_txt)
                and re.match(r"^[A-Z]", clean_text)
            ) or (
                len(prev_txt.strip()) >= 2
                and len(clean_text.strip()) >= 2
                and re.search(r"[A-Z]{2,}\Z", prev_txt)
                and re.match(r"^[A-Z]{2,}\b", clean_text)
            ) or (
                style_changed
                and len(prev_txt.strip()) >= 2
                and len(clean_text.strip()) >= 2
                and (
                    (re.search(r"[A-Za-z._:;!?)]\Z", prev_txt) and re.match(r"^(?:v\.|vs\.|or\b|and\b)", clean_text, re.I))
                    or (re.search(r"[.:;,!?_]\Z", prev_txt) and re.match(r"^[A-Za-z$]", clean_text))
                )
            ) or (
                bool(_GLUED_CODE_SUFFIX_RE.search(prev_txt))
                and bool(_NUMERIC_DATE_PREFIX_RE.match(clean_text))
            )
            if needs_boundary_space:
                clean_text = " " + clean_text
        cleaned.append(
            TextRun(
                text=clean_text,
                bold=bool(run.bold),
                italic=bool(run.italic),
                code=bool(run.code),
                href=href,
                sup=bool(run.sup),
                sub=bool(run.sub),
                math_latex=math_latex_val,
                math_spoken=math_spoken_val,
                footnote_text=clean_fn,
                lang=run_lang,
                color=None if href else sanitize_color(run.color),
            )
        )
    return promote_algebraic_runs(_keep_meaningful_breaks(cleaned))


# ------------------------------------------------------------------------------
# Line breaks inside a block
# ------------------------------------------------------------------------------
#
# A newline inside a paragraph, list item, quote or table cell is a line break the reader
# sees (an address, a signature or contact block, a verse). Both compilers keep it, so the
# text must only carry the breaks the source meant: never the page's own line wrapping.

_BREAK_SPACING_RE = re.compile(r"[ \t]*\n\s*")
_LEADING_CONT_PUNCT_RE = re.compile(r"\n([,.;:])")


def _tidy_line_breaks(text: str) -> str:
    """One newline between two lines, no spaces around it; never start a new line with `,` `.` `;` `:`."""
    if "\n" not in text and "\r" not in text:
        return text
    tidied = _BREAK_SPACING_RE.sub("\n", text.replace("\r\n", "\n").replace("\r", "\n"))
    return _LEADING_CONT_PUNCT_RE.sub(r"\1", tidied)


_DANGLING_PROSE_WRAP_WORD_RE = re.compile(
    r"\b(?:of|the|a|an|in|on|at|to|for|with|by|from|under|into|between|including|through|during|before|after|and|or|as)\Z",
    re.IGNORECASE,
)


def _is_wrapped_line(line: str, next_line: str) -> bool:
    """
    The line ran out of room mid-phrase (it ends on a word or a hyphen, not on punctuation)
    and the next one goes on in lower case — OR a prose line ends on a dangling preposition/article
    (`...per day including\\nTraveling Allowances.`, `...Faculty of Management Sciences of\\nAnna University`)
    before a capitalized proper noun or number. Verse lines mostly end on punctuation, so a poem
    whose lines start in lower case still keeps its lines.
    """
    end, start = line.rstrip(), next_line.lstrip()
    if not (end and start):
        return False
    if (end[-1].isalnum() or end[-1] == "-") and start[0].islower():
        return True
    if (
        (len(end) >= 28 or end.islower())
        and _DANGLING_PROSE_WRAP_WORD_RE.search(end)
        and (start[0].isalnum() or start[0] in "(\"'“")
    ):
        return True
    return False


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


def _take_leading_chars(runs: list[TextRun], count: int) -> list[TextRun]:
    """Keeps the first `count` characters of text across runs, preserving run styling."""
    out: list[TextRun] = []
    remaining = count
    for run in runs:
        if remaining <= 0:
            break
        t = run.text or ""
        if not t:
            continue
        take = min(remaining, len(t))
        remaining -= take
        seg = t[:take]
        if remaining == 0:
            seg = seg.rstrip()
        if seg:
            out.append(run.model_copy(update={"text": seg}))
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
    Gemini reads one page (or column) at a time, so a list that runs over a page or column break
    comes back as list + loose paragraph + continuation list. Rejoins them when the break is the
    only thing between them, and prepends a standalone '(1) ...' paragraph onto an immediately
    following '(2) ...' outline list.
    """
    out: list[Block] = []
    last_page: dict[int, int] = {}
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        # Prepend a standalone "(1) ..." paragraph onto an immediately following "(2) ..." ListBlock
        if (
            isinstance(blk, ParagraphBlock)
            and blk.runs
            and i + 1 < len(blocks)
            and isinstance(blocks[i + 1], ListBlock)
        ):
            nxt_lb = blocks[i + 1]
            assert isinstance(nxt_lb, ListBlock)
            raw_p = _runs_text(blk.runs)
            m_p = _parse_list_marker(raw_p.strip())
            if (
                m_p is not None
                and m_p[1] == 1
                and nxt_lb.ordered
                and m_p[0] == _list_style(nxt_lb)
                and _first_top_number(nxt_lb) == 2
                and 0 <= nxt_lb.page - blk.page <= 1
            ):
                lead = len(raw_p) - len(raw_p.lstrip()) + m_p[2]
                first_item = ListItem(
                    indent=0,
                    ordered=True,
                    number=1,
                    runs=_strip_leading_chars(blk.runs, lead),
                )
                nxt_lb.items.insert(0, first_item)
                nxt_lb.page = blk.page
                i += 1
                continue

        prev = out[-1] if out else None
        if isinstance(prev, ListBlock) and prev.items and isinstance(blk, ParagraphBlock) and blk.runs:
            # 1. The paragraph is the next item with its label typed in ("[6] ..."), on any page
            typed = _typed_next_item(prev, blk)
            if typed is not None:
                prev.items.append(typed)
                last_page[id(prev)] = max(blk.page, last_page.get(id(prev), prev.page))
                i += 1
                continue
        prev_lp = last_page.get(id(prev), prev.page) if isinstance(prev, ListBlock) else -1
        if isinstance(prev, ListBlock) and prev.items and 0 <= blk.page - prev_lp <= 1:
            same_page = blk.page == prev_lp
            # 2. The list continues directly (on the next page, as the next numbered subsection "(2)" on the same page,
            #    or as back-to-back unordered bullet fragments on the same page)
            if (
                isinstance(blk, ListBlock)
                and blk.items
                and _lists_continue(prev, blk)
                and (
                    not same_page
                    or (prev.ordered and _first_top_number(blk) is not None)
                    or (not prev.ordered and not blk.ordered)
                )
            ):
                prev.items.extend(blk.items)
                last_page[id(prev)] = max(blk.page, prev_lp)
                i += 1
                continue
            if isinstance(blk, ParagraphBlock) and blk.runs:
                text = _runs_text(blk.runs).strip()
                # 3. The paragraph is the rest of the last item, cut by a page or column break.
                nxt = blocks[i + 1] if i + 1 < len(blocks) else None
                nxt_continues = (
                    isinstance(nxt, ListBlock)
                    and 0 <= nxt.page - blk.page <= 1
                    and bool(nxt.items)
                    and (
                        _lists_continue(prev, nxt)
                        or (
                            any(it.number is not None and it.indent == 0 for it in prev.items)
                            and all(it.number is None and item_has_own_label(it) for it in nxt.items)
                        )
                    )
                )
                last_text = _runs_text(prev.items[-1].runs).rstrip()
                if same_page:
                    dangling = bool(text) and text[0].islower() and not bool(_SENTENCE_END_RE.search(last_text))
                else:
                    dangling = bool(text) and (text[0].islower() or bool(_CONTINUES_RE.search(last_text)))
                is_intro = text.endswith(":")
                if _parse_list_marker(text) is None and not is_intro and (
                    (not same_page and nxt_continues) or dangling
                ):
                    _append_runs(prev.items[-1], blk.runs)
                    last_page[id(prev)] = max(blk.page, prev_lp)
                    i += 1
                    if nxt_continues and isinstance(nxt, ListBlock) and _lists_continue(prev, nxt):
                        prev.items.extend(nxt.items)
                        last_page[id(prev)] = max(nxt.page, last_page[id(prev)])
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


_TRAILING_PAREN_QUAL_RE = re.compile(r"^(.*?)\s*(\([^()\n]{2,80}\))\s*:?\s*$", re.DOTALL)


def _drop_repeated_field_labels(blocks: list[Block]) -> list[Block]:
    """
    The reading often returns a form's label twice: once as text (before or right under the line,
    after a pair of side-by-side signature fields, or with a parenthetical qualifier like
    '(leave blank if not applicable):'), and once as the field's own label. Keep one clean label
    on the field and drop the duplicate paragraph(s).
    """
    out: list[Block] = []
    recent_field_keys: set[str] = set()
    recent_fields_by_key: dict[str, FormFieldBlock] = {}
    recent_page = -1
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        if blk.page != recent_page:
            recent_field_keys.clear()
            recent_fields_by_key.clear()
            recent_page = blk.page

        if (
            isinstance(blk, ParagraphBlock)
            and recent_field_keys
            and not any(r.math_latex or r.footnote_text or r.href for r in blk.runs)
        ):
            p_bare = re.sub(r"^\((.*)\)$", r"\1", _runs_text(blk.runs).strip()).strip()
            if _label_key(p_bare) and _label_key(p_bare) in recent_field_keys:
                i += 1
                continue

        if isinstance(blk, FormFieldBlock) and not blk.source_field:
            orig_key = _label_key(blk.label)
            if (
                blk.field_type == "checkbox"
                and len(blk.options) == 1
                and _label_key(blk.options[0])
                and orig_key.startswith(_label_key(blk.options[0]))
            ):
                blk = blk.model_copy(update={"options": []})
            if blk.field_type in ("checkbox", "radio") or len(orig_key.split()) >= 5:
                recent_fields_by_key.clear()
            elif (
                orig_key
                and orig_key in recent_fields_by_key
                and not (
                    orig_key in {"on (date)", "on date"}
                    and (
                        not out
                        or not isinstance(out[-1], FormFieldBlock)
                        or _label_key(out[-1].label) != orig_key
                    )
                )
            ):
                # Duplicate consecutive field group (e.g. Gemini emitted Place/Courtroom/Date both
                # as FormFieldBlocks and inside a prompt box table): enrich existing and skip duplicate.
                existing = recent_fields_by_key[orig_key]
                if blk.options and not existing.options:
                    existing.options = list(blk.options)
                if blk.help_text and not existing.help_text:
                    existing.help_text = blk.help_text
                i += 1
                continue
            if out and out[-1].page == blk.page:
                prev = out[-1]
                prev_text: str | None = None
                if isinstance(prev, ParagraphBlock):
                    prev_text = _runs_text(prev.runs)
                elif isinstance(prev, ListBlock) and len(prev.items) == 1:
                    prev_text = _runs_text(prev.items[0].runs)
                key = orig_key
                if (
                    isinstance(prev, FormFieldBlock)
                    and not prev.source_field
                    and prev.field_type in ("checkbox", "radio")
                    and blk.field_type not in ("checkbox", "radio")
                    and key
                    and _label_key(prev.label) == key
                ):
                    follow_lbl = (
                        "Reason (if selected)"
                        if ("because" in key or "reason" in key)
                        else "Details (if selected)"
                    )
                    blk = blk.model_copy(
                        update={"label": follow_lbl, "field_type": "textarea", "hide_label": True}
                    )
                elif prev_text is not None and _label_key(prev_text) and _label_key(prev_text) == key:
                    out.pop()
                elif isinstance(prev, ParagraphBlock) and prev_text:
                    prev_clean = re.sub(r"\s+", " ", prev_text).strip()
                    prev_key = _label_key(prev_clean)
                    prev_blank_words = {
                        w
                        for w in re.findall(r"[a-z]{2,}", re.sub(r"_+", " ", prev_clean.lower()))
                        if w not in _TITLE_STOPWORDS and w != "of"
                    }
                    if "___" in prev_clean and len(prev_clean) <= 60 and prev_blank_words == {key}:
                        out.pop()
                    elif (
                        prev_clean.endswith(":")
                        and 1 <= len(prev_key.split()) <= 2
                        and len(key.split()) >= 3
                        and not key.startswith(prev_key + " ")
                    ):
                        merged_lbl = f"{prev_clean.rstrip(':').strip()} ({blk.label.strip().rstrip(':')})"
                        blk = blk.model_copy(update={"label": merged_lbl})
                        out.pop()
                    elif len(key.split()) >= 3:
                        m_qual = _TRAILING_PAREN_QUAL_RE.match(prev_clean)
                        qual_main_key = _label_key(m_qual.group(1)) if m_qual else ""
                        fld_content_words = {w for w in key.split() if len(w) >= 3 and w not in _TITLE_STOPWORDS}
                        if m_qual and (
                            qual_main_key == key
                            or (len(key.split()) >= 4 and qual_main_key.endswith(" " + key))
                            or (len(fld_content_words) >= 4 and fld_content_words <= set(qual_main_key.split()))
                        ):
                            merged_lbl = f"{m_qual.group(1).strip().rstrip(':')} {m_qual.group(2).strip()}"
                            blk = blk.model_copy(update={"label": merged_lbl})
                            out.pop()
                        elif (
                            prev_clean.endswith(":")
                            and len(key.split()) >= 5
                            and len(prev_clean) <= 220
                            and (prev_key.startswith(key + " ") or prev_key.endswith(" " + key))
                        ):
                            blk = blk.model_copy(update={"label": prev_clean.rstrip(":").strip()})
                            out.pop()
                        elif not prev_clean.endswith((".", "?", "!", ":")) and len(key.split()) >= 4:
                            fld_words = {w for w in key.split() if len(w) >= 3 and w not in _TITLE_STOPWORDS}
                            if len(fld_words) >= 3 and fld_words <= set(prev_key.split()) and i + 1 < len(blocks):
                                nxt_cand = blocks[i + 1]
                                if (
                                    isinstance(nxt_cand, ParagraphBlock)
                                    and nxt_cand.page == blk.page
                                    and not any(r.math_latex or r.footnote_text or r.href for r in nxt_cand.runs)
                                ):
                                    nxt_clean = re.sub(r"\s+", " ", _runs_text(nxt_cand.runs)).strip()
                                    if (
                                        nxt_clean
                                        and nxt_clean[0].islower()
                                        and nxt_clean.endswith(":")
                                        and len(nxt_clean) <= 90
                                    ):
                                        sep = ", " if not prev_clean.endswith(",") else " "
                                        full_lbl = f"{prev_clean}{sep}{nxt_clean.rstrip(':').strip()}"
                                        blk = blk.model_copy(update={"label": full_lbl})
                                        out.pop()
                                        out.append(blk)
                                        recent_field_keys.add(orig_key)
                                        recent_field_keys.add(_label_key(blk.label))
                                        i += 2
                                        continue
                        if out and out[-1] is prev and len(key.split()) >= 4:
                            # "...I have also tendered to the witness the fees ... in the amount of $" + a field
                            # labelled with that sentence's tail: the paragraph keeps its start, the field the tail.
                            tail = _tail_matching(prev_text, blk.label)
                            if tail is not None:
                                prev.runs = _cut_text_spans(prev.runs, [tail])

            # Check immediately following sub-caption printed beneath a signature/fill line
            if i + 1 < len(blocks):
                nxt = blocks[i + 1]
                if (
                    isinstance(nxt, ParagraphBlock)
                    and nxt.page == blk.page
                    and not any(r.math_latex or r.footnote_text or r.href for r in nxt.runs)
                ):
                    nxt_raw = _runs_text(nxt.runs).strip()
                    nxt_bare = re.sub(r"^\((.*)\)$", r"\1", nxt_raw).strip()
                    if _label_key(nxt_bare) and _label_key(nxt_bare) == _label_key(blk.label):
                        out.append(blk)
                        recent_field_keys.add(orig_key)
                        recent_field_keys.add(_label_key(blk.label))
                        i += 2
                        continue
                    if (
                        nxt_raw.startswith("(")
                        and nxt_raw.endswith(")")
                        and 3 <= len(nxt_bare) <= 80
                        and 1 <= len(blk.label.split()) <= 2
                        and nxt_bare.lower() not in blk.label.lower()
                    ):
                        merged_lbl = f"{blk.label.strip().rstrip(':')} {nxt_raw}"
                        blk = blk.model_copy(update={"label": merged_lbl})
                        out.append(blk)
                        recent_field_keys.add(orig_key)
                        recent_field_keys.add(_label_key(blk.label))
                        i += 2
                        continue

            out.append(blk)
            recent_field_keys.add(orig_key)
            recent_field_keys.add(_label_key(blk.label))
            if blk.field_type not in ("checkbox", "radio"):
                recent_fields_by_key[_label_key(blk.label)] = blk
            i += 1
            continue

        recent_field_keys.clear()
        recent_fields_by_key.clear()
        out.append(blk)
        i += 1
    return out


def _tail_matching(text: str, label: str) -> tuple[int, int] | None:
    """The span at the end of `text` that repeats `label` word for word (even inside parentheses), if what is left is text."""
    clean_lbl = re.sub(r"^\((.*)\)$", r"\1", label.strip().rstrip(":")).strip()
    words = [re.escape(w) for w in re.findall(r"\S+", clean_lbl)]
    if not words:
        return None
    m = re.search(r"\s*\(?\s*" + r"\s+".join(words) + r"\s*\)?[\s:]*$", text, re.IGNORECASE)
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
    """Form captions draw a column of ")" beside the party names; the reading copies it as ")))))" or ")\\n)\\n)"."""
    text = _runs_text(blk.runs)
    if text.count(")") - text.count("(") < 2:
        return
    spans = [m.span() for m in re.finditer(r"(?:[ \t]*\)[ \t]*\n?){2,}", text)]
    if not spans:
        return
    new_runs: list[TextRun] = []
    pos = 0
    for run in blk.runs:
        t = run.text or ""
        if run.math_latex or not t:
            new_runs.append(run)
            pos += len(t)
            continue
        buf: list[str] = []
        idx = 0
        while idx < len(t):
            abs_i = pos + idx
            hit = next(((a, b) for a, b in spans if a <= abs_i < b), None)
            if hit is not None:
                if abs_i == hit[0] and hit[0] > 0 and hit[1] < len(text):
                    buf.append(" ")
                idx += hit[1] - abs_i
            else:
                buf.append(t[idx])
                idx += 1
        pos += len(t)
        kept = "".join(buf)
        if kept:
            new_runs.append(run.model_copy(update={"text": kept}))
    blk.runs = new_runs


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


def list_item_own_label_spec(item: ListItem, family_hint: str | None = None) -> tuple[str, int, str, int] | None:
    """
    For an item carrying its own typed outline label (`(A)`, `(ii)`, `a.`, `[3]`), returns
    `(numbering_pattern, numeric_value, raw_label_str, strip_char_count)` so compilers can emit
    real `<L>`/`<LI>`/`<Lbl>`/`<LBody>` structure with true hanging indents instead of flush-left text.
    """
    if item.number is not None or not item_has_own_label(item):
        return None
    raw = _runs_text(item.runs)
    m = _LABEL_TOKEN_RE.match(raw)
    if not m:
        return None
    o, v, c = m.group("o"), m.group("v"), m.group("c")
    wrap = o + c
    if wrap not in ("()", "[]", ".", ")"):
        return None
    if family_hint and len(family_hint) >= 2 and family_hint[-1] in "1AaIi":
        kind = family_hint[-1]
    elif v.isdigit():
        kind = "1"
    else:
        low = v.lower()
        is_rom = bool(_ROMAN_RE.match(low)) and (len(v) > 1 or low == "i")
        if is_rom:
            kind = "I" if v.isupper() else "i"
        else:
            kind = "A" if v.isupper() else "a"
    if kind == "1":
        num = int(v) if v.isdigit() else 1
    elif kind in ("I", "i"):
        num = _roman_value(v) if _ROMAN_RE.match(v.lower()) else 1
    else:
        num = max(1, ord(v[0].lower()) - ord("a") + 1)
    pattern = f"{o}{kind}{c}"
    raw_lbl = f"{o}{v}{c}"
    return pattern, max(1, num), raw_lbl, m.end()


def list_own_label_families(blk: ListBlock) -> dict[int, str]:
    """Maps `id(item)` -> inferred label family (`()A`, `()i`, etc.) across `blk.items`."""
    unnum = [it for it in blk.items if it.number is None and item_has_own_label(it)]
    if not unnum:
        return {}
    fams = _label_families(unnum)
    if not fams:
        return {}
    return {id(it): fam for it, fam in zip(unnum, fams)}


_OUTLINE_KIND_RANK = {"I": 0, "1": 1, "A": 2, "a": 3, "i": 4}
_STARTER_LABELS = frozenset({"1", "a", "A", "i", "I"})


def _relevel_labelled_items(blk: ListBlock) -> None:
    """
    When every item carries its own typed label, the label kind decides the depth: "(A)" and
    "(B)" are siblings even when the reading indented one of them, and "(i)" sits one level
    under them. When a block starts mid-outline after a column/page break (e.g. "(ii)" before
    "(C)"), canonical outline rank keeps "(C)" outer to "(ii)".
    """
    if not blk.items or any(it.number is not None for it in blk.items):
        return
    if len(blk.items) == 1:
        if item_has_own_label(blk.items[0]):
            blk.items[0].indent = 0
        return
    fams = _label_families(blk.items)
    if fams is None:
        return
    unique = list(dict.fromkeys(fams))
    if len(unique) > 5:
        return
    m0 = _LABEL_TOKEN_RE.match(_runs_text(blk.items[0].runs))
    first_val = m0.group("v") if m0 else ""
    needs_canonical_rank = len(unique) >= 2 and (
        first_val not in _STARTER_LABELS
        or (unique[0].endswith("i") and any(u[-1] in ("A", "1", "I") for u in unique[1:]))
    )
    if needs_canonical_rank:
        unique = sorted(unique, key=lambda u: (_OUTLINE_KIND_RANK.get(u[-1], 9), unique.index(u)))
    order = {f: idx for idx, f in enumerate(unique)}
    for it, f in zip(blk.items, fams):
        it.indent = order[f]


def _nest_labelled_lists(blocks: list[Block]) -> list[Block]:
    """
    "(1) For Other Discovery. A subpoena may command:" followed by its own "(A) ... (B) ..."
    list (and any continuation across a column/page break such as "(ii) ... (C) ...") is one
    outline: nest each labelled fragment at its matching depth under the numbered outline.
    """
    out: list[Block] = []
    last_page: dict[int, int] = {}
    for blk in blocks:
        prev = out[-1] if out else None
        if (
            isinstance(blk, ListBlock)
            and isinstance(prev, ListBlock)
            and blk.items
            and prev.items
            and 0 <= blk.page - last_page.get(id(prev), prev.page) <= 1
            and any(it.number is not None and it.indent == 0 for it in prev.items)
            and all(it.number is None and item_has_own_label(it) for it in blk.items)
        ):
            if prev.items[-1].number is not None:
                base = prev.items[-1].indent + 1
            else:
                blk_fams = _label_families(blk.items)
                outer_idx = next((idx for idx, it in enumerate(blk.items) if it.indent == 0), 0)
                outer_fam = blk_fams[outer_idx] if blk_fams else None
                prev_unnumbered = [it for it in prev.items if it.number is None and item_has_own_label(it)]
                prev_fams = _label_families(prev_unnumbered) if prev_unnumbered else None
                matched_base = None
                if outer_fam and prev_fams:
                    for p_it, p_fam in zip(prev_unnumbered, prev_fams):
                        if p_fam == outer_fam:
                            matched_base = p_it.indent
                            break
                    if matched_base is None:
                        last_fam = prev_fams[-1]
                        if _OUTLINE_KIND_RANK.get(outer_fam[-1], 9) > _OUTLINE_KIND_RANK.get(last_fam[-1], 9):
                            matched_base = prev_unnumbered[-1].indent + 1
                base = matched_base if matched_base is not None else 1
            if base + max(it.indent for it in blk.items) <= 4:
                for it in blk.items:
                    it.indent = base + it.indent
                    it.ordered = False
                prev.items.extend(blk.items)
                last_page[id(prev)] = max(blk.page, last_page.get(id(prev), prev.page))
                continue
        out.append(blk)
        if isinstance(blk, ListBlock):
            last_page[id(blk)] = blk.page
    return out


_MULTILINE_PROSE_FIELD_RE = re.compile(
    r"\b(?:descri(?:be|ption)|explain|explanation|list|documents?|objects?|information|"
    r"additional|remarks?|comments?|reasons?|because|details?|specify|instructions?|"
    r"summary|notes?|follows|statement|narrative|message|feedback|grounds|facts|"
    r"circumstances|items|duties|qualifications|experience)\b",
    re.IGNORECASE,
)
_EMAIL_OR_WEB_ADDR_RE = re.compile(r"\b(?:e-?mail|web)\s+address(?:es)?\b", re.IGNORECASE)
_ORPHAN_LEADING_CLAUSE_PUNCT_RE = re.compile(r"^\s*[;,]\s+(?=[A-Za-z0-9(])")


def _normalize_form_field_type(label: str, field_type: str, *, source_field: bool = False) -> str:
    """
    Vision extraction sometimes tags wide single-line blanks ('Plaintiff', 'Defendant', 'To',
    'Place', 'Server's address') as `textarea`. Keep `textarea` only when the prompt genuinely
    calls for multi-line prose or a multi-part contact block, and infer specific 1-line types.
    """
    if source_field or field_type != "textarea":
        return field_type
    scrubbed = _EMAIL_OR_WEB_ADDR_RE.sub("", label or "")
    if _MULTILINE_PROSE_FIELD_RE.search(scrubbed):
        return "textarea"
    if re.search(r"\baddress(?:es)?\b", scrubbed, re.IGNORECASE) and len(scrubbed.split()) >= 5:
        return "textarea"
    return _infer_prompt_field_type(label)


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
    Converts degenerate form-layout grid boxes (e.g. AO 88's `Place: | Courtroom No.: / Date and Time:`,
    court-caption party boxes `Plaintiff / v. / Defendant | Civil Action No.`, or signature prompt grids
    `CLERK OF COURT | OR / Signature of Clerk | Attorney's signature`) with zero real data cells into
    proper `FormFieldBlock`s / `ParagraphBlock`s so compilers never emit layout-only 0-data tables.
    """
    out: list[Block] = []
    for blk in blocks:
        if not isinstance(blk, TableBlock) or not blk.rows or len(blk.rows) > 4:
            out.append(blk)
            continue
        raw_texts = [_cell_display_text(c) for r in blk.rows for c in r if _cell_display_text(c)]
        texts = [re.sub(r"[\s_]+$", "", t).strip() for t in raw_texts]
        texts = [t for t in texts if t]
        if not texts:
            continue
        def _strip_edge_braces(ln: str) -> str:
            s = ln.strip()
            while s and s[0] in "|│┃)":
                s = s[1:].lstrip()
            while s and (s[-1] in "|│┃" or (s[-1] == ")" and s.count(")") > s.count("("))):
                s = s[:-1].rstrip()
            return s

        line_tokens = [s for t in texts for ln in t.splitlines() if (s := _strip_edge_braces(ln))]
        norm_set = {
            re.sub(r"\(s\)$", "", ln.lower().rstrip(".:")).rstrip("s")
            for ln in line_tokens
        }
        caption_pair = next(
            (pair for pair in _CAPTION_PARTY_PAIRS if set(pair) <= norm_set),
            None,
        )
        is_colon_prompts = 1 <= len(texts) <= 12 and all(len(t) <= 60 and t.endswith(":") for t in texts)
        is_caption_grid = len(blk.rows) <= 5 and len(line_tokens) <= 8 and caption_pair is not None
        sig_sublines = [
            ln.strip()
            for t in texts
            for ln in t.splitlines()
            if ln.strip() and not re.match(r"^[\s_.\-]+$", ln.strip())
        ]
        is_sig_prompts = (
            len(blk.rows) <= 3
            and 1 <= len(sig_sublines) <= 8
            and any("signature" in s.lower() for s in sig_sublines)
            and all(
                len(s) <= 55
                and (
                    "signature" in s.lower()
                    or s.endswith(":")
                    or s.lower().rstrip(".:") in {"or", "and", "clerk of court", "by", "date"}
                )
                for s in sig_sublines
            )
        )
        if is_caption_grid and caption_pair is not None:
            p1_stem, p2_stem = caption_pair
            p1_lbl = next(
                (ln.rstrip(":").strip() for ln in line_tokens if ln.lower().startswith(p1_stem)),
                p1_stem.title(),
            )
            p2_lbl = next(
                (ln.rstrip(":").strip() for ln in line_tokens if ln.lower().startswith(p2_stem)),
                p2_stem.title(),
            )
            has_case_no = any(
                re.search(r"\b(?:civil\s+action|case|docket|file)\s+(?:no\.?|number)\b", ln, re.IGNORECASE)
                for ln in line_tokens
            )
            out.append(
                FormFieldBlock(
                    id=f"{blk.id}-pl",
                    page=blk.page,
                    field_name=p1_stem,
                    label=p1_lbl,
                    field_type="text",
                    source_field=False,
                )
            )
            out.append(ParagraphBlock(id=f"{blk.id}-v", page=blk.page, runs=[TextRun(text="v.")]))
            out.append(
                FormFieldBlock(
                    id=f"{blk.id}-def",
                    page=blk.page,
                    field_name=p2_stem,
                    label=p2_lbl,
                    field_type="text",
                    source_field=False,
                )
            )
            if has_case_no:
                case_lbl = next(
                    (
                        ln.rstrip(":").strip()
                        for ln in line_tokens
                        if re.search(r"\b(?:civil\s+action|case|docket|file)\s+(?:no\.?|number)\b", ln, re.IGNORECASE)
                    ),
                    "Civil Action No.",
                )
                case_slug = re.sub(r"[^a-z0-9]+", "_", case_lbl.lower()).strip("_") or "civil_action_no"
                out.append(
                    FormFieldBlock(
                        id=f"{blk.id}-case",
                        page=blk.page,
                        field_name=case_slug,
                        label=case_lbl,
                        field_type="text",
                        source_field=False,
                    )
                )
            continue
        if is_colon_prompts or is_sig_prompts:
            emit_items = sig_sublines if (is_sig_prompts and not is_colon_prompts) else texts
            for idx, txt in enumerate(emit_items, start=1):
                clean_lbl = txt.rstrip(":").strip()
                if not clean_lbl:
                    continue
                if clean_lbl.lower() in {"or", "and", "clerk of court"}:
                    is_italic = clean_lbl.lower() == "clerk of court"
                    out.append(
                        ParagraphBlock(
                            id=f"{blk.id}-p{idx}",
                            page=blk.page,
                            runs=[TextRun(text=clean_lbl, italic=is_italic)],
                        )
                    )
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


def _split_runs_by_newline(runs: list[TextRun]) -> list[list[TextRun]]:
    lines: list[list[TextRun]] = [[]]
    for run in runs:
        txt = run.text or ""
        if run.math_latex or "\n" not in txt:
            lines[-1].append(run)
            continue
        parts = txt.split("\n")
        for idx, part in enumerate(parts):
            if idx > 0:
                lines.append([])
            fn = run.footnote_text if idx == len(parts) - 1 else None
            if part or fn:
                lines[-1].append(run.model_copy(update={"text": part, "footnote_text": fn}))
    return [ln for ln in lines if any((r.text or "").strip() or r.math_latex or r.footnote_text for r in ln)]


def _line_has_outline_label(runs: list[TextRun]) -> bool:
    first = next((r for r in runs if (r.text or "").strip() or r.math_latex), None)
    if first is None or first.math_latex or first.code:
        return False
    m = _LABEL_TOKEN_RE.match(_runs_text(runs))
    if not m:
        return False
    wrap = m.group("o") + m.group("c")
    if wrap not in ("()", "[]", ".", ")"):
        return False
    v = m.group("v")
    if v.isdigit():
        return True
    if len(v) == 1:
        # Avoid splitting "A. Smith" initials unless wrapped in parens/brackets
        return wrap in ("()", "[]", ")") or v.islower()
    return bool(_ROMAN_RE.match(v.lower()))


_EXPLICIT_BULLET_LINE_RE = re.compile(r"^\s*[•▪◦‣●►▶➢➤⁃∙]\s+\S")


def _line_has_explicit_bullet(runs: list[TextRun]) -> bool:
    first = next((r for r in runs if (r.text or "").strip() or r.math_latex), None)
    if first is None or first.math_latex or first.code:
        return False
    return bool(_EXPLICIT_BULLET_LINE_RE.match(_runs_text(runs)))


def _split_outline_paragraphs(blocks: list[Block]) -> list[Block]:
    """
    Splits multi-line statutory/academic outline paragraphs (`(1) ...\\n(A) ...\\n(i) ...`)
    and multi-line bulleted paragraphs (`• ...\\n• ...`) into real `ListBlock`s so compilers
    emit semantic `<L>`/`<LI>`/`<Lbl>`/`<LBody>` tags with true visual hanging indents.
    """
    out: list[Block] = []
    for idx, blk in enumerate(blocks):
        if not isinstance(blk, ParagraphBlock) or "\n" not in _runs_text(blk.runs):
            out.append(blk)
            continue
        line_runs_list = _split_runs_by_newline(blk.runs)
        if len(line_runs_list) < 2:
            out.append(blk)
            continue
        bullet_flags = [_line_has_explicit_bullet(lr) for lr in line_runs_list]
        bullet_count = sum(1 for f in bullet_flags if f)
        if bullet_count >= 2:
            first_b_idx = bullet_flags.index(True)
            if first_b_idx > 0:
                pre_runs_b: list[TextRun] = []
                for lr in line_runs_list[:first_b_idx]:
                    if pre_runs_b:
                        pre_runs_b.append(TextRun(text=" "))
                    pre_runs_b.extend(lr)
                out.append(ParagraphBlock(id=f"{blk.id}-bpre", page=blk.page, runs=pre_runs_b))
            b_items: list[ListItem] = []
            for lr, is_bul in zip(line_runs_list[first_b_idx:], bullet_flags[first_b_idx:]):
                if is_bul or not b_items:
                    b_items.append(ListItem(indent=0, ordered=False, runs=list(lr)))
                else:
                    _append_runs(b_items[-1], lr)
            if b_items:
                out.append(ListBlock(id=f"{blk.id}-blst", page=blk.page, ordered=False, items=b_items))
            continue
        flags = [_line_has_outline_label(lr) for lr in line_runs_list]
        labelled_count = sum(1 for f in flags if f)
        prev_was_list = bool(out and isinstance(out[-1], ListBlock))
        first_txt = _runs_text(line_runs_list[0]).lstrip()
        is_cont_into_outline = (
            labelled_count == 1
            and not flags[0]
            and prev_was_list
            and bool(first_txt)
            and first_txt[0].islower()
        )
        if labelled_count < 2 and not is_cont_into_outline:
            out.append(blk)
            continue

        first_lbl_idx = flags.index(True)
        if first_lbl_idx > 0:
            pre_runs: list[TextRun] = []
            for lr in line_runs_list[:first_lbl_idx]:
                if pre_runs:
                    pre_runs.append(TextRun(text=" "))
                pre_runs.extend(lr)
            out.append(ParagraphBlock(id=f"{blk.id}-pre", page=blk.page, runs=pre_runs))

        items: list[ListItem] = []
        for lr, is_lbl in zip(line_runs_list[first_lbl_idx:], flags[first_lbl_idx:]):
            if is_lbl or not items:
                items.append(ListItem(indent=0, ordered=True, runs=list(lr)))
            else:
                _append_runs(items[-1], lr)
        if items:
            out.append(ListBlock(id=f"{blk.id}-lst", page=blk.page, ordered=True, items=items))

    # Second pass: group consecutive single-paragraph outline items (`<p>(A) ...</p>`, `<p>(B) ...</p>`,
    # `<p>(i) ...</p>`) into `ListBlock`s when Gemini emits each clause as its own `ParagraphBlock`.
    grouped: list[Block] = []
    idx = 0
    while idx < len(out):
        blk = out[idx]
        if (
            isinstance(blk, ParagraphBlock)
            and "___" not in _runs_text(blk.runs)
            and _line_has_explicit_bullet(blk.runs)
        ):
            b_end = idx + 1
            while b_end < len(out):
                nb = out[b_end]
                if (
                    isinstance(nb, ParagraphBlock)
                    and 0 <= nb.page - out[b_end - 1].page <= 1
                    and "___" not in _runs_text(nb.runs)
                    and _line_has_explicit_bullet(nb.runs)
                ):
                    b_end += 1
                else:
                    break
            prev_blk_b = grouped[-1] if grouped else None
            nxt_blk_b = out[b_end] if b_end < len(out) else None
            adj_unordered_list = (
                isinstance(prev_blk_b, ListBlock)
                and not prev_blk_b.ordered
                and 0 <= blk.page - prev_blk_b.page <= 1
            ) or (
                isinstance(nxt_blk_b, ListBlock)
                and not nxt_blk_b.ordered
                and 0 <= nxt_blk_b.page - out[b_end - 1].page <= 1
            )
            if (b_end - idx) >= 2 or adj_unordered_list:
                b_grp_items = [
                    ListItem(indent=0, ordered=False, runs=list(out[k].runs))
                    for k in range(idx, b_end)  # type: ignore[union-attr]
                ]
                grouped.append(
                    ListBlock(id=f"{blk.id}-bulgrp", page=blk.page, ordered=False, items=b_grp_items)
                )
                idx = b_end
                continue
        if (
            isinstance(blk, ParagraphBlock)
            and "___" not in _runs_text(blk.runs)
            and _line_has_outline_label(blk.runs)
            and not _PAREN_NUM_OUTLINE_RE.match(_runs_text(blk.runs))
        ):
            run_end = idx + 1
            while run_end < len(out):
                nb = out[run_end]
                if (
                    isinstance(nb, ParagraphBlock)
                    and 0 <= nb.page - out[run_end - 1].page <= 1
                    and "___" not in _runs_text(nb.runs)
                    and _line_has_outline_label(nb.runs)
                    and not _PAREN_NUM_OUTLINE_RE.match(_runs_text(nb.runs))
                ):
                    run_end += 1
                else:
                    break
            prev_blk = grouped[-1] if grouped else None
            follows_outline_parent = isinstance(prev_blk, ListBlock) or (
                isinstance(prev_blk, (ParagraphBlock, HeadingBlock))
                and bool(
                    _PAREN_NUM_OUTLINE_RE.match(
                        prev_blk.text if isinstance(prev_blk, HeadingBlock) else _runs_text(prev_blk.runs)
                    )
                )
            )
            if (run_end - idx) >= 2 or follows_outline_parent:
                grp_items = [
                    ListItem(indent=0, ordered=True, runs=list(out[k].runs))
                    for k in range(idx, run_end)  # type: ignore[union-attr]
                ]
                grouped.append(
                    ListBlock(id=f"{blk.id}-olgrp", page=blk.page, ordered=True, items=grp_items)
                )
                idx = run_end
                continue
        grouped.append(blk)
        idx += 1
    return grouped


def _promote_standalone_form_colon_prompts(blocks: list[Block]) -> list[Block]:
    """
    On pages that already contain form fields:
      1. Splits colon-joined multi-prompt rows or merged `FormFieldBlock` labels (e.g.
         `Place: \\tDate and Time:` or `Server's signature: Printed name and title: Server's address`)
         into standalone `FormFieldBlock`s.
      2. Promotes standalone colon-terminated form prompts (e.g. `Date:`, `To:`, `Additional
         information regarding attempted service, etc.:`) that are NOT introducing a list, table,
         quote, or existing field into `FormFieldBlock`s so every prompt gets an interactive control.
    """
    form_pages = {b.page for b in blocks if isinstance(b, FormFieldBlock) and not b.source_field}
    if not form_pages:
        return blocks
    out: list[Block] = []
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        if (
            isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and not blk.hide_label
            and blk.field_type not in ("checkbox", "radio", "select")
            and not blk.options
        ):
            ff_segs = parse_colon_joined_form_prompts(blk.label)
            if ff_segs:
                for k, seg in enumerate(ff_segs, start=1):
                    slug_mp = re.sub(r"[^a-z0-9]+", "_", seg.lower()).strip("_")[:36] or f"{blk.id}_{k}"
                    out.append(
                        FormFieldBlock(
                            id=f"{blk.id}-mp{k}",
                            page=blk.page,
                            field_name=slug_mp,
                            label=seg,
                            field_type=_infer_prompt_field_type(seg),  # type: ignore[arg-type]
                            required=blk.required,
                            source_field=False,
                        )
                    )
                i += 1
                continue

        if (
            isinstance(blk, ParagraphBlock)
            and blk.page in form_pages
            and not any(r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs)
        ):
            raw = re.sub(r"\s+", " ", _runs_text(blk.runs)).strip()
            clean_no_blank = re.sub(r"\s*_{3,}\s*", " ", raw)
            clean_no_blank = re.sub(r"\s+,", ",", clean_no_blank)
            clean_no_blank = re.sub(r"\s{2,}", " ", clean_no_blank).strip()
            mp_segs = parse_colon_joined_form_prompts(clean_no_blank)
            if mp_segs:
                for k, seg in enumerate(mp_segs, start=1):
                    slug_mp = re.sub(r"[^a-z0-9]+", "_", seg.lower()).strip("_")[:36] or f"{blk.id}_{k}"
                    out.append(
                        FormFieldBlock(
                            id=f"{blk.id}-mp{k}",
                            page=blk.page,
                            field_name=slug_mp,
                            label=seg,
                            field_type=_infer_prompt_field_type(seg),  # type: ignore[arg-type]
                            source_field=False,
                        )
                    )
                i += 1
                continue
            nxt = blocks[i + 1] if i + 1 < len(blocks) else None
            nxt_vis = next(
                (b for b in blocks[i + 1 :] if not (isinstance(b, FormFieldBlock) and b.source_field)),
                None,
            )
            nxt_is_structured = isinstance(
                nxt_vis, (ListBlock, TableBlock, FormFieldBlock, QuoteBlock, CodeBlock)
            ) and nxt_vis.page == blk.page
            lbl = clean_no_blank.rstrip(":").strip() if clean_no_blank.endswith(":") else ""
            low_lbl = lbl.lower()
            scrub_lbl = _EMAIL_OR_WEB_ADDR_RE.sub("", lbl)
            looks_like_form_prompt = bool(lbl) and (
                low_lbl in {"to", "date", "place", "address", "signature", "phone", "email", "name", "title"}
                or bool(_MULTILINE_PROSE_FIELD_RE.search(scrub_lbl))
                or ("address" in scrub_lbl.lower() and len(lbl.split()) >= 5)
            )
            if (
                clean_no_blank.endswith(":")
                and 2 <= len(clean_no_blank) <= 220
                and not nxt_is_structured
                and looks_like_form_prompt
            ):
                # Merge an immediately following parenthetical sub-caption like `(Name of person...)`
                if (
                    nxt is not None
                    and isinstance(nxt, ParagraphBlock)
                    and nxt.page == blk.page
                    and not any(r.math_latex or r.footnote_text or r.href for r in nxt.runs)
                ):
                    nxt_raw = _runs_text(nxt.runs).strip()
                    if nxt_raw.startswith("(") and nxt_raw.endswith(")") and 4 <= len(nxt_raw) <= 90:
                        lbl = f"{lbl} {nxt_raw}"
                        i += 1
                ftype = (
                    "textarea"
                    if _normalize_form_field_type(lbl, "textarea") == "textarea"
                    else _infer_prompt_field_type(lbl)
                )
                slug = re.sub(r"[^a-z0-9]+", "_", lbl.lower()).strip("_")[:36] or blk.id
                out.append(
                    FormFieldBlock(
                        id=f"{blk.id}-ff",
                        page=blk.page,
                        field_name=slug,
                        label=lbl,
                        field_type=ftype,  # type: ignore[arg-type]
                        source_field=False,
                    )
                )
                i += 1
                continue
        out.append(blk)
        i += 1
    return out


_CHECKBOX_GLYPH_CHARS = "☐☑☒□■❏❐❑❒\U0001f5f3\U0001f5f4\U0001f5f5\U0001f5f6\U0001f5f7\U0001f5f8\U0001f5f9"
_LEADING_CHECKBOX_PARA_RE = re.compile(rf"^\s*([{_CHECKBOX_GLYPH_CHARS}])\s+(.+)$", re.DOTALL)
_LEADING_CHECKBOX_LABEL_RE = re.compile(rf"^\s*[{_CHECKBOX_GLYPH_CHARS}✓✔]+\s*")
_SYNTHETIC_CONT_LABEL_RE = re.compile(
    r"\b(?:continued|cont\.?|line\s*\d+|part\s*\d+)\b", re.IGNORECASE
)
_DANGLING_INLINE_PROMPT_RE = re.compile(
    r"(?:[$€£¥]|(?:\bon\s*)?\(date\)|\bamount\s+of\s*[$€£¥]?|\brepresenting\s*\([^)]+\))\s*\Z",
    re.IGNORECASE,
)


def _relocate_misplaced_proof_of_service_dates(blocks: list[Block]) -> list[Block]:
    """
    Ensures duplicate `on (date)` fields on Proof-of-Service pages never end up attached below
    `I returned the subpoena unexecuted because` (which has no `on (date)` field), moving any
    misplaced `on (date)` block back to `I received this subpoena...` or `I served the subpoena...`.
    """
    out = list(blocks)
    pages = sorted({b.page for b in out if b.page >= 1})
    for pg in pages:
        recv_idx: int | None = None
        served_end_idx: int | None = None
        unexec_end_idx: int | None = None
        for idx, b in enumerate(out):
            if b.page != pg or (isinstance(b, FormFieldBlock) and b.source_field):
                continue
            t_key = _label_key(
                b.label if isinstance(b, FormFieldBlock) else (_runs_text(b.runs) if isinstance(b, ParagraphBlock) else "")
            )
            if recv_idx is None and t_key.startswith("i received this subpoena for"):
                recv_idx = idx
            elif t_key.startswith("i served the subpoena"):
                served_end_idx = idx
                if (
                    idx + 1 < len(out)
                    and out[idx + 1].page == pg
                    and isinstance(out[idx + 1], FormFieldBlock)
                    and not out[idx + 1].source_field
                    and out[idx + 1].hide_label
                ):
                    served_end_idx = idx + 1
            elif t_key.startswith("i returned the subpoena unexecuted"):
                unexec_end_idx = idx
                if (
                    idx + 1 < len(out)
                    and out[idx + 1].page == pg
                    and isinstance(out[idx + 1], FormFieldBlock)
                    and not out[idx + 1].source_field
                    and out[idx + 1].hide_label
                ):
                    unexec_end_idx = idx + 1

        if unexec_end_idx is None or unexec_end_idx + 1 >= len(out):
            continue
        cand = out[unexec_end_idx + 1]
        if cand.page != pg:
            continue
        is_on_date_ff = (
            isinstance(cand, FormFieldBlock)
            and not cand.source_field
            and _label_key(cand.label) in {"on (date)", "on date"}
        )
        is_on_date_p = (
            isinstance(cand, ParagraphBlock)
            and bool(
                re.match(
                    r"^\s*on\s*\(date\)\s*(?:_{2,})?\s*(?:;\s*or)?\s*\.?\s*$",
                    _runs_text(cand.runs),
                    re.IGNORECASE,
                )
            )
        )
        if not (is_on_date_ff or is_on_date_p):
            continue

        popped = out.pop(unexec_end_idx + 1)

        def _has_on_date_at(idx_anchor: int) -> bool:
            ab = out[idx_anchor]
            atxt = ab.label if isinstance(ab, FormFieldBlock) else (_runs_text(ab.runs) if isinstance(ab, ParagraphBlock) else "")
            if re.search(r"\bon\s*\(?date\)?", atxt, re.IGNORECASE):
                return True
            if idx_anchor + 1 < len(out) and out[idx_anchor + 1].page == pg:
                nb = out[idx_anchor + 1]
                ntxt = nb.label if isinstance(nb, FormFieldBlock) else (_runs_text(nb.runs) if isinstance(nb, ParagraphBlock) else "")
                if _label_key(ntxt).startswith("on (date)") or _label_key(ntxt) == "on date":
                    return True
            return False

        if recv_idx is not None and not _has_on_date_at(recv_idx):
            r_blk = out[recv_idx]
            if isinstance(r_blk, ParagraphBlock):
                r_txt = _runs_text(r_blk.runs).rstrip(" .")
                sfx = " on (date) ______ ." if "___" in r_txt else " ______ on (date) ______ ."
                new_runs = list(r_blk.runs)
                if new_runs and (new_runs[-1].text or "").rstrip().endswith("."):
                    new_runs[-1] = new_runs[-1].model_copy(
                        update={"text": (new_runs[-1].text or "").rstrip().rstrip(".")}
                    )
                new_runs.append(TextRun(text=sfx))
                out[recv_idx] = r_blk.model_copy(update={"runs": new_runs})
            else:
                ins = (
                    popped
                    if isinstance(popped, FormFieldBlock)
                    else FormFieldBlock(
                        id=f"{r_blk.id}-ondate",
                        page=pg,
                        field_name="date_received",
                        label="on (date)",
                        field_type="date",
                    )
                )
                out.insert(recv_idx + 1, ins)
        elif served_end_idx is not None and not _has_on_date_at(served_end_idx):
            if isinstance(popped, ParagraphBlock) and "___" not in _runs_text(popped.runs):
                raw_pop = _runs_text(popped.runs).strip()
                repl_txt = "on (date) ______ ; or" if "or" in raw_pop.lower() else "on (date) ______"
                popped = popped.model_copy(update={"runs": [TextRun(text=repl_txt)]})
            out.insert(served_end_idx + 1, popped)
    return out


def _merge_continuation_and_inline_fields(blocks: list[Block]) -> list[Block]:
    """
    1. Collapses consecutive continuation fields (`served details continued`, back-to-back
       `hide_label=True` blank lines under one prompt) into ONE `textarea` field.
    2. Drops pure ruled-line `ParagraphBlock`s (`______`, `______ ______` with zero letters/digits),
       upgrading an immediately preceding `text` `FormFieldBlock` on the same page to `textarea`,
       and strips leading `______ ` continuation rules before `on (date) ______ ; or` after a `textarea`.
    3. Rejoins mid-sentence inline blanks (`My fees are $` + synthetic `FormFieldBlock` +
       `for travel and $`...) back into one flowing `ParagraphBlock` with `______` inline blanks,
       and relocates any `on (date)` orphaned below `I returned the subpoena unexecuted because`.
    """
    blocks = _relocate_misplaced_proof_of_service_dates(blocks)
    out: list[Block] = []
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        # Case 0: Pure ruled-line paragraph (`______` / `______\n______`) or leading `______ ` after textarea
        if isinstance(blk, ParagraphBlock) and not any(
            r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs
        ):
            raw_p = _runs_text(blk.runs)
            if "_" in raw_p and not re.search(r"[A-Za-z0-9]", raw_p) and re.match(r"^[\s_.,;:()\-]+$", raw_p):
                if "___" in raw_p:
                    for prev_b in reversed(out):
                        if isinstance(prev_b, FormFieldBlock) and prev_b.source_field:
                            continue
                        if (
                            isinstance(prev_b, FormFieldBlock)
                            and prev_b.page == blk.page
                            and prev_b.field_type == "text"
                        ):
                            prev_b.field_type = "textarea"
                        break
                i += 1
                continue
            prev_vis = next(
                (b for b in reversed(out) if not (isinstance(b, FormFieldBlock) and b.source_field)),
                None,
            )
            if (
                isinstance(prev_vis, FormFieldBlock)
                and prev_vis.page == blk.page
                and prev_vis.field_type == "textarea"
            ):
                m_lead_rule = re.match(r"^\s*(?:_{3,}\s+)+(?=[A-Za-z(])", raw_p)
                if m_lead_rule:
                    blk = blk.model_copy(update={"runs": _strip_leading_chars(blk.runs, m_lead_rule.end())})

        # Case A0: `I received this subpoena for (name of individual...)` ParagraphBlock + `FormFieldBlock("on (date)")`
        if (
            out
            and isinstance(out[-1], ParagraphBlock)
            and isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and blk.page == out[-1].page
            and _label_key(blk.label) in {"on (date)", "on date"}
        ):
            prev_p = out[-1]
            prev_txt = _runs_text(prev_p.runs).rstrip()
            if re.search(r"\bI\s+received\s+this\s+subpoena\s+for\b", prev_txt, re.IGNORECASE) and not re.search(
                r"\bon\s*\(?date\)?", prev_txt, re.IGNORECASE
            ):
                sfx = " on (date) ______" if prev_txt.endswith("_") or "___" in prev_txt else " ______ on (date) ______"
                prev_p.runs.append(TextRun(text=sfx))
                i += 1
                continue

        # Case A: Rejoin mid-sentence `$` / `on (date)` inline blank chopped into FormFieldBlock
        if (
            out
            and isinstance(out[-1], ParagraphBlock)
            and isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and blk.page == out[-1].page
            and blk.field_type in ("text", "number", "date")
            and (blk.hide_label or _SYNTHETIC_CONT_LABEL_RE.search(blk.label) or len(blk.label.split()) <= 3)
        ):
            prev_p = out[-1]
            prev_txt = _runs_text(prev_p.runs)
            if _DANGLING_INLINE_PROMPT_RE.search(prev_txt.rstrip()):
                sep = "" if prev_txt.endswith(" ") else " "
                if prev_p.runs:
                    prev_p.runs[-1] = prev_p.runs[-1].model_copy(
                        update={"text": (prev_p.runs[-1].text or "") + f"{sep}______"}
                    )
                else:
                    prev_p.runs.append(TextRun(text="______"))
                i += 1
                # Also absorb immediately following mid-sentence continuation paragraph (`for travel and $`)
                if i < len(blocks) and isinstance(blocks[i], ParagraphBlock) and blocks[i].page == prev_p.page:
                    nxt_p = blocks[i]
                    nxt_txt = _runs_text(nxt_p.runs).lstrip()
                    if nxt_txt and (nxt_txt[0].islower() or nxt_txt[0] in ",;."):
                        lead_sp = "" if nxt_txt[0] in ",;." else " "
                        prev_p.runs.append(TextRun(text=lead_sp))
                        prev_p.runs.extend(nxt_p.runs)
                        i += 1
                continue

        # Case B: Collapse consecutive continuation blank lines under one prompt into 1 textarea
        # (never swallow a distinct named field like `request_date` + `record_description`).
        if (
            out
            and isinstance(out[-1], FormFieldBlock)
            and not out[-1].source_field
            and out[-1].field_type in ("text", "textarea")
            and isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and blk.page == out[-1].page
            and blk.field_type in ("text", "textarea")
            and (blk.hide_label or _SYNTHETIC_CONT_LABEL_RE.search(blk.label))
        ):
            # The compiler shortens colliding names and appends numeric suffixes.
            # Those siblings are independent answers even when labels are hidden.
            continuation = re.fullmatch(
                r"(?:details?|reason|blank|field|text|input|response|answer|explanation|line)(?:\s*\d+)?",
                blk.label.strip(), re.I,
            ) or _SYNTHETIC_CONT_LABEL_RE.search(blk.label)
            if continuation and not (blk.required or blk.value or blk.options):
                out[-1].field_type = "textarea"
                i += 1
                continue

        out.append(blk)
        i += 1
    return out


def _convert_ballot_box_paragraphs(blocks: list[Block]) -> list[Block]:
    """
    Converts paragraphs starting with Wingdings/Unicode ballot squares (`■`, `□`, `☐`, `☑`, `☒`)
    into real interactive `FormFieldBlock(field_type='checkbox')` blocks (plus follow-up blank fields
    when the statement contains `____` fill-in blanks) so screen readers never read 'black square'.
    """
    out: list[Block] = []
    for blk in blocks:
        if not isinstance(blk, ParagraphBlock) or any(
            r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs
        ):
            out.append(blk)
            continue
        raw = _runs_text(blk.runs)
        m = _LEADING_CHECKBOX_PARA_RE.match(raw)
        if not m:
            out.append(blk)
            continue
        glyph, rest = m.group(1), re.sub(r"\s+", " ", m.group(2)).strip()
        parts = re.split(r"_{3,}", rest)
        first_lbl = parts[0].strip().rstrip(":").strip()
        if not first_lbl:
            out.append(blk)
            continue
        slug_base = re.sub(r"[^a-z0-9]+", "_", first_lbl.lower()).strip("_")[:36] or blk.id
        out.append(
            FormFieldBlock(
                id=f"{blk.id}-chk",
                page=blk.page,
                field_name=f"{slug_base}_chk",
                label=first_lbl,
                field_type="checkbox",
                value="yes" if glyph in ("☑", "☒") else None,
            )
        )
        if len(parts) >= 2:
            low_first = first_lbl.lower()
            follow_lbl = (
                "Reason (if selected)"
                if ("because" in low_first or "reason" in low_first)
                else "Details (if selected)"
            )
            follow_type = "textarea" if _MULTILINE_PROSE_FIELD_RE.search(first_lbl) else "text"
            out.append(
                FormFieldBlock(
                    id=f"{blk.id}-det",
                    page=blk.page,
                    field_name=f"{slug_base}_details",
                    label=follow_lbl,
                    field_type=follow_type,  # type: ignore[arg-type]
                    hide_label=True,
                )
            )
            for k, seg in enumerate(parts[1:-1], start=1):
                seg_lbl = seg.strip(" ,.;:").strip()
                if seg_lbl:
                    seg_slug = re.sub(r"[^a-z0-9]+", "_", seg_lbl.lower()).strip("_")[:32] or f"sub_{k}"
                    out.append(
                        FormFieldBlock(
                            id=f"{blk.id}-sub{k}",
                            page=blk.page,
                            field_name=f"{slug_base}_{seg_slug}",
                            label=seg_lbl,
                            field_type=_infer_prompt_field_type(seg_lbl),  # type: ignore[arg-type]
                        )
                    )
            rem = parts[-1].strip(" ,.:;").strip()
            if rem:
                out.append(ParagraphBlock(id=f"{blk.id}-rem", page=blk.page, runs=[TextRun(text=rem)]))
    return out


_CAPTION_PARTY_PAIRS: tuple[tuple[str, str], ...] = (
    ("plaintiff", "defendant"),
    ("petitioner", "respondent"),
    ("appellant", "appellee"),
)
_CAPTION_PARTY_WORDS: frozenset[str] = frozenset(w for pair in _CAPTION_PARTY_PAIRS for w in pair)
_CAPTION_TOKEN_RE = re.compile(
    r"\b(?:plaintiff(?:\(s\)|s)?|defendant(?:\(s\)|s)?|"
    r"petitioner(?:\(s\)|s)?|respondent(?:\(s\)|s)?|"
    r"appellant(?:\(s\)|s)?|appellee(?:\(s\)|s)?|"
    r"civil\s+action\s+(?:no\.?|number)|case\s+(?:no\.?|number)|"
    r"docket\s+(?:no\.?|number)|file\s+(?:no\.?|number)|"
    r"vs?\.?)(?=\s|$|[)|,:;._])",
    re.IGNORECASE,
)
_CAPTION_PREFIX_PROSE_END_RE = re.compile(
    r"\b(?:the|a|an|by|to|for|of|on|in|at|as|against|between|from|with|and|or|is|are|was|were)\s*$",
    re.IGNORECASE,
)
_CASE_NO_STANDALONE_RE = re.compile(
    r"^\s*(?P<lbl>(?:Civil\s+Action|Case|Docket|File)\s+(?:No\.?|Number))\s*:?\s*(?:_{2,})?\s*$",
    re.IGNORECASE,
)
_UNDERLINE_FIELD_CAPTION_RE = re.compile(
    r"^(?:signature\b.*|.*\bsignature|printed\s+name(?:\s+and\s+title)?|name\s+and\s+title|"
    r"(?:[a-z]+['’]s)\s+(?:signature|name|title|address|phone|telephone|e-?mail)|"
    r"street\s+address|city,\s*state.*)$",
    re.IGNORECASE,
)
_SIG_WORD_RE = re.compile(r"\bsignature\b", re.IGNORECASE)
_DUAL_SIG_PROSE_REJECT_RE = re.compile(
    r"\b(?:is|are|was|were|must|shall|should|may|will|can|cannot|required|please|provide|"
    r"before|after|submit|submitting|below|above|hereby|if|when|where|that|which|both|either)\b",
    re.IGNORECASE,
)
_PAREN_NUM_OUTLINE_RE = re.compile(r"^\s*\((\d{1,2})\)\s+(\S.*)$", re.DOTALL)


def _split_dual_signature_label(text: str) -> tuple[str, str] | None:
    """
    Splits two side-by-side signature captions that Vision merged into one `FormFieldBlock` or
    `ParagraphBlock` (e.g. `Signature of Clerk or Deputy Clerk Attorney's signature`,
    `Employee Signature Supervisor Signature`, `Student Signature Parent/Guardian Signature`,
    `Signature of Witness Signature of Notary Public`), while rejecting single signature prompts
    and prose sentences.
    """
    clean = re.sub(r"\s+", " ", (text or "")).strip().rstrip(":").strip()
    if not clean or len(clean) > 105 or clean.endswith((".", "?", "!", ";")):
        return None
    if _DUAL_SIG_PROSE_REJECT_RE.search(clean):
        return None
    sig_hits = list(_SIG_WORD_RE.finditer(clean))
    if len(sig_hits) != 2:
        return None

    first_m, second_m = sig_hits[0], sig_hits[1]
    left = ""
    right = ""
    after_first = clean[first_m.end() :].lstrip()

    if not re.match(r"^of\b", after_first, re.IGNORECASE):
        # Case 1: `X Signature [OR|/|;|,] Y Signature`
        left = clean[: first_m.end()].strip(" /|;,-")
        right = re.sub(r"^(?:OR\b|[/|;,])\s*", "", after_first).strip(" /|;,-")
    else:
        # Case 2: First label is `Signature of ...`
        between = clean[first_m.end() : second_m.start()]
        if (
            not between.strip()
            or re.search(r"(?:\bOR\b|[/|;,])\s*$", between)
            or re.match(r"^\s*of\b", clean[second_m.end() :], re.IGNORECASE)
        ):
            left = re.sub(r"(?:\bOR\b|[/|;,])\s*$", "", clean[: second_m.start()]).strip()
            right = clean[second_m.start() :].strip()
        else:
            m_sep = re.search(r"\s+(?:OR|[/|;])\s+", between)
            if m_sep:
                split_at = first_m.end() + m_sep.start()
                left = clean[:split_at].strip()
                right = clean[first_m.end() + m_sep.end() :].strip()
            else:
                m_poss = re.search(
                    r"(?P<rhs>[A-Z][A-Za-z/'’-]*['’]s(?:\s+(?:or|and)\s+[A-Z][A-Za-z/'’-]*['’]s)?\s+[Ss]ignature)\s*$",
                    clean[first_m.end() :],
                )
                if m_poss:
                    split_at = first_m.end() + m_poss.start("rhs")
                    left = re.sub(r"(?:\bOR\b|[/|;,])\s*$", "", clean[:split_at]).strip()
                    right = m_poss.group("rhs").strip()

    if not left or not right:
        return None
    if not (6 <= len(left) <= 65 and 6 <= len(right) <= 65):
        return None
    if not (re.match(r"^[A-Za-z]", left) and re.match(r"^[A-Za-z]", right)):
        return None
    if not (_SIG_WORD_RE.search(left) and _SIG_WORD_RE.search(right)):
        return None
    return left, right


def _extract_legal_party_caption_blocks(
    blk: ParagraphBlock,
    make_ff: Callable[[str, int, str], FormFieldBlock],
) -> list[Block] | None:
    """
    Detects standalone OR prefix-glued legal party-versus captions on form pages
    (e.g. `Plaintiff(s) v. Civil Action No. Defendant(s)`,
    `__________ District of __________ v. Plaintiff Civil Action No. Defendant`,
    `Petitioner v. Respondent Case No.`) and emits the preserved header prefix (if any)
    followed by cleanly ordered `FormFieldBlock`s + `v.` separator.
    """
    raw = _runs_text(blk.runs)
    if not raw.strip():
        return None

    for m in _CAPTION_TOKEN_RE.finditer(raw):
        prefix = raw[: m.start()]
        tail = raw[m.start() :]
        prefix_clean = re.sub(r"[\s)|]+$", "", prefix)
        has_prefix = bool(re.search(r"[A-Za-z0-9_]", prefix_clean))
        if has_prefix:
            # A glued prefix MUST end on a clear layout boundary (fill-in blank, newline,
            # or closing paren brace), never mid-sentence prose ("served on the Plaintiff...").
            if not (
                prefix.rstrip().endswith(("___", ")"))
                or prefix.rstrip(" \t").endswith("\n")
            ):
                continue
            if _CAPTION_PREFIX_PROSE_END_RE.search(prefix_clean):
                continue

        toks = [tm.group(0).strip() for tm in _CAPTION_TOKEN_RE.finditer(tail)]
        if not toks:
            continue
        rem = _CAPTION_TOKEN_RE.sub("", tail)
        if re.search(r"[a-z0-9]", rem, re.IGNORECASE):
            continue

        stems = {
            re.sub(r"\(s\)$", "", t.lower().rstrip(".:")).rstrip("s")
            for t in toks
        }
        has_vs = any(re.match(r"^vs?\.?$", t, re.IGNORECASE) for t in toks)
        case_tok = next(
            (
                re.sub(r"\s+", " ", t).strip().rstrip(":")
                for t in toks
                if re.match(r"^(?:civil\s+action|case|docket|file)\s+", t, re.IGNORECASE)
            ),
            None,
        )
        matched_pair = next((p for p in _CAPTION_PARTY_PAIRS if set(p) <= stems), None)
        single_party = next((w for w in _CAPTION_PARTY_WORDS if w in stems), None)

        if matched_pair is None:
            if case_tok is None or (single_party is None and (has_prefix or not has_vs)):
                continue

        emitted: list[Block] = []
        if has_prefix:
            pfx_runs = _take_leading_chars(blk.runs, m.start())
            while pfx_runs and re.match(r"^[\s)|]+$", pfx_runs[-1].text or ""):
                pfx_runs.pop()
            if pfx_runs and pfx_runs[-1].text:
                tail_t = pfx_runs[-1].text.rstrip()
                while tail_t and (tail_t[-1] == "|" or (tail_t[-1] == ")" and tail_t.count(")") > tail_t.count("("))):
                    tail_t = tail_t[:-1].rstrip()
                pfx_runs[-1] = pfx_runs[-1].model_copy(update={"text": tail_t})
            if pfx_runs and _runs_text(pfx_runs).strip():
                emitted.append(ParagraphBlock(id=f"{blk.id}-hdr", page=blk.page, runs=pfx_runs))

        def _printed_party(stem: str) -> str:
            for t in toks:
                if t.lower().startswith(stem):
                    base = t.strip().rstrip(".:")
                    return base[0].upper() + base[1:] if base else stem.title()
            return stem.title()

        if matched_pair is not None:
            p1_stem, p2_stem = matched_pair
            emitted.append(make_ff(f"{blk.id}-pl", blk.page, _printed_party(p1_stem)))
            emitted.append(ParagraphBlock(id=f"{blk.id}-v", page=blk.page, runs=[TextRun(text="v.")]))
            emitted.append(make_ff(f"{blk.id}-def", blk.page, _printed_party(p2_stem)))
            if case_tok is not None:
                emitted.append(make_ff(f"{blk.id}-case", blk.page, case_tok))
            return emitted

        # Partial row: single party and/or `v.` paired with `Civil Action No.` / `Case No.`
        if single_party is not None:
            emitted.append(make_ff(f"{blk.id}-pty", blk.page, _printed_party(single_party)))
        if has_vs:
            emitted.append(ParagraphBlock(id=f"{blk.id}-v", page=blk.page, runs=[TextRun(text="v.")]))
        if case_tok is not None:
            emitted.append(make_ff(f"{blk.id}-case", blk.page, case_tok))
        return emitted

    return None


def _convert_form_caption_and_signature_blocks(blocks: list[Block]) -> list[Block]:
    """
    On form pages (pages with interactive `FormFieldBlock`s or multiple fill-in blanks),
    converts court-caption party blocks (`Plaintiff v. Defendant` / `Civil Action No.`,
    including prefix-glued captions), combined `Date: ______ <trailing>` lines, merged
    dual-signature fields, and italic under-line signature/name/address sub-captions into
    clean aligned `FormFieldBlock`s.
    """
    blank_counts: Counter[int] = Counter()
    form_pages: set[int] = set()
    for b in blocks:
        if isinstance(b, FormFieldBlock):
            form_pages.add(b.page)
        elif isinstance(b, ParagraphBlock):
            blank_counts[b.page] += len(re.findall(r"_{3,}", _runs_text(b.runs)))
    for pg, cnt in blank_counts.items():
        if cnt >= 2:
            form_pages.add(pg)
    if not form_pages:
        return blocks

    def _make_ff(bid: str, page: int, lbl: str) -> FormFieldBlock:
        clean_l = re.sub(r"([a-z])OR$", r"\1", re.sub(r"\s+", " ", lbl).strip())
        clean_l = clean_l.rstrip(":").strip()
        if clean_l.lower().startswith("civil action no"):
            clean_l = "Civil Action No."
        slug = re.sub(r"[^a-z0-9]+", "_", clean_l.lower()).strip("_")[:36] or bid
        return FormFieldBlock(
            id=bid,
            page=page,
            field_name=slug,
            label=clean_l,
            field_type=_infer_prompt_field_type(clean_l),  # type: ignore[arg-type]
            source_field=False,
        )

    # First pass: split `Date: ______ <trailing>`, merged dual-signature fields, and legal captions
    stage1: list[Block] = []
    i = 0
    while i < len(blocks):
        blk = blocks[i]
        if blk.page not in form_pages:
            stage1.append(blk)
            i += 1
            continue

        if (
            isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and not blk.hide_label
            and blk.field_type not in ("checkbox", "radio", "select")
            and not blk.options
        ):
            dual_ff = _split_dual_signature_label(blk.label)
            if dual_ff is not None:
                left_l, right_l = dual_ff
                stage1.append(
                    _make_ff(f"{blk.id}-sig1", blk.page, left_l).model_copy(
                        update={"field_type": "signature", "required": blk.required}
                    )
                )
                stage1.append(
                    _make_ff(f"{blk.id}-sig2", blk.page, right_l).model_copy(
                        update={"field_type": "signature", "required": blk.required}
                    )
                )
                i += 1
                continue
            stage1.append(blk)
            i += 1
            continue

        if isinstance(blk, HeadingBlock):
            m_case = _CASE_NO_STANDALONE_RE.match(blk.text or "")
            if m_case:
                stage1.append(_make_ff(f"{blk.id}-case", blk.page, m_case.group("lbl")))
                i += 1
                continue
            # Parenthesized instructional note wrongly tagged as HeadingBlock (`(This section should not be filed...)`)
            h_trim = (blk.text or "").strip()
            if re.match(r"^\([^()\n]{15,}\.\)$", h_trim):
                stage1.append(
                    ParagraphBlock(
                        id=f"{blk.id}-note",
                        page=blk.page,
                        runs=[TextRun(text=h_trim, bold=True, italic=True)],
                    )
                )
                i += 1
                continue
            stage1.append(blk)
            i += 1
            continue

        if isinstance(blk, ParagraphBlock) and not any(
            r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs
        ):
            raw = _runs_text(blk.runs)
            # Decorative court-caption right-paren-only lines (`)`, `) )`, `v. )`) or trailing unmatched `)` after blank
            if re.sub(r"[\s)|]+", "", raw) == "":
                i += 1
                continue
            if "(" not in raw and re.search(r"_{3,}\s*\)+$", raw.rstrip()):
                new_runs = list(blk.runs)
                while new_runs and re.match(r"^[\s)]+$", new_runs[-1].text or ""):
                    new_runs.pop()
                if new_runs and new_runs[-1].text:
                    new_runs[-1] = new_runs[-1].model_copy(
                        update={"text": re.sub(r"\s*\)+$", "", new_runs[-1].text.rstrip())}
                    )
                if new_runs:
                    blk = blk.model_copy(update={"runs": new_runs})
                    raw = _runs_text(blk.runs)
            if re.match(r"^\s*v\.?\s*\)\s*$", raw, re.IGNORECASE):
                stage1.append(ParagraphBlock(id=f"{blk.id}-v", page=blk.page, runs=[TextRun(text="v.")]))
                i += 1
                continue
            # Standalone court-caption party paragraph ("Plaintiff(s)", "Defendant(s)", "Petitioner", ...) on a form page
            t_party = re.sub(r"[\s_|]+", " ", raw).strip().rstrip(".:")
            while t_party and (t_party[-1] == ")" and t_party.count(")") > t_party.count("(")):
                t_party = t_party[:-1].rstrip()
            t_party_stem = re.sub(r"\(s\)$", "", t_party.lower()).rstrip("s")
            if t_party_stem in _CAPTION_PARTY_WORDS:
                party_lbl = t_party[0].upper() + t_party[1:] if t_party else t_party_stem.title()
                if party_lbl.lower().endswith("s") and not party_lbl.lower().endswith("(s)"):
                    party_lbl = t_party_stem.title()
                stage1.append(_make_ff(f"{blk.id}-pty", blk.page, party_lbl))
                i += 1
                continue

            # Standalone, partial-row, or prefix-glued legal party caption (`[District of ___] v. Plaintiff Civil Action No. Defendant`)
            cap_blocks = _extract_legal_party_caption_blocks(blk, _make_ff)
            if cap_blocks is not None:
                stage1.extend(cap_blocks)
                i += 1
                continue

            # Standalone `Civil Action No.` / `Case No.` / `Docket No.` paragraph
            m_case_p = _CASE_NO_STANDALONE_RE.match(raw)
            if m_case_p:
                stage1.append(_make_ff(f"{blk.id}-case", blk.page, m_case_p.group("lbl")))
                i += 1
                continue

            # Combined `Date: ______ <trailing>` row (`Date: ______ CLERK OF COURT OR`, `Date: ______ Server's signature`)
            m_date_row = re.match(r"^\s*Date\s*:\s*_{3,}\s*(?=\S)", raw, re.IGNORECASE)
            if m_date_row:
                stage1.append(_make_ff(f"{blk.id}-date", blk.page, "Date"))
                rem_runs = _strip_leading_chars(blk.runs, m_date_row.end())
                if rem_runs and _runs_text(rem_runs).strip():
                    stage1.append(ParagraphBlock(id=f"{blk.id}-rem", page=blk.page, runs=rem_runs))
                i += 1
                continue

        stage1.append(blk)
        i += 1

    # Second pass: convert italic under-line signature/name/address sub-captions & dual-signature lines
    out: list[Block] = []
    for blk in stage1:
        if (
            blk.page not in form_pages
            or not isinstance(blk, ParagraphBlock)
            or any(r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs)
        ):
            out.append(blk)
            continue

        # Case 2A: Multi-line block alternating ruled lines `______`, optional static connectors
        # (`CLERK OF COURT`, `OR`), and italic sub-captions (`Signature of Clerk...`, `Attorney's signature`, `Server's signature`)
        line_runs = _split_runs_by_newline(blk.runs)
        if len(line_runs) >= 2:
            cleaned_lines: list[list[TextRun]] = []
            for lr in line_runs:
                stripped_lr = [
                    r.model_copy(update={"text": re.sub(r"_+", "", r.text or "")})
                    for r in lr
                    if re.sub(r"[\s_]+", "", r.text or "")
                ]
                if stripped_lr:
                    cleaned_lines.append(stripped_lr)

            def _is_sig_caption_line(lr: list[TextRun]) -> bool:
                ln_t = re.sub(r"\s+", " ", _runs_text(lr)).strip()
                if _split_dual_signature_label(ln_t) is not None:
                    return True
                return (
                    all(r.italic for r in lr if (r.text or "").strip())
                    and 3 <= len(ln_t) <= 55
                    and bool(_UNDERLINE_FIELD_CAPTION_RE.match(ln_t))
                )

            def _is_sig_connector_line(lr: list[TextRun]) -> bool:
                ln_t = re.sub(r"\s+", " ", _runs_text(lr)).strip()
                return bool(ln_t) and bool(
                    re.match(r"^(?:clerk\s+of\s+court|or|and|by)(?:\s+(?:clerk\s+of\s+court|or|and|by))*$", ln_t, re.I)
                )

            if (
                cleaned_lines
                and any(_is_sig_caption_line(lr) for lr in cleaned_lines)
                and all(_is_sig_caption_line(lr) or _is_sig_connector_line(lr) for lr in cleaned_lines)
            ):
                for k, lr in enumerate(cleaned_lines, start=1):
                    if _is_sig_caption_line(lr):
                        lr_txt = _runs_text(lr)
                        dual_ln = _split_dual_signature_label(lr_txt)
                        if dual_ln is not None:
                            out.append(_make_ff(f"{blk.id}-ln{k}a", blk.page, dual_ln[0]))
                            out.append(_make_ff(f"{blk.id}-ln{k}b", blk.page, dual_ln[1]))
                        else:
                            out.append(_make_ff(f"{blk.id}-ln{k}", blk.page, lr_txt))
                    else:
                        spaced_lr: list[TextRun] = []
                        for sr in lr:
                            if (
                                spaced_lr
                                and not (spaced_lr[-1].text or "").endswith((" ", "\n"))
                                and not (sr.text or "").startswith((" ", "\n"))
                            ):
                                spaced_lr.append(TextRun(text=" "))
                            spaced_lr.append(sr)
                        out.append(ParagraphBlock(id=f"{blk.id}-cn{k}", page=blk.page, runs=spaced_lr))
                continue

        # Case 2B: Mixed prefix (`CLERK OF COURT`, `OR`) + trailing italic signature sub-caption run(s)
        non_empty = [r for r in blk.runs if (r.text or "").strip()]
        if not non_empty:
            out.append(blk)
            continue
        if not all(r.italic for r in non_empty):
            full_non_it = re.sub(r"\s+", " ", _runs_text(non_empty)).strip()
            dual_non_it = _split_dual_signature_label(full_non_it)
            if dual_non_it is not None:
                out.append(_make_ff(f"{blk.id}-sig1", blk.page, dual_non_it[0]))
                out.append(_make_ff(f"{blk.id}-sig2", blk.page, dual_non_it[1]))
                continue
            tail_start = len(non_empty)
            while tail_start > 0 and non_empty[tail_start - 1].italic:
                cand_txt = re.sub(r"[\s_]+", " ", (non_empty[tail_start - 1].text or "")).strip()
                if (
                    cand_txt
                    and (
                        bool(_UNDERLINE_FIELD_CAPTION_RE.match(cand_txt))
                        or _split_dual_signature_label(cand_txt) is not None
                    )
                ):
                    tail_start -= 1
                else:
                    break
            if 0 < tail_start < len(non_empty):
                prefix_runs: list[TextRun] = []
                for r in non_empty[:tail_start]:
                    cleaned_r = r.model_copy(update={"text": re.sub(r"_+", " ", r.text or "").strip()})
                    if not cleaned_r.text:
                        continue
                    if prefix_runs:
                        prefix_runs.append(TextRun(text=" "))
                    prefix_runs.append(cleaned_r)
                prefix_clean = re.sub(r"\s+", " ", _runs_text(prefix_runs)).strip()
                if prefix_clean and re.match(
                    r"^(?:clerk\s+of\s+court|or|and|by)(?:\s+(?:clerk\s+of\s+court|or|and|by))*$",
                    prefix_clean,
                    re.I,
                ):
                    out.append(ParagraphBlock(id=f"{blk.id}-pre", page=blk.page, runs=prefix_runs))
                    for k, r in enumerate(non_empty[tail_start:], start=1):
                        rt = re.sub(r"\s+", " ", (r.text or "")).strip()
                        dual_r = _split_dual_signature_label(rt)
                        if dual_r is not None:
                            out.append(_make_ff(f"{blk.id}-tsig{k}a", blk.page, dual_r[0]))
                            out.append(_make_ff(f"{blk.id}-tsig{k}b", blk.page, dual_r[1]))
                        else:
                            out.append(_make_ff(f"{blk.id}-tsig{k}", blk.page, rt))
                    continue
            out.append(blk)
            continue

        full_txt = re.sub(r"\s+", " ", _runs_text(non_empty)).strip()
        if not full_txt or full_txt.startswith("(") or full_txt.endswith((".", "?", "!", ";", ":")):
            out.append(blk)
            continue
        # Two adjacent italic signature sub-captions on one row (`Signature of Clerk...` + `Attorney's signature`)
        if len(non_empty) >= 2 and all(
            3 <= len((r.text or "").strip()) <= 55
            and bool(_UNDERLINE_FIELD_CAPTION_RE.match((r.text or "").strip()))
            for r in non_empty
        ):
            for k, r in enumerate(non_empty, start=1):
                out.append(_make_ff(f"{blk.id}-sig{k}", blk.page, (r.text or "").strip()))
            continue
        dual_it = _split_dual_signature_label(full_txt)
        if dual_it is not None:
            out.append(_make_ff(f"{blk.id}-sig1", blk.page, dual_it[0]))
            out.append(_make_ff(f"{blk.id}-sig2", blk.page, dual_it[1]))
            continue
        if 3 <= len(full_txt) <= 55 and _UNDERLINE_FIELD_CAPTION_RE.match(full_txt):
            out.append(_make_ff(f"{blk.id}-sub", blk.page, full_txt))
            continue
        out.append(blk)
    return out


def _convert_parenthesized_subsection_outlines(blocks: list[Block]) -> list[Block]:
    """
    When a statutory/regulatory section (e.g. FRCP Rule 45 `(c)`, `(d)`, `(e)`) has `(1)`, `(2)`, `(3)`
    subsections emitted as `HeadingBlock`s or standalone `ParagraphBlock`s alongside own-labelled
    `(A)`/`(a)`/`(i)` sub-lists, converts those `(N)` blocks into `ListBlock(numbering='(1)')` items
    so the entire hierarchy merges into a true nested `<L>`/`<LI>`/`<Lbl>`/`<LBody>` outline.
    """
    n = len(blocks)
    convert_indices: set[int] = set()
    sec_start = 0

    def _flush_section(start: int, end: int) -> None:
        cand_indices: list[int] = []
        has_labelled_sublist_after_cand = False
        has_multi_prose_under_cand = False
        for idx in range(start, end):
            b = blocks[idx]
            txt = (
                b.text
                if isinstance(b, HeadingBlock)
                else (_runs_text(b.runs) if isinstance(b, ParagraphBlock) and "___" not in _runs_text(b.runs) else "")
            )
            m = _PAREN_NUM_OUTLINE_RE.match(txt or "")
            if m:
                cand_indices.append(idx)
        if not cand_indices:
            return
        for pos, c_idx in enumerate(cand_indices):
            next_bound = cand_indices[pos + 1] if pos + 1 < len(cand_indices) else end
            prose_count = 0
            for j in range(c_idx + 1, next_bound):
                jb = blocks[j]
                if isinstance(jb, ListBlock) and jb.items and all(
                    it.number is None and item_has_own_label(it) for it in jb.items
                ):
                    has_labelled_sublist_after_cand = True
                elif isinstance(jb, ParagraphBlock):
                    prose_count += 1
            if prose_count >= 2:
                has_multi_prose_under_cand = True
        if has_labelled_sublist_after_cand and not has_multi_prose_under_cand:
            convert_indices.update(cand_indices)

    for idx, blk in enumerate(blocks):
        if isinstance(blk, HeadingBlock) and not _PAREN_NUM_OUTLINE_RE.match(blk.text or ""):
            _flush_section(sec_start, idx)
            sec_start = idx + 1
    _flush_section(sec_start, n)

    if not convert_indices:
        return blocks

    out: list[Block] = []
    for idx, blk in enumerate(blocks):
        if idx not in convert_indices:
            out.append(blk)
            continue
        if isinstance(blk, HeadingBlock):
            m = _PAREN_NUM_OUTLINE_RE.match(blk.text or "")
            assert m is not None
            num = int(m.group(1))
            rest = re.sub(r"\s+", " ", m.group(2)).strip()
            m_lead = re.match(r"^([^.\n]{3,95}\.)(\s+.+)$", rest)
            if m_lead:
                runs = [
                    TextRun(text=m_lead.group(1), bold=True, italic=True),
                    TextRun(text=m_lead.group(2)),
                ]
            elif len(rest) <= 95:
                runs = [TextRun(text=rest, bold=True, italic=True)]
            else:
                runs = [TextRun(text=rest)]
            out.append(
                ListBlock(
                    id=f"{blk.id}-ol",
                    page=blk.page,
                    ordered=True,
                    numbering="(1)",
                    items=[ListItem(indent=0, ordered=True, number=num, runs=runs)],
                )
            )
        elif isinstance(blk, ParagraphBlock):
            raw_p = _runs_text(blk.runs)
            m = _PAREN_NUM_OUTLINE_RE.match(raw_p)
            assert m is not None
            num = int(m.group(1))
            lead_end = raw_p.find(m.group(2))
            runs = _strip_leading_chars(blk.runs, lead_end) if lead_end > 0 else list(blk.runs)
            out.append(
                ListBlock(
                    id=f"{blk.id}-ol",
                    page=blk.page,
                    ordered=True,
                    numbering="(1)",
                    items=[ListItem(indent=0, ordered=True, number=num, runs=runs)],
                )
            )
    return out


_LETTERHEAD_NON_TITLE_PREFIX_RE = re.compile(
    r"^\s*(?:to\b|sir\b|madam\b|dear\b|sub\s*:|subject\s*:|ref\s*:|date\b|phone\b|tel\b|cell\b|fax\b|off\b|gram\b|e-?mail\b|encl\b|no\.?\s|lr\.?\s|procs\.?\s)",
    re.IGNORECASE,
)


def _block_ends_mid_sentence(blk: Block | None) -> bool:
    if blk is None:
        return False
    txt = ""
    if isinstance(blk, ParagraphBlock):
        txt = _runs_text(blk.runs).strip()
    elif isinstance(blk, ListBlock) and blk.items:
        txt = _runs_text(blk.items[-1].runs).strip()
    if not txt:
        return False
    if txt[-1] in ".!?:;)]\"”":
        return False
    return bool(len(txt) >= 35 and (txt[-1] in ",-–—" or _DANGLING_PROSE_WRAP_WORD_RE.search(txt)))


def _promote_packet_divider_headings(
    blocks: list[Block],
    *,
    scanned_pages: set[int] | None = None,
) -> list[Block]:
    """
    Promotes standalone page-top packet divider captions (e.g. `Academic Year : 2015 - 2016`,
    `Exhibit A`, `Attachment 1`, or scanned page-top institutional letterhead titles) into
    `HeadingBlock(level=2)` — even when Gemini extracted scanned dividers with `bold=False` —
    so compilers start each standalone scanned letter cleanly on its own page.
    """
    scanned_set = scanned_pages or set()
    present_pages = [b.page for b in blocks if b.page >= 1]
    min_page = min(present_pages) if present_pages else 1

    last_text_block_by_page: dict[int, Block] = {}
    for b in blocks:
        if b.page >= 1 and not isinstance(b, FigureBlock):
            last_text_block_by_page[b.page] = b

    seen_pages: set[int] = set()
    page_has_packet_divider: set[int] = set()
    out: list[Block] = []
    non_suppressed_count = 0
    first_non_suppressed: Block | None = None

    def _is_suppressed_figure(b: Block) -> bool:
        if not isinstance(b, FigureBlock):
            return False
        if b.is_decorative:
            return True
        return bool(
            b.figure_kind in NON_INFORMATIONAL_FIGURE_KINDS
            and not is_giant_figure_bbox(b.bbox, GIANT_FIGURE_AREA_GUARD)
        )

    for blk in blocks:
        # Decorative/non-informational figures (e.g., top-of-page letterhead logos/seals)
        # are filtered out later in `normalize_ast`, so they must never steal `is_first_on_page`
        # from the letter's opening `Academic Year : ...` or institutional letterhead header.
        if _is_suppressed_figure(blk):
            out.append(blk)
            continue

        is_first_on_page = blk.page >= 1 and blk.page not in seen_pages
        is_second_after_doc_title = (
            non_suppressed_count == 1
            and blk.page == min_page
            and isinstance(first_non_suppressed, HeadingBlock)
            and first_non_suppressed.page == min_page
            and bool(re.match(r"^\s*Sample\s+Scanned\b", first_non_suppressed.text or "", re.IGNORECASE))
        )
        if blk.page >= 1:
            seen_pages.add(blk.page)

        is_scanned_pg = blk.page in scanned_set
        prev_pg_last = last_text_block_by_page.get(blk.page - 1)
        emitted: Block = blk

        if (is_first_on_page or is_second_after_doc_title) and isinstance(blk, HeadingBlock):
            h_raw = re.sub(r"\s+", " ", (blk.text or "")).strip()
            if _EXPLICIT_PACKET_DIVIDER_RE.match(h_raw):
                is_opening_sample_banner = non_suppressed_count == 0 and bool(
                    re.match(r"^\s*Sample\s+Scanned\b", h_raw, re.IGNORECASE)
                )
                if not is_opening_sample_banner:
                    page_has_packet_divider.add(blk.page)
                emitted = blk.model_copy(update={"level": 2, "text": h_raw})
        elif (
            (is_first_on_page or is_second_after_doc_title)
            and isinstance(blk, ParagraphBlock)
            and blk.runs
            and not any(r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs)
        ):
            non_empty = [r for r in blk.runs if (r.text or "").strip()]
            raw = re.sub(r"\s+", " ", _runs_text(non_empty)).strip()
            single_line = "\n" not in _runs_text(blk.runs).strip()
            is_bold = bool(non_empty) and all(r.bold for r in non_empty)
            matches_bold_divider = (
                is_bold
                and single_line
                and 5 <= len(raw) <= 75
                and not raw.endswith(".")
                and bool(_PACKET_DIVIDER_CAPTION_RE.match(raw))
            )
            matches_explicit_divider = (
                single_line
                and 5 <= len(raw) <= 75
                and not raw.endswith(".")
                and bool(_EXPLICIT_PACKET_DIVIDER_RE.match(raw))
                and (is_scanned_pg or is_bold or ":" in raw)
            )
            matches_scanned_letterhead = (
                is_first_on_page
                and is_scanned_pg
                and blk.page > min_page
                and single_line
                and 5 <= len(raw) <= 80
                and not raw.endswith((".", ",", ";"))
                and not _LETTERHEAD_NON_TITLE_PREFIX_RE.match(raw)
                and not _block_ends_mid_sentence(prev_pg_last)
                and bool(_SCANNED_INSTITUTION_HEADER_RE.match(raw))
            )
            if matches_bold_divider or matches_explicit_divider or matches_scanned_letterhead:
                is_opening_sample_banner = non_suppressed_count == 0 and bool(
                    re.match(r"^\s*Sample\s+Scanned\b", raw, re.IGNORECASE)
                )
                if not is_opening_sample_banner:
                    page_has_packet_divider.add(blk.page)
                emitted = HeadingBlock(id=blk.id, page=blk.page, level=2, text=raw)
        elif (
            # Keep interior letter headings (`ANNA UNIVERSITY`, `To whom so ever it may concern`)
            # subordinate to their page's `Academic Year : ...` packet-divider H2.
            isinstance(blk, HeadingBlock)
            and not is_first_on_page
            and blk.page in page_has_packet_divider
            and blk.level <= 2
        ):
            emitted = blk.model_copy(update={"level": 3})

        if non_suppressed_count == 0:
            first_non_suppressed = emitted
        non_suppressed_count += 1
        out.append(emitted)
    return out


def repair_document_structure(
    blocks: list[Block],
    *,
    scanned_pages: set[int] | None = None,
) -> list[Block]:
    """Labels, page-break joins, outline paragraphs, form-prompt tables, and heading levels. Idempotent."""
    blocks = _promote_packet_divider_headings(blocks, scanned_pages=scanned_pages)
    blocks = _convert_ballot_box_paragraphs(_convert_form_prompt_tables(blocks))
    for blk in blocks:
        if isinstance(blk, ParagraphBlock):
            _strip_unbalanced_bracket_runs(blk)
    blocks = [
        b
        for b in blocks
        if not (
            isinstance(b, ParagraphBlock)
            and not any((r.text or "").strip() or r.math_latex or r.footnote_text for r in b.runs)
        )
    ]
    blocks = _convert_form_caption_and_signature_blocks(blocks)
    blocks = _convert_parenthesized_subsection_outlines(_split_outline_paragraphs(blocks))
    for blk in blocks:
        if isinstance(blk, ListBlock):
            _strip_bullet_glyphs(blk)
            _relevel_labelled_items(blk)
            _strip_typed_list_labels(blk)
    merged = _merge_lists_across_pages(_drop_print_stamps(blocks))
    merged = _nest_labelled_lists(merged)
    merged = _nest_labelled_lists(_merge_lists_across_pages(merged))
    merged = _merge_continuation_and_inline_fields(merged)
    merged = _drop_repeated_field_labels(merged)
    merged = _drop_repeated_field_labels(_promote_standalone_form_colon_prompts(merged))
    merged = _merge_continuation_and_inline_fields(merged)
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

    # Strip purely decorative court-caption brace/pipe divider columns (e.g. `Plaintiff | )\n)\n) | Case No.`)
    row_len = len(non_empty_rows[0])
    if row_len >= 2 and all(
        len(r) == row_len and all(c.colspan == 1 and c.rowspan == 1 for c in r)
        for r in non_empty_rows
    ):
        keep_cols = [
            col_i
            for col_i in range(row_len)
            if not (
                any(_cell_display_text(r[col_i]).strip() for r in non_empty_rows)
                and all(
                    not _cell_display_text(r[col_i]).strip()
                    or bool(re.match(r"^(?:\s*[()|│┃}]\s*)+$", _cell_display_text(r[col_i])))
                    for r in non_empty_rows
                )
            )
        ]
        if 1 <= len(keep_cols) < row_len:
            non_empty_rows = [[r[col_i] for col_i in keep_cols] for r in non_empty_rows]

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
                primary_text = _normalize_prose_latex_and_dates(
                    _keep_meaningful_breaks_text(_cell_display_text(cell))
                )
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
                    text=_normalize_prose_latex_and_dates(_keep_meaningful_breaks_text(_cell_display_text(cell))),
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


_LEADING_SECTION_NUM_RE = re.compile(
    r"^\s*(?:(?:\d+(?:\.\d+)*|[A-Za-z]|[IVXLCDM]+)[.)]?\s+)+"
)


def _norm_heading_key(text: str) -> str:
    t = re.sub(r"\s+", " ", (text or "")).strip().lower()
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


_TITLE_STOPWORDS = frozenset(
    {
        "the", "and", "for", "with", "from", "into", "that", "this",
        "page", "pages", "pdf", "document", "section", "part", "chapter",
    }
)
_PDF_ACTION_BUTTON_LABELS = frozenset(
    {
        "print", "print form", "save", "save as", "reset", "reset form",
        "clear", "clear form", "add attachment", "attach file", "submit", "submit form",
    }
)


def _title_present_in_first_page_headings(title: str, blocks: list[Block], first_page: int) -> bool:
    """
    True when the opening page already carries the document's own primary heading (either an
    explicit `level == 1` heading extracted from page 1, or a heading matching/overlapping
    `title` such as '4. NASTRAN' for title 'NASTRAN' or 'SUBPOENA TO APPEAR...' for 'AO 88 ...'),
    so the compilers promote the real opening heading to sole H1 instead of pasting a synthetic
    duplicate `ast.title` banner above page 1.
    """
    t_key = _norm_heading_key(title)
    t_bare = _norm_heading_key(_LEADING_SECTION_NUM_RE.sub("", title or ""))
    t_words = {w for w in t_bare.split() if len(w) >= 3 and w not in _TITLE_STOPWORDS}

    for blk in blocks:
        if not isinstance(blk, HeadingBlock):
            continue
        if blk.page > first_page:
            break
        h_raw = re.sub(r"\s+", " ", sanitize_pua_and_control(blk.text or "")).strip()
        if not h_raw:
            continue
        if blk.level == 1:
            return True
        if not t_key:
            continue
        h_key = _norm_heading_key(h_raw)
        h_bare = _norm_heading_key(_LEADING_SECTION_NUM_RE.sub("", h_raw))
        if h_key == t_key or (t_bare and h_bare == t_bare):
            return True
        if (
            len(h_bare) >= 16
            and len(h_bare.split()) >= 3
            and (h_bare in t_key or (len(t_bare) >= 16 and t_bare in h_key))
        ):
            return True
        if len(t_words) >= 2:
            h_words = {w for w in h_bare.split() if len(w) >= 3 and w not in _TITLE_STOPWORDS}
            if len(t_words & h_words) >= max(2, int(len(t_words) * 0.6 + 0.999)):
                return True
    return False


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
    scanned_pages_set = {
        m.page
        for m in (src.pages_meta or [])
        if m.is_scanned
        or m.text_layer_trust in ("none_scanned", "untrusted_dirty_ocr", "untrusted_mojibake")
    }
    # Geometry-backed fields already have an identity and position. Running paragraph
    # heuristics again can merge distinct inputs or manufacture duplicate blanks.
    mapped = {m.page for m in src.pages_meta if m.native_input_count}
    repaired = []
    for positioned, group in groupby(src.blocks, key=lambda b: b.page in mapped):
        chunk = list(group)
        repaired.extend(chunk if positioned else repair_document_structure(chunk, scanned_pages=scanned_pages_set))
    src.blocks = repaired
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

    present_pages = [blk.page for blk in src.blocks if blk.page >= 1]
    first_page = src.page_range_start or (min(present_pages) if present_pages else 1)
    title_in_body = _title_present_in_first_page_headings(title, src.blocks, first_page)
    if not title_in_body and src.blocks:
        t_key = _norm_heading_key(title)
        first_blk = src.blocks[0]
        if (
            t_key
            and isinstance(first_blk, ParagraphBlock)
            and first_blk.page == first_page
            and not any(r.math_latex or r.footnote_text or r.href or r.code for r in first_blk.runs)
        ):
            p_raw = re.sub(r"\s+", " ", sanitize_pua_and_control(_runs_text(first_blk.runs))).strip()
            if p_raw and len(p_raw) <= 100 and _norm_heading_key(p_raw) == t_key:
                src.blocks[0] = HeadingBlock(
                    id=first_blk.id,
                    page=first_blk.page,
                    level=1,
                    text=p_raw.rstrip(":").strip() or title,
                )
                title_in_body = True

    # Check if body contains non-first H1 headings -> shift subsequent body headings +1 to preserve hierarchy
    body_h1_count = 0
    seen_first_h = False
    for blk in src.blocks:
        if isinstance(blk, HeadingBlock):
            t = re.sub(r"\s+", " ", sanitize_pua_and_control(blk.text or "")).strip()
            if not t:
                continue
            if not seen_first_h:
                seen_first_h = True
                if title_in_body or t.lower() == title.lower():
                    continue
            if blk.level == 1:
                body_h1_count += 1
    heading_shift = 1 if body_h1_count >= 1 else 0

    normalized_blocks: list[Block] = []
    used_field_names: set[str] = set()
    next_suffix: Counter[str] = Counter()
    prev_heading_level = 1
    first_heading_seen = False

    for blk in src.blocks:
        if isinstance(blk, HeadingBlock):
            text = _normalize_prose_latex_and_dates(
                re.sub(r"\s+", " ", sanitize_pua_and_control(blk.text or "")).strip()
            )
            if not text:
                continue
            if "___" in text:
                normalized_blocks.append(ParagraphBlock(id=blk.id, page=blk.page, runs=[TextRun(text=text)]))
                continue
            if not first_heading_seen:
                first_heading_seen = True
                if title_in_body:
                    # Promote the document's real opening heading to sole H1 instead of injecting
                    # a forced duplicate title banner above the document's actual first heading.
                    prev_heading_level = 1
                    normalized_blocks.append(
                        HeadingBlock(id=blk.id, page=blk.page, level=1, text=text)
                    )
                    continue
                if text.lower() == title.lower():
                    continue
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
            joined_para = "".join(r.text or "" for r in runs)
            if (
                not any(r.math_latex or r.footnote_text for r in runs)
                and _ONLY_DECORATIVE_BORDER_RE.match(joined_para)
            ):
                continue
            m_lead_punct = _ORPHAN_LEADING_CLAUSE_PUNCT_RE.match(runs[0].text or "") if runs and not runs[0].code else None
            if m_lead_punct:
                runs = _strip_leading_chars(runs, m_lead_punct.end())
                if not runs:
                    continue
            normalized_blocks.append(ParagraphBlock(id=blk.id, page=blk.page, runs=runs))

        elif isinstance(blk, ListBlock):
            is_multi_outline = any(it.indent > 0 or item_has_own_label(it) for it in blk.items)
            base_indent = min((it.indent for it in blk.items), default=0)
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
                rebased_indent = max(0, item.indent - base_indent)
                if prev_indent < 0:
                    clamped_indent = 0
                else:
                    clamped_indent = max(0, min(4, min(rebased_indent, prev_indent + 1)))
                prev_indent = clamped_indent
                if is_multi_outline:
                    # Keep bold/italic on short lead-in titles (`Appearance Not Required.`), never on full clause sentences
                    seen_italic_lead = False
                    for r_idx, r in enumerate(runs):
                        if r.italic and len((r.text or "").strip()) <= 95:
                            seen_italic_lead = True
                        elif seen_italic_lead and not r.italic and r.bold and len((r.text or "").strip()) >= 20:
                            runs[r_idx] = r.model_copy(update={"bold": False})
                    if clamped_indent >= 2:
                        body_after_lbl = _OWN_LABEL_RE.sub("", _runs_text(runs)).lstrip()
                        if body_after_lbl and body_after_lbl[0].islower():
                            for r_idx, r in enumerate(runs):
                                if r.bold and not r.italic and not _OWN_LABEL_RE.match((r.text or "") + " x"):
                                    runs[r_idx] = r.model_copy(update={"bold": False})
                                elif r.bold and not r.italic and _OWN_LABEL_RE.match(r.text or ""):
                                    m_ol = _OWN_LABEL_RE.match(r.text or "")
                                    if m_ol and (r.text or "")[m_ol.end() :].strip():
                                        runs[r_idx] = r.model_copy(update={"bold": False})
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
            is_non_info_kind = (
                blk.figure_kind in NON_INFORMATIONAL_FIGURE_KINDS
                and not is_giant_figure_bbox(blk.bbox, GIANT_FIGURE_AREA_GUARD)
            )
            if blk.is_decorative or is_non_info_kind:
                has_image = bool(blk.local_path or blk.image_r2_key or blk.r2_key or blk.image_data_uri)
                if keep_decorative_figures and has_image and not is_non_info_kind:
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
                    figure_kind=blk.figure_kind,
                    is_decorative=False,
                    needs_human_alt_review=needs_review,
                )
            )

        elif isinstance(blk, MathBlock):
            latex = canonicalize_latex(blk.latex or "")
            spoken = re.sub(r"\s+", " ", (blk.spoken_alt or "")).strip()
            if not latex and not spoken:
                continue
            aligned_lines = [canonicalize_latex(ln) for ln in split_aligned_latex(latex)] if latex else []
            if len(aligned_lines) > 1:
                for line_idx, line_latex in enumerate(aligned_lines, start=1):
                    line_spoken = latex_to_spoken(line_latex) or f"Mathematical expression: {line_latex}"
                    normalized_blocks.append(
                        MathBlock(
                            id=f"{blk.id}-{line_idx}",
                            page=blk.page,
                            latex=line_latex,
                            spoken_alt=line_spoken,
                            display=blk.display,
                        )
                    )
            else:
                single_latex = aligned_lines[0] if aligned_lines else latex
                if not spoken:
                    spoken = latex_to_spoken(single_latex) or f"Mathematical expression: {single_latex}"
                normalized_blocks.append(
                    MathBlock(
                        id=blk.id,
                        page=blk.page,
                        latex=single_latex or spoken,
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
            label = re.sub(r"([a-z])OR$", r"\1", re.sub(r"\s+", " ", (blk.label or "")).strip())
            if "___" in label:
                label = re.sub(r"\s*_{3,}\s*", " ", label)
                label = re.sub(r"\s+([,.;:])", r"\1", label)
                label = re.sub(r"\s{2,}", " ", label).strip()
            if not blk.source_field and _label_key(label) in _PDF_ACTION_BUTTON_LABELS:
                continue
            fname = re.sub(r"[^A-Za-z0-9_.-]+", "_", (blk.field_name or blk.id)).strip("_") or blk.id
            # Each block represents one answer, including an entire radio group.
            # Resolve collisions before compilation so PDF and HTML share identities.
            key = re.sub(r"[^A-Za-z0-9_]+", "_", fname).strip("_")[:48] or "field"
            base = key
            while key in used_field_names:
                next_suffix[base] += 1
                suffix = f"_{next_suffix[base] + 1}"
                key = base[:48-len(suffix)] + suffix
                fname = key
            used_field_names.add(key)
            if not label:
                label = fname.replace("_", " ").title()
            norm_ftype = _normalize_form_field_type(label, blk.field_type, source_field=blk.source_field)
            if norm_ftype in ("checkbox", "radio"):
                stripped_chk = _LEADING_CHECKBOX_LABEL_RE.sub("", label).strip()
                if stripped_chk:
                    label = stripped_chk
            normalized_blocks.append(
                FormFieldBlock(
                    id=blk.id,
                    page=blk.page,
                    field_name=fname,
                    label=label,
                    field_type=norm_ftype,  # type: ignore[arg-type]
                    required=bool(blk.required),
                    options=[o.strip() for o in blk.options if o and o.strip()],
                    section=(blk.section or "").strip() or None,
                    help_text=(blk.help_text or "").strip() or None,
                    value=(blk.value or "").strip() or None,
                    source_field=blk.source_field,
                    hide_label=bool(blk.hide_label),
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

    ocr_warnings_by_page = detect_scanned_page_ocr_warnings(normalized_blocks, scanned_pages_set)
    flagged_set = set(src.flagged_pages or [])
    for pm in src.pages_meta:
        w_list = ocr_warnings_by_page.get(pm.page, [])
        pm.ocr_warnings = w_list
        if w_list:
            pm.low_recall_warning = True
            flagged_set.add(pm.page)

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
        flagged_pages=sorted(flagged_set),
        pages_meta=src.pages_meta,
        blocks=normalized_blocks,
        style=src.style,
    )


_CONTACT_EMAIL_LINE_RE = re.compile(
    r"(?:^|(?:Phone|Tel|Telephone|Cell|Mobile|Fax|Gram|Web|Website)[^\n/]*?\s)"
    r"(?P<lbl>E-?mail(?:\s*(?:ID|Address))?)\s*[:;.]\s*(?P<val>[^\n]*)$",
    re.IGNORECASE,
)
_PROSE_AFTER_EMAIL_VERB_RE = re.compile(
    r"^(?:will|may|can|should|must|shall|is|are|was|were|to|for|or|and|by|on|in|within|before|after|please|if|at)\b",
    re.IGNORECASE,
)
_VALID_EMAIL_TOKEN_RE = re.compile(
    r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,12}$"
)
_TRAILING_CONTACT_FIELD_RE = re.compile(
    r"\s+(?:Phone|Tel|Telephone|Cell|Mobile|Fax|Gram|Web|Website|URL)\s*[:;].*$",
    re.IGNORECASE,
)


def _iter_block_lines(blk: Block) -> list[str]:
    if isinstance(blk, HeadingBlock):
        return (blk.text or "").splitlines()
    if isinstance(blk, (ParagraphBlock, QuoteBlock)):
        return _runs_text(blk.runs).splitlines()
    if isinstance(blk, ListBlock):
        lines: list[str] = []
        for it in blk.items:
            lines.extend(_runs_text(it.runs).splitlines())
        return lines
    if isinstance(blk, TableBlock):
        lines = []
        for row in blk.rows:
            for cell in row:
                lines.extend(_cell_display_text(cell).splitlines())
        return lines
    return []


def detect_scanned_page_ocr_warnings(
    blocks: list[Block],
    scanned_pages: set[int],
) -> dict[int, list[str]]:
    """
    Lightweight post-OCR sanity check on scanned pages: flags contact `Email:` / `E-mail:` lines
    whose extracted address is malformed (missing `@` or valid domain, e.g. `malakarmannsins adu`
    from a faded letterhead scan) so Review Studio warns the user instead of passing silently.
    """
    if not scanned_pages:
        return {}
    warnings_by_page: dict[int, list[str]] = {}
    seen_per_page: dict[int, set[str]] = {}
    for blk in blocks:
        if blk.page not in scanned_pages:
            continue
        for raw_line in _iter_block_lines(blk):
            line = raw_line.strip()
            if not line or "___" in line:
                continue
            m = _CONTACT_EMAIL_LINE_RE.search(line)
            if not m:
                continue
            val = _TRAILING_CONTACT_FIELD_RE.sub("", m.group("val")).strip()
            if not val:
                msg = f'Check scanned E-mail line ("{line[:70]}") — email address appears missing or faded.'
            else:
                if _PROSE_AFTER_EMAIL_VERB_RE.match(val) or len(val.split()) > 5:
                    continue
                parts = [p.strip(" \t.,;:()[]<>\"'") for p in re.split(r"[,;/]", val) if p.strip(" \t.,;:()[]<>\"'")]
                if parts and all(_VALID_EMAIL_TOKEN_RE.match(p) for p in parts):
                    continue
                msg = (
                    f'Check scanned E-mail address ("{m.group("lbl")}: {val[:55]}") — '
                    "missing '@' or valid domain from faded scan."
                )
            seen = seen_per_page.setdefault(blk.page, set())
            if msg not in seen:
                seen.add(msg)
                warnings_by_page.setdefault(blk.page, []).append(msg)
    return warnings_by_page


_NUMBERING_RE = re.compile(r"^(?:[\[(]?[1aAiI][.)\]]){1,5}$")


def _sanitize_numbering(pattern: str | None) -> str | None:
    """Only label patterns the compilers know ("1.", "(a)", "[1]", "1.a." ...)."""
    if not pattern:
        return None
    p = pattern.strip()
    if p == "1." or not _NUMBERING_RE.match(p):
        return None
    return p


def _plain_inline_text(runs: list[TextRun]) -> str:
    # Inline styling does not introduce word boundaries in either renderer.
    parts = []
    for run in runs:
        parts.append(run.text or "")
        if run.math_latex:
            parts.append(f" {run.math_latex} ")
        if run.footnote_text:
            parts.append(f" {run.footnote_text} ")
    return "".join(parts)


def extract_plain_text_from_blocks(blocks: list[Block]) -> str:
    parts: list[str] = []
    for blk in blocks:
        if isinstance(blk, HeadingBlock):
            parts.append(blk.text)
        elif isinstance(blk, (ParagraphBlock, QuoteBlock)):
            parts.append(_plain_inline_text(blk.runs))
        elif isinstance(blk, ListBlock):
            for item in blk.items:
                if item.number is not None:
                    first_txt = item.runs[0].text.lstrip() if item.runs else ""
                    num_s = str(item.number)
                    if not first_txt.startswith((num_s, f"({num_s})")):
                        parts.append(num_s)
                parts.append(_plain_inline_text(item.runs))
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
            if not blk.hide_label and not blk.source_field:
                parts.append(blk.label)
            if blk.options and not blk.source_field:
                parts.append(" ".join(blk.options))
            if blk.value and not blk.source_field:
                parts.append(blk.value)
    return " ".join(parts)


def compute_visible_label_hallucinations(native_text: str, blocks: list[Block]) -> list[str]:
    """
    Returns any visible `FormFieldBlock` labels (`not source_field` and `not hide_label`)
    containing content words absent from `native_text`. Enforces zero injected fake form copy.
    """
    native_words = {w.lower() for w in UNICODE_WORD_RE.findall(native_text or "")}
    if not native_words:
        return []
    bad: list[str] = []
    for blk in blocks:
        if not isinstance(blk, FormFieldBlock) or blk.source_field or blk.hide_label:
            continue
        words = [
            w.lower()
            for w in UNICODE_WORD_RE.findall(blk.label or "")
            if len(w) >= 3 and w.lower() not in _TITLE_STOPWORDS
        ]
        if words and any(w not in native_words for w in words):
            bad.append(blk.label)
    return bad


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
    extracted_words = [w.lower() for w in UNICODE_WORD_RE.findall(extracted_text)]
    if not native_words:
        return (1.0, 0, len(extracted_words), [])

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
    raw_ext = NUMERIC_TOKEN_RE.findall(extracted_text)
    ext_nums = [_normalize_numeric_token(n) for n in raw_ext if _normalize_numeric_token(n)]
    if not native_nums:
        return (1.0, 0, len(ext_nums), [])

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


def infer_inline_blank_spec(before: str, after: str) -> tuple[float, str, str]:
    """
    Shared inline fill-in blank classifier for BOTH PDF/UA-1 AcroForms (`compiler_typst.py`)
    and WCAG 2.1/2.2 AA fillable web forms (`compiler_html.py`).
    Returns `(width_em, field_type, accessible_label)` for an inline `____` blank in prose or table cells.
    """
    b_clean = re.sub(r"\s+", " ", re.sub(r"_{2,}", " ", before)).strip()
    a_clean = re.sub(r"\s+", " ", re.sub(r"_{2,}", " ", after)).strip()
    m_after_sig = re.match(
        r"^\s*\n\s*(Signature\s+of\s+[A-Za-z ]+?|[A-Z][A-Za-z'’ ]*\bsignature)(?=\s*(?:\n|OR\b|$))",
        after,
    )
    if m_after_sig:
        sig_tip = re.sub(r"\s+", " ", m_after_sig.group(1)).strip()
        return 9.5, "signature", sig_tip
    if b_clean.endswith(("$", "€", "£", "¥")):
        stem = b_clean[:-1].strip(" ,;:")
        words = stem.split()[-4:] if stem else []
        tip = (" ".join(words).strip(" ,;:") + " ($)") if words else "Amount ($)"
        return 5.8, "text", tip[:1].upper() + tip[1:]
    if re.search(r"\bon\s*\(date\)\s*:?\s*$", b_clean, re.IGNORECASE):
        if "received" in b_clean.lower():
            return 7.2, "date", "Date received (on date)"
        return 7.2, "date", "On (date)"
    m_paren = re.search(r"\(([^()\n]{3,60})\)\s*:?\s*$", b_clean)
    if m_paren:
        tip = m_paren.group(1).strip()
        if re.search(r"\bdate\b", tip, re.IGNORECASE):
            return 7.2, "date", tip[:1].upper() + tip[1:]
        return 9.5, "text", tip[:1].upper() + tip[1:]
    if re.search(r"\bdate\b\)?\s*:?\s*$", b_clean, re.IGNORECASE):
        return 7.2, "date", "Date"
    if a_clean.lower().startswith("district"):
        return 8.0, "text", "Judicial district"
    tail_words = b_clean.rstrip(": ").split()[-4:]
    tip = " ".join(tail_words) if tail_words else "Fill-in blank"
    return 9.0, "text", tip[:1].upper() + tip[1:]

