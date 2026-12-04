"""
Carries the source PDF's look into the rebuilt document, so a customer opens the
accessible file and recognises it as their own:

- `detect_document_style`: serif or sans body font, body size, paper size and
  justified text, measured from the native text layer (never guessed by the model).
- `native_word_colors` + `apply_native_colors`: words the source set in colour for
  emphasis (e.g. key terms in blue) are aligned word-by-word with the extracted
  blocks and keep that colour.
- `accessible_text_color`: darkens a source colour until it meets WCAG 4.5:1 on white.

Everything here is deterministic and only runs on pages whose text layer is trusted.
"""

from __future__ import annotations

import colorsys
import difflib
import re
from collections import Counter
from typing import Iterable

import fitz

from app.schemas import Block, DocumentStyle, ListBlock, ParagraphBlock, QuoteBlock, TextRun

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

# A page's colours are only transferred when this share of its extracted words
# lines up with the native text, so a poor match never paints the wrong words.
_MIN_ALIGNMENT = 0.8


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


def native_word_colors(page: fitz.Page) -> list[tuple[str, str | None]]:
    """(word key, colour or None) for every word on the page, in text-layer order."""
    out: list[tuple[str, str | None]] = []
    try:
        data = page.get_text("dict")
    except Exception:
        return out
    for block in data.get("blocks", []):
        if block.get("type") != 0:
            continue
        for ln in block.get("lines", []):
            for span in ln.get("spans", []):
                if classify_font_family(span.get("font", "")) == "symbol":
                    continue
                color = _chromatic_hex(int(span.get("color", 0) or 0))
                for tok in (span.get("text") or "").split():
                    key = _word_key(tok)
                    if key:
                        out.append((key, color))
    return out


def _run_lists(blocks: list[Block]) -> list[tuple[object, str]]:
    """(owner, attribute) pairs whose `.runs` hold body text eligible for colour."""
    owners: list[tuple[object, str]] = []
    for blk in blocks:
        if isinstance(blk, (ParagraphBlock, QuoteBlock)):
            owners.append((blk, "runs"))
        elif isinstance(blk, ListBlock):
            for item in blk.items:
                owners.append((item, "runs"))
    return owners


def _split_run_by_color(run: TextRun, tokens: list[str], colors: list[str | None]) -> list[TextRun]:
    # Whitespace between two words of the same colour shares it; otherwise it is plain.
    resolved: list[str | None] = list(colors)
    for i, tok in enumerate(tokens):
        if tok.isspace():
            before = next((resolved[j] for j in range(i - 1, -1, -1) if not tokens[j].isspace()), None)
            after = next((colors[j] for j in range(i + 1, len(tokens)) if not tokens[j].isspace()), None)
            resolved[i] = before if (before is not None and before == after) else None

    segments: list[tuple[str, str | None]] = []
    for tok, col in zip(tokens, resolved):
        if segments and segments[-1][1] == col:
            segments[-1] = (segments[-1][0] + tok, col)
        else:
            segments.append((tok, col))

    if len(segments) == 1:
        return [run.model_copy(update={"color": segments[0][1]})]

    out: list[TextRun] = []
    for idx, (text, col) in enumerate(segments):
        is_last = idx == len(segments) - 1
        # A footnote belongs after the run's last word only, never repeated per segment.
        out.append(
            run.model_copy(
                update={
                    "text": text,
                    "color": col,
                    "footnote_text": run.footnote_text if is_last else None,
                }
            )
        )
    return out


def apply_native_colors(blocks: list[Block], native_words: list[tuple[str, str | None]]) -> int:
    """
    Colours the words of `blocks` (one page) that the source printed in colour.
    Returns how many words were coloured; 0 when the page does not line up well enough.
    """
    if not native_words or not any(c for _, c in native_words):
        return 0

    owners = _run_lists(blocks)
    # Per run: tokens, per-token colour slot, eligibility; plus the global key sequence.
    run_tokens: list[tuple[object, str, int, list[str], list[str | None], bool]] = []
    keys: list[str] = []
    key_slots: list[tuple[int, int]] = []  # (run_tokens index, token index)

    for owner, attr in owners:
        runs: list[TextRun] = getattr(owner, attr)
        for r_idx, run in enumerate(runs):
            text = run.text or ""
            tokens = _TOKEN_RE.findall(text) if text else []
            eligible = bool(tokens) and not (run.href or run.code or run.math_latex)
            entry_idx = len(run_tokens)
            run_tokens.append((owner, attr, r_idx, tokens, [None] * len(tokens), eligible))
            for t_idx, tok in enumerate(tokens):
                if tok.isspace():
                    continue
                key = _word_key(tok)
                if key:
                    keys.append(key)
                    key_slots.append((entry_idx, t_idx))

    if not keys:
        return 0

    native_keys = [k for k, _ in native_words]
    matcher = difflib.SequenceMatcher(None, keys, native_keys, autojunk=False)
    blocks_matched = matcher.get_matching_blocks()
    matched = sum(m.size for m in blocks_matched)
    if matched / len(keys) < _MIN_ALIGNMENT:
        return 0

    colored = 0
    for m in blocks_matched:
        for off in range(m.size):
            color = native_words[m.b + off][1]
            if not color:
                continue
            entry_idx, t_idx = key_slots[m.a + off]
            if run_tokens[entry_idx][5]:
                run_tokens[entry_idx][4][t_idx] = color
                colored += 1

    if not colored:
        return 0

    # Rebuild every run list that gained colour
    rebuilt: dict[int, list[TextRun]] = {}
    for owner, attr, r_idx, tokens, colors, _eligible in run_tokens:
        runs: list[TextRun] = getattr(owner, attr)
        key = id(owner)
        if key not in rebuilt:
            rebuilt[key] = []
        run = runs[r_idx]
        if any(colors):
            rebuilt[key].extend(_split_run_by_color(run, tokens, colors))
        else:
            rebuilt[key].append(run)
    for owner, attr in owners:
        if id(owner) in rebuilt:
            setattr(owner, attr, rebuilt[id(owner)])
    return colored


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
