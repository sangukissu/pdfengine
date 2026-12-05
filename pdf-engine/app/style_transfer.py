"""
Carries the source PDF's look into the rebuilt document, so a customer opens the
accessible file and recognises it as their own:

- `detect_document_style`: serif or sans body font, body size, paper size and
  justified text, measured from the native text layer (never guessed by the model).
- `native_word_styles` + `apply_native_styles`: words the source set in colour, bold
  or italic (including non-header table cells) are aligned word-by-word with the
  extracted blocks and keep that emphasis; dash-for-quote OCR glitches (`–Hub–`, `‑1‑`)
  are repaired from the exact native token.
- `accessible_text_color`: darkens a source colour until it meets WCAG 4.5:1 on white.

Everything here is deterministic and only runs on pages whose text layer is trusted.
"""

from __future__ import annotations

import colorsys
import difflib
import re
from collections import Counter
from dataclasses import dataclass
from typing import Iterable

import fitz

from app.schemas import (
    Block,
    DocumentStyle,
    ListBlock,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)

_MONO_HINTS = ("courier", "mono", "consolas", "menlo", "inconsolata", "lucidaconsole")
_SYMBOL_HINTS = ("symbol", "wingding", "webding", "dingbat", "zapf", "mtextra", "marlett")
_STRONG_SERIF = (
    "times", "palatino", "georgia", "garamond", "cambria", "baskerville", "caslon",
    "bodoni", "didot", "bookantiqua", "minion",
)
_SANS_HINTS = (
    "sans", "arial", "helvetica", "calibri", "verdana", "segoe", "tahoma", "inter",
    "roboto", "lato", "gill", "futura", "franklin", "trebuchet", "candara", "corbel",
    "aptos", "myriad", "frutiger", "univers", "avenir", "montserrat", "poppins",
    "nunito", "arimo", "opensans", "sourcesans", "worksans", "raleway", "ubuntu",
    "century gothic", "centurygothic", "lucidagrande", "lucidasans", "geneva",
)
_SERIF_HINTS = (
    "serif", "times", "georgia", "garamond", "cambria", "palatino", "antiqua", "bookman",
    "minion", "roman", "century", "baskerville", "caslon", "didot", "bodoni", "constantia",
    "charter", "cmr", "lmroman", "nimbusrom", "utopia", "sabon", "perpetua", "goudy",
    "rockwell", "tinos", "merriweather", "crimson", "libre", "playfair", "lora", "spectral",
    "pt serif", "ptserif", "sylfaen", "bookantiqua", "cochin", "hoefler", "plantin",
)

# Pages measured for style (enough for a stable vote, cheap on 50-page jobs)
_STYLE_SAMPLE_PAGES = 12
# Calibrated on real files: justified bodies score 0.79-0.94, ragged-right 0.26-0.28
_JUSTIFY_FLUSH_RATIO = 0.6
_JUSTIFY_MIN_LINES = 12

_PAPER_SIZES: tuple[tuple[str, float, float], ...] = (
    ("us-letter", 612.0, 792.0),
    ("a4", 595.28, 841.89),
    ("us-legal", 612.0, 1008.0),
)

_WORD_KEY_RE = re.compile(r"[^\w]+", re.UNICODE)
_TOKEN_RE = re.compile(r"\s+|\S+")
_HEX_RE = re.compile(r"^#[0-9a-f]{6}$")

# A page's styles are only transferred when this share of its extracted words
# lines up with the native text, so a poor match never paints the wrong words.
_MIN_ALIGNMENT = 0.8
# Skip transferring bold/italic when the page's base font itself is mostly bold or italic
# (e.g. display brochures at 77% bold).
_MAX_EMPHASIS_RATIO = 0.60

_EDGE_DASHES = frozenset("-\u2010\u2011\u2012\u2013\u2014")
_OPEN_QUOTES = frozenset('“"‘')
_CLOSE_QUOTES = frozenset('”"’')
_TOKEN_EDGE_RE = re.compile(r"^([^\w]*)(.*?)([^\w]*)$", re.UNICODE)


@dataclass(frozen=True)
class NativeWordStyle:
    key: str
    raw: str
    color: str | None = None
    bold: bool = False
    italic: bool = False


def _bare_font_name(name: str) -> str:
    return (name or "").split("+")[-1].lower().replace("-", "").replace("_", "")


def classify_font_family(name: str) -> str | None:
    """Returns "serif", "sans", "mono", "symbol" or None when the font name says nothing."""
    bare = _bare_font_name(name)
    if not bare:
        return None
    if any(h in bare for h in _SYMBOL_HINTS):
        return "symbol"
    if any(h in bare for h in _MONO_HINTS):
        return "mono"
    # Unambiguous serif families first ("Palatino" contains "lato", a sans family)
    if any(h in bare for h in _STRONG_SERIF):
        return "serif"
    # "sans" before "serif": "Noto Sans", "DejaVu Sans", "PT Sans" are sans even though
    # their families also ship serif cuts.
    if any(h.replace(" ", "") in bare for h in _SANS_HINTS):
        return "sans"
    if any(h.replace(" ", "") in bare for h in _SERIF_HINTS):
        return "serif"
    return None


def _paper_for(rect: fitz.Rect) -> str | None:
    w, h = sorted((float(rect.width), float(rect.height)))
    for name, pw, ph in _PAPER_SIZES:
        if abs(w - pw) <= 4.0 and abs(h - ph) <= 4.0:
            return name
    return None


def detect_document_style(doc: fitz.Document, page_numbers: Iterable[int]) -> DocumentStyle | None:
    """
    Measures the look of the given 1-based pages (pass only pages with a trusted text
    layer). Returns None when there is too little native text to say anything.
    """
    family_chars: Counter[str] = Counter()
    size_chars: Counter[float] = Counter()
    papers: Counter[str] = Counter()
    flush_lines = 0
    wide_lines = 0

    for pnum in list(page_numbers)[:_STYLE_SAMPLE_PAGES]:
        try:
            page = doc[pnum - 1]
            data = page.get_text("dict")
        except Exception:
            continue
        paper = _paper_for(page.rect)
        if paper:
            papers[paper] += 1

        for block in data.get("blocks", []):
            if block.get("type") != 0:
                continue
            lines = [
                ln for ln in block.get("lines", [])
                if "".join(s.get("text", "") for s in ln.get("spans", [])).strip()
            ]
            for ln in lines:
                for span in ln.get("spans", []):
                    n = len((span.get("text") or "").strip())
                    if not n:
                        continue
                    fam = classify_font_family(span.get("font", ""))
                    if fam in ("serif", "sans"):
                        family_chars[fam] += n
                    if fam != "symbol":
                        size_chars[round(float(span.get("size", 0)) * 2) / 2] += n

            # Justification: in a block of 3+ lines, do the full-width lines (all but the
            # last) end exactly at the block's right edge?
            if len(lines) >= 3:
                right = max(ln["bbox"][2] for ln in lines)
                left = min(ln["bbox"][0] for ln in lines)
                width = right - left
                if width <= 0:
                    continue
                for ln in lines[:-1]:
                    if (ln["bbox"][2] - ln["bbox"][0]) < 0.6 * width:
                        continue
                    wide_lines += 1
                    if ln["bbox"][2] >= right - 1.5:
                        flush_lines += 1

    total_family = sum(family_chars.values())
    total_size = sum(size_chars.values())
    if total_family < 200 and total_size < 200:
        return None

    font_family = "sans"
    if total_family and family_chars["serif"] / total_family >= 0.6:
        font_family = "serif"

    body_size: float | None = None
    if size_chars:
        body_size = max(9.0, min(13.0, size_chars.most_common(1)[0][0]))

    justify = wide_lines >= _JUSTIFY_MIN_LINES and (flush_lines / wide_lines) >= _JUSTIFY_FLUSH_RATIO
    paper = papers.most_common(1)[0][0] if papers else None

    return DocumentStyle(
        font_family=font_family,  # type: ignore[arg-type]
        body_size_pt=body_size,
        justify=justify,
        paper=paper,  # type: ignore[arg-type]
    )


def _word_key(token: str) -> str:
    return _WORD_KEY_RE.sub("", token.lower())


def _chromatic_hex(color_int: int) -> str | None:
    """Keeps real colours only: black, greys and near-white are not emphasis."""
    r = ((color_int >> 16) & 0xFF) / 255.0
    g = ((color_int >> 8) & 0xFF) / 255.0
    b = (color_int & 0xFF) / 255.0
    _h, lightness, saturation = colorsys.rgb_to_hls(r, g, b)
    if saturation < 0.3 or lightness < 0.12 or lightness > 0.92:
        return None
    return f"#{color_int & 0xFFFFFF:06x}"


def native_word_styles(page: fitz.Page) -> list[NativeWordStyle]:
    """
    Whole-word `(key, raw, color, bold, italic)` in text-layer order.
    Adjacent non-whitespace spans on the same line are merged into one word (handling kerning
    splits and single-letter styling typos) using majority alphanumeric-character voting.
    """
    out: list[NativeWordStyle] = []
    try:
        data = page.get_text("dict")
    except Exception:
        return out

    chunks: list[tuple[str, str | None, bool, bool]] = []

    def _flush() -> None:
        if not chunks:
            return
        raw = "".join(c[0] for c in chunks)
        key = _word_key(raw)
        if key:
            total_w = 0
            bold_w = 0
            italic_w = 0
            color_counts: Counter[str] = Counter()
            for text_part, col, is_b, is_i in chunks:
                w = sum(1 for ch in text_part if ch.isalnum())
                total_w += w
                if is_b:
                    bold_w += w
                if is_i:
                    italic_w += w
                if col:
                    color_counts[col] += w
            if total_w == 0:
                for text_part, col, is_b, is_i in chunks:
                    w = len(text_part)
                    total_w += w
                    if is_b:
                        bold_w += w
                    if is_i:
                        italic_w += w
                    if col:
                        color_counts[col] += w
            chosen_color: str | None = None
            if color_counts:
                top_col, top_w = color_counts.most_common(1)[0]
                if top_w * 2 >= total_w:
                    chosen_color = top_col
            out.append(
                NativeWordStyle(
                    key=key,
                    raw=raw,
                    color=chosen_color,
                    bold=bold_w * 2 > total_w,
                    italic=italic_w * 2 > total_w,
                )
            )
        chunks.clear()

    for block in data.get("blocks", []):
        if block.get("type") != 0:
            continue
        for ln in block.get("lines", []):
            for span in ln.get("spans", []):
                if classify_font_family(span.get("font", "")) == "symbol":
                    _flush()
                    continue
                txt = span.get("text") or ""
                if not txt:
                    continue
                color = _chromatic_hex(int(span.get("color", 0) or 0))
                flags = int(span.get("flags", 0) or 0)
                is_bold = bool(flags & 16)
                is_italic = bool(flags & 2)
                for part in _TOKEN_RE.findall(txt):
                    if part.isspace():
                        _flush()
                    else:
                        chunks.append((part, color, is_bold, is_italic))
            _flush()
    return out


def native_word_colors(page: fitz.Page) -> list[tuple[str, str | None]]:
    """(word key, colour or None) for every word on the page, in text-layer order."""
    return [(w.key, w.color) for w in native_word_styles(page)]


def _repair_dash_quotes(ext_tok: str, nat_raw: str) -> str:
    """
    Repairs OCR/vision dash-for-quote glitches (`–The`, `Hub–`, `‑1‑`) back to the native
    quotation mark (`“The`, `Hub”`, `“1”`) when the core word matches identically and the
    native token carries a quote rather than a dash at that exact edge.
    """
    if not ext_tok or not nat_raw:
        return ext_tok
    if not any(ch in _EDGE_DASHES for ch in (ext_tok[0], ext_tok[-1])) and not any(
        ch in _EDGE_DASHES for ch in ext_tok
    ):
        return ext_tok
    em = _TOKEN_EDGE_RE.match(ext_tok)
    nm = _TOKEN_EDGE_RE.match(nat_raw)
    if not em or not nm:
        return ext_tok
    e_lead, e_core, e_trail = em.groups()
    n_lead, n_core, n_trail = nm.groups()
    if not e_core or e_core.lower() != n_core.lower():
        return ext_tok

    if e_lead and e_lead[-1] in _EDGE_DASHES and (not n_lead or n_lead[-1] not in _EDGE_DASHES):
        nq = next((c for c in reversed(n_lead) if c in _OPEN_QUOTES), None)
        if nq is not None:
            e_lead = e_lead[:-1] + nq
    if e_trail and e_trail[0] in _EDGE_DASHES and (not n_trail or n_trail[0] not in _EDGE_DASHES):
        nq = next((c for c in n_trail if c in _CLOSE_QUOTES), None)
        if nq is not None:
            e_trail = nq + e_trail[1:]
    return e_lead + e_core + e_trail


def _collect_style_owners(
    blocks: list[Block], *, include_tables: bool
) -> list[tuple[object, list[TextRun], bool, bool]]:
    """
    Returns `(owner, runs, is_table_cell, is_header_cell)` tuples in document reading order.
    For table cells without `.runs`, synthesizes a temporary `[TextRun(text=cell.text)]`
    that is only persisted onto `cell.runs` if a body cell actually gains inline styling.
    """
    owners: list[tuple[object, list[TextRun], bool, bool]] = []
    for blk in blocks:
        if isinstance(blk, (ParagraphBlock, QuoteBlock)):
            owners.append((blk, blk.runs, False, False))
        elif isinstance(blk, ListBlock):
            for item in blk.items:
                owners.append((item, item.runs, False, False))
        elif include_tables and isinstance(blk, TableBlock):
            for r_idx, row in enumerate(blk.rows):
                for c_idx, cell in enumerate(row):
                    is_hdr = (
                        r_idx < blk.header_rows
                        or cell.is_header
                        or cell.header_scope in ("col", "row", "both")
                        or (blk.has_row_headers and c_idx == 0)
                    )
                    runs = cell.runs if cell.runs is not None else [TextRun(text=cell.text or "")]
                    owners.append((cell, runs, True, is_hdr))
    return owners


def _split_run_by_style(
    run: TextRun,
    tokens: list[str],
    styles: list[tuple[str | None, bool, bool]],
) -> list[TextRun]:
    """Splits a run when tokens inside it gained different `(color, bold, italic)` attributes."""
    resolved: list[tuple[str | None, bool, bool]] = list(styles)
    for i, tok in enumerate(tokens):
        if tok.isspace():
            before = next((resolved[j] for j in range(i - 1, -1, -1) if not tokens[j].isspace()), None)
            after = next((styles[j] for j in range(i + 1, len(tokens)) if not tokens[j].isspace()), None)
            col = (
                before[0]
                if (before is not None and after is not None and before[0] is not None and before[0] == after[0])
                else run.color
            )
            bold = (
                True
                if (before is not None and after is not None and before[1] and after[1])
                else run.bold
            )
            italic = (
                True
                if (before is not None and after is not None and before[2] and after[2])
                else run.italic
            )
            resolved[i] = (col, bold, italic)

    segments: list[tuple[str, tuple[str | None, bool, bool]]] = []
    for tok, st in zip(tokens, resolved):
        if segments and segments[-1][1] == st:
            segments[-1] = (segments[-1][0] + tok, st)
        else:
            segments.append((tok, st))

    if len(segments) == 1:
        text, (col, bold, italic) = segments[0]
        return [run.model_copy(update={"text": text, "color": col, "bold": bold, "italic": italic})]

    out: list[TextRun] = []
    for idx, (text, (col, bold, italic)) in enumerate(segments):
        is_last = idx == len(segments) - 1
        # A footnote belongs after the run's last word only, never repeated per segment.
        out.append(
            run.model_copy(
                update={
                    "text": text,
                    "color": col,
                    "bold": bold,
                    "italic": italic,
                    "footnote_text": run.footnote_text if is_last else None,
                }
            )
        )
    return out


def _align_and_apply_styles(
    blocks: list[Block],
    native_words: list[NativeWordStyle],
    *,
    include_tables: bool,
) -> tuple[bool, int]:
    owners = _collect_style_owners(blocks, include_tables=include_tables)
    if not owners:
        return True, 0

    total_native = len(native_words)
    bold_ratio = sum(1 for w in native_words if w.bold) / total_native
    italic_ratio = sum(1 for w in native_words if w.italic) / total_native
    allow_bold = 0.0 < bold_ratio < _MAX_EMPHASIS_RATIO
    allow_italic = 0.0 < italic_ratio < _MAX_EMPHASIS_RATIO
    allow_color = any(w.color for w in native_words)

    # Per run entry:
    # (owner_idx, r_idx, run, tokens, styles, eligible_style, eligible_color, eligible_quote, changed_style, changed_text)
    run_entries: list[list[object]] = []
    keys: list[str] = []
    key_slots: list[tuple[int, int]] = []  # (run_entries index, token index)

    for o_idx, (_owner, runs, _is_cell, is_hdr) in enumerate(owners):
        for r_idx, run in enumerate(runs):
            text = run.text or ""
            tokens = _TOKEN_RE.findall(text) if text else []
            base_ok = bool(tokens) and not (run.code or run.math_latex)
            eligible_style = base_ok and not is_hdr
            eligible_color = eligible_style and not run.href
            eligible_quote = base_ok and not run.href
            base_style = (run.color, run.bold, run.italic)
            entry_idx = len(run_entries)
            run_entries.append(
                [
                    o_idx,
                    r_idx,
                    run,
                    tokens,
                    [base_style] * len(tokens),
                    eligible_style,
                    eligible_color,
                    eligible_quote,
                    False,
                    False,
                ]
            )
            for t_idx, tok in enumerate(tokens):
                if tok.isspace():
                    continue
                key = _word_key(tok)
                if key:
                    keys.append(key)
                    key_slots.append((entry_idx, t_idx))

    if not keys:
        return True, 0

    native_keys = [w.key for w in native_words]
    matcher = difflib.SequenceMatcher(None, keys, native_keys, autojunk=False)
    blocks_matched = matcher.get_matching_blocks()
    matched = sum(m.size for m in blocks_matched)
    if matched / len(keys) < _MIN_ALIGNMENT:
        return False, 0

    applied = 0
    for m in blocks_matched:
        for off in range(m.size):
            nw = native_words[m.b + off]
            entry_idx, t_idx = key_slots[m.a + off]
            entry = run_entries[entry_idx]
            tokens = entry[3]
            styles = entry[4]
            eligible_style = bool(entry[5])
            eligible_color = bool(entry[6])
            eligible_quote = bool(entry[7])

            # 1. Dash-for-quote repair
            if eligible_quote:
                orig_tok = tokens[t_idx]  # type: ignore[index]
                fixed_tok = _repair_dash_quotes(orig_tok, nw.raw)
                if fixed_tok != orig_tok:
                    tokens[t_idx] = fixed_tok  # type: ignore[index]
                    entry[9] = True
                    applied += 1

            # 2. Additive color, bold, italic transfer
            cur_col, cur_bold, cur_italic = styles[t_idx]  # type: ignore[index]
            new_col = nw.color if (allow_color and eligible_color and nw.color) else cur_col
            new_bold = True if (allow_bold and eligible_style and nw.bold) else cur_bold
            new_italic = True if (allow_italic and eligible_style and nw.italic) else cur_italic
            if (new_col, new_bold, new_italic) != (cur_col, cur_bold, cur_italic):
                styles[t_idx] = (new_col, new_bold, new_italic)  # type: ignore[index]
                entry[8] = True
                applied += 1

    if not applied:
        return True, 0

    owner_changed_style: dict[int, bool] = {}
    owner_changed_text: dict[int, bool] = {}
    owner_runs: dict[int, list[TextRun]] = {}
    for entry in run_entries:
        o_idx = int(entry[0])  # type: ignore[arg-type]
        run: TextRun = entry[2]  # type: ignore[assignment]
        tokens: list[str] = entry[3]  # type: ignore[assignment]
        styles: list[tuple[str | None, bool, bool]] = entry[4]  # type: ignore[assignment]
        ch_style = bool(entry[8])
        ch_text = bool(entry[9])
        if ch_style:
            owner_changed_style[o_idx] = True
        if ch_text:
            owner_changed_text[o_idx] = True
        bucket = owner_runs.setdefault(o_idx, [])
        if ch_style or ch_text:
            bucket.extend(_split_run_by_style(run, tokens, styles))
        else:
            bucket.append(run)

    for o_idx, (owner, _orig_runs, is_cell, is_hdr) in enumerate(owners):
        ch_s = owner_changed_style.get(o_idx, False)
        ch_t = owner_changed_text.get(o_idx, False)
        if not ch_s and not ch_t:
            continue
        new_runs = owner_runs[o_idx]
        if is_cell:
            assert isinstance(owner, TableCell)
            joined = "".join(r.text or "" for r in new_runs)
            if ch_t:
                owner.text = joined
            if ch_s and not is_hdr:
                owner.runs = new_runs
                if not owner.text:
                    owner.text = joined
            elif owner.runs is not None:
                owner.runs = new_runs
        else:
            setattr(owner, "runs", new_runs)

    return True, applied


def apply_native_styles(blocks: list[Block], native_words: list[NativeWordStyle]) -> int:
    """
    Transfers source colour, bold and italic emphasis (additively, guarded against all-bold
    or zero-flag fonts) and repairs dash-for-quote glitches across body blocks and non-header
    table cells. Falls back to body-only alignment if a table's PDF text order differs.
    """
    if not native_words:
        return 0
    has_tables = any(isinstance(b, TableBlock) for b in blocks)
    aligned, count = _align_and_apply_styles(blocks, native_words, include_tables=has_tables)
    if not aligned and has_tables:
        _, count = _align_and_apply_styles(blocks, native_words, include_tables=False)
    return count


def apply_native_colors(blocks: list[Block], native_words: list[tuple[str, str | None]]) -> int:
    """
    Colours the words of `blocks` (one page) that the source printed in colour.
    Returns how many words were coloured; 0 when the page does not line up well enough.
    """
    if not native_words or not any(c for _, c in native_words):
        return 0
    wrapped = [NativeWordStyle(key=k, raw=k, color=c) for k, c in native_words]
    return apply_native_styles(blocks, wrapped)


def _relative_luminance(r: float, g: float, b: float) -> float:
    def ch(c: float) -> float:
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def accessible_text_color(hex_color: str | None, min_contrast: float = 4.5) -> str | None:
    """Same hue, darkened until it reaches `min_contrast` against white (WCAG 1.4.3)."""
    if not hex_color or not _HEX_RE.match(hex_color.lower()):
        return None
    v = int(hex_color[1:], 16)
    r, g, b = ((v >> 16) & 0xFF) / 255.0, ((v >> 8) & 0xFF) / 255.0, (v & 0xFF) / 255.0
    h, lightness, s = colorsys.rgb_to_hls(r, g, b)
    for _ in range(60):
        lum = _relative_luminance(r, g, b)
        if 1.05 / (lum + 0.05) >= min_contrast:
            break
        lightness = max(0.0, lightness - 0.02)
        r, g, b = colorsys.hls_to_rgb(h, lightness, s)
    return "#{:02x}{:02x}{:02x}".format(round(r * 255), round(g * 255), round(b * 255))


def sanitize_color(value: str | None) -> str | None:
    if not value:
        return None
    v = value.strip().lower()
    return v if _HEX_RE.match(v) else None
