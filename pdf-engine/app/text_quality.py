from __future__ import annotations

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from typing import Literal

import pymupdf as fitz

from app.tex_fonts import decode_tex_span

TextLayerTrust = Literal[
    "high",
    "untrusted_mojibake",
    "untrusted_dirty_ocr",
    "none_scanned",
    "none_vector_text",
    "blank",
]

# Scripts verified against the container font stack (Noto Core + Noto CJK + Inter + DejaVu + Liberation)
SUPPORTED_SCRIPTS: frozenset[str] = frozenset(
    {
        "Latin",
        "Arabic",
        "Hebrew",
        "CJK",
        "Cyrillic",
        "Greek",
        "Devanagari",
        "Thai",
    }
)

# Common Microsoft Word / Symbol / Wingdings Private Use Area bullet & icon codepoints
_WORD_BULLET_PUA_START = 0xF020
_WORD_BULLET_PUA_END = 0xF0FF

# Standard PDF Type 1 Base-14 font names that have well-defined built-in encodings without /ToUnicode
_STANDARD_14_PREFIXES = (
    "helvetica",
    "times",
    "courier",
    "symbol",
    "zapfdingbats",
)

_BATES_RE = re.compile(r"^[A-Z]{2,12}[-_\s]?\d{4,12}$")
_PAGE_NUM_RE = re.compile(
    r"^(?:(?:page|pg\.?|p\.?)\s*\d{1,5}(?:\s*(?:of|/)\s*\d{1,5})?|[-–—]?\s*\d{1,5}\s*[-–—]?)$",
    re.IGNORECASE,
)
_DIGIT_NORM_RE = re.compile(r"\d+")
_TOUNICODE_BAD_HEX_RE = re.compile(rb"<(?:FFFD|0000|E[0-9A-Fa-f]{3}|F[0-8][0-9A-Fa-f]{2})>")
_NOISY_CHAR_RE = re.compile(r"[|~^`¬¦§¤¨´¸]")


@dataclass
class PageTextQuality:
    page: int
    trust: TextLayerTrust
    char_count: int = 0
    non_ws_char_count: int = 0
    raster_image_count: int = 0
    raster_coverage: float = 0.0
    drawing_count: int = 0
    invisible_char_ratio: float = 0.0
    mojibake_char_ratio: float = 0.0
    broken_tounicode_fonts: list[str] = field(default_factory=list)
    noisy_ocr_score: float = 0.0
    scripts: list[str] = field(default_factory=list)
    has_unsupported_scripts: bool = False
    has_embedded_scan_candidate: bool = False
    has_math_notation: bool = False
    reasons: list[str] = field(default_factory=list)

    @property
    def is_scanned_like(self) -> bool:
        return self.trust in ("none_scanned", "untrusted_dirty_ocr")


def _classify_char_script(ch: str) -> str | None:
    """
    Classifies a Unicode letter character into a canonical script name.
    Returns None for non-letters (punctuation, digits, spaces, symbols) and PUA characters.
    """
    cp = ord(ch)
    # Exclude Private Use Area (handled as mojibake, not a real script)
    if (0xE000 <= cp <= 0xF8FF) or (0xF0000 <= cp <= 0xFFFFD) or (0x100000 <= cp <= 0x10FFFD):
        return None
    # Exclude mathematical alphanumeric symbols & letterlike symbols (e.g. ℝ, ℕ, ℓ, italic math vars)
    if (0x2100 <= cp <= 0x214F) or (0x1D400 <= cp <= 0x1D7FF):
        return None
    if not unicodedata.category(ch).startswith("L"):
        return None

    if (
        (0x0041 <= cp <= 0x005A)
        or (0x0061 <= cp <= 0x007A)
        or (0x00C0 <= cp <= 0x02FF)  # Latin-1, Latin Ext-A/B, IPA Extensions, Spacing Modifier Letters
        or (0x1D00 <= cp <= 0x1DBF)  # Phonetic Extensions
        or (0x1E00 <= cp <= 0x1EFF)  # Latin Extended Additional
        or (0x2C60 <= cp <= 0x2C7F)
        or (0xA720 <= cp <= 0xA7FF)
        or (0xFB00 <= cp <= 0xFB06)  # Standard Latin ligatures (ff, fi, fl, ffi, ffl, st)
    ):
        return "Latin"
    if (
        (0x0600 <= cp <= 0x06FF)
        or (0x0750 <= cp <= 0x077F)
        or (0x08A0 <= cp <= 0x08FF)
        or (0xFB50 <= cp <= 0xFDFF)
        or (0xFE70 <= cp <= 0xFEFF)
    ):
        return "Arabic"
    if (0x0590 <= cp <= 0x05FF) or (0xFB1D <= cp <= 0xFB4F):
        return "Hebrew"
    if (
        (0x4E00 <= cp <= 0x9FFF)
        or (0x3400 <= cp <= 0x4DBF)
        or (0xF900 <= cp <= 0xFAFF)
        or (0x20000 <= cp <= 0x2A6DF)
        or (0x3040 <= cp <= 0x309F)  # Hiragana
        or (0x30A0 <= cp <= 0x30FF)  # Katakana
        or (0x31F0 <= cp <= 0x31FF)  # Katakana Ext
        or (0xAC00 <= cp <= 0xD7AF)  # Hangul Syllables
        or (0x1100 <= cp <= 0x11FF)  # Hangul Jamo
        or (0x3130 <= cp <= 0x318F)  # Hangul Compat
    ):
        return "CJK"
    if (0x0400 <= cp <= 0x052F) or (0x2DE0 <= cp <= 0x2DFF) or (0xA640 <= cp <= 0xA69F):
        return "Cyrillic"
    if (0x0370 <= cp <= 0x03FF) or (0x1F00 <= cp <= 0x1FFF):
        return "Greek"
    if (0x0900 <= cp <= 0x097F) or (0xA8E0 <= cp <= 0xA8FF):
        return "Devanagari"
    if 0x0E00 <= cp <= 0x0E7F:
        return "Thai"

    # Recognizable rare / unsupported scripts outside our verified container font stack
    if 0x1000 <= cp <= 0x109F:
        return "Myanmar"
    if 0x1780 <= cp <= 0x17FF:
        return "Khmer"
    if 0x0F00 <= cp <= 0x0FFF:
        return "Tibetan"
    if 0x1200 <= cp <= 0x137F:
        return "Ethiopic"
    if 0x0D80 <= cp <= 0x0DFF:
        return "Sinhala"
    if 0x0E80 <= cp <= 0x0EFF:
        return "Lao"
    if 0x10A0 <= cp <= 0x10FF:
        return "Georgian"
    if 0x0530 <= cp <= 0x058F:
        return "Armenian"
    if 0x0700 <= cp <= 0x074F:
        return "Syriac"
    if 0x13A0 <= cp <= 0x13FF:
        return "Cherokee"
    if 0x1400 <= cp <= 0x167F:
        return "Canadian_Aboriginal"
    if 0x0980 <= cp <= 0x09FF:
        return "Bengali"
    if 0x0B80 <= cp <= 0x0BFF:
        return "Tamil"
    if 0x0C00 <= cp <= 0x0C7F:
        return "Telugu"
    if 0x0C80 <= cp <= 0x0CFF:
        return "Kannada"
    if 0x0D00 <= cp <= 0x0D7F:
        return "Malayalam"
    if 0x0A80 <= cp <= 0x0AFF:
        return "Gujarati"
    if 0x0A00 <= cp <= 0x0A7F:
        return "Gurmukhi"
    return "Other"


def detect_scripts(text: str, *, min_chars: int = 2) -> tuple[list[str], bool]:
    """
    Detects Unicode scripts present in `text`.
    Returns `(detected_scripts, has_unsupported_scripts)`.
    """
    counts: Counter[str] = Counter()
    for ch in text:
        script = _classify_char_script(ch)
        if script:
            counts[script] += 1

    if not counts:
        return [], False

    # Keep scripts with >= min_chars letters (or >=1 if the entire string is tiny)
    total_letters = sum(counts.values())
    effective_min = 1 if total_letters < min_chars else min_chars

    detected = [
        name
        for name, cnt in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
        if cnt >= effective_min
    ]
    if not detected:
        top_script = counts.most_common(1)[0][0]
        detected = [top_script]

    has_unsupported = any(s not in SUPPORTED_SCRIPTS for s in detected)
    return detected, has_unsupported


def _compute_rect_union_coverage(page_rect: fitz.Rect, bboxes: list[tuple[float, float, float, float]]) -> float:
    """
    Computes exact union coverage fraction [0.0, 1.0] of axis-aligned rectangles clipped to page_rect
    using coordinate compression (fast and exact for typical page image counts).
    """
    pw = float(page_rect.width)
    ph = float(page_rect.height)
    page_area = pw * ph
    if page_area <= 0.0 or not bboxes:
        return 0.0

    clipped: list[tuple[float, float, float, float]] = []
    xs_set: set[float] = set()
    ys_set: set[float] = set()

    px0, py0, px1, py1 = float(page_rect.x0), float(page_rect.y0), float(page_rect.x1), float(page_rect.y1)
    for bx0, by0, bx1, by1 in bboxes[:128]:
        x0 = max(px0, min(px1, float(bx0)))
        y0 = max(py0, min(py1, float(by0)))
        x1 = max(px0, min(px1, float(bx1)))
        y1 = max(py0, min(py1, float(by1)))
        if x1 > x0 and y1 > y0:
            clipped.append((x0, y0, x1, y1))
            xs_set.add(x0)
            xs_set.add(x1)
            ys_set.add(y0)
            ys_set.add(y1)

    if not clipped:
        return 0.0

    xs = sorted(xs_set)
    ys = sorted(ys_set)
    covered_area = 0.0

    for i in range(len(xs) - 1):
        cx0, cx1 = xs[i], xs[i + 1]
        dx = cx1 - cx0
        if dx <= 0:
            continue
        mid_x = 0.5 * (cx0 + cx1)
        # Collect y-intervals of rects covering mid_x
        intervals: list[tuple[float, float]] = []
        for rx0, ry0, rx1, ry1 in clipped:
            if rx0 <= mid_x <= rx1:
                intervals.append((ry0, ry1))
        if not intervals:
            continue
        intervals.sort()
        cur_start, cur_end = intervals[0]
        span_y = 0.0
        for s, e in intervals[1:]:
            if s <= cur_end:
                if e > cur_end:
                    cur_end = e
            else:
                span_y += cur_end - cur_start
                cur_start, cur_end = s, e
        span_y += cur_end - cur_start
        covered_area += dx * span_y

    return max(0.0, min(1.0, covered_area / page_area))


_SYMBOL_FONT_HINTS = ("symbol", "wingding", "webding", "dingbat", "zapf", "mtextra", "marlett")


def _only_symbol_fonts_broken(broken_fonts: list[str], mojibake_hits: int) -> bool:
    """
    Word sets its bullets in Symbol/Wingdings, whose glyphs land in U+F0xx without a usable
    /ToUnicode. When those are the only broken fonts and no real text is garbled, the text layer
    is fine: the bullets are layout, not words.
    """
    if mojibake_hits > 0 or not broken_fonts:
        return False
    return all(any(h in f.split("+")[-1].lower() for h in _SYMBOL_FONT_HINTS) for f in broken_fonts)


def _inspect_page_tounicode_fonts(doc: fitz.Document, page: fitz.Page) -> list[str]:
    """
    Inspects font objects on `page` for missing or broken /ToUnicode CMaps
    (e.g., Type0/Identity-H lacking /ToUnicode, or /ToUnicode CMap mapping glyphs to FFFD/PUA/0000).
    """
    broken: list[str] = []
    try:
        fonts = page.get_fonts(full=True)
    except Exception:
        return broken

    seen_xrefs: set[int] = set()
    for font_tuple in fonts:
        if not font_tuple:
            continue
        xref = int(font_tuple[0])
        if xref <= 0 or xref in seen_xrefs:
            continue
        seen_xrefs.add(xref)

        ftype = str(font_tuple[2] or "")
        basefont = str(font_tuple[3] or f"font-{xref}")
        encoding = str(font_tuple[5] or "")
        base_lower = basefont.split("+")[-1].lower()

        if any(base_lower.startswith(p) for p in _STANDARD_14_PREFIXES) and encoding in (
            "WinAnsiEncoding",
            "MacRomanEncoding",
            "StandardEncoding",
            "",
        ):
            continue

        try:
            tu_type, tu_val = doc.xref_get_key(xref, "ToUnicode")
        except Exception:
            continue

        if tu_type == "null":
            # Type0 CID fonts using Identity-H/V without /ToUnicode cannot map glyphs to Unicode reliably
            if ftype == "Type0" and encoding in ("Identity-H", "Identity-V", ""):
                broken.append(basefont)
            continue

        if tu_type == "xref":
            try:
                tu_xref = int(tu_val.split()[0])
                stream = doc.xref_stream(tu_xref) or b""
                if len(stream) == 0:
                    broken.append(basefont)
                    continue
                # Check if CMap explicitly maps to replacement/null/PUA glyphs
                bad_hits = len(_TOUNICODE_BAD_HEX_RE.findall(stream[:65536]))
                if bad_hits >= 2:
                    broken.append(basefont)
            except Exception:
                continue

    return broken


def _compute_noisy_ocr_score(text: str) -> float:
    """
    Estimates how noisy/corrupted an extracted OCR layer is (0.0 = clean, 1.0 = severe OCR noise).
    Carefully avoids false positives on clean English/multilingual prose or numeric tables.
    """
    stripped = text.strip()
    if len(stripped) < 15:
        return 0.0

    tokens = re.findall(r"\S+", stripped)
    if len(tokens) < 5:
        return 0.0

    score = 0.0

    # 1. Excessive isolated single-character junk tokens (e.g. '|', '~', 'l', 'I', '^', random punctuation)
    junk_singles = 0
    for tok in tokens:
        if len(tok) == 1 and tok not in ("a", "A", "I", "&", "-", "/", "+", "=", "$", "%") and not tok.isdigit():
            cp = ord(tok)
            if not (0x4E00 <= cp <= 0x9FFF or 0x3040 <= cp <= 0x30FF or 0xAC00 <= cp <= 0xD7AF):
                junk_singles += 1
    single_ratio = junk_singles / len(tokens)
    if single_ratio > 0.14:
        score += min(0.5, (single_ratio - 0.10) * 2.5)

    # 2. Classic OCR noise punctuation inside/around text (|, ~, ^, `, ¬, ¦)
    noisy_chars = len(_NOISY_CHAR_RE.findall(stripped))
    noisy_ratio = noisy_chars / max(1, len(stripped))
    if noisy_ratio > 0.015:
        score += min(0.45, noisy_ratio * 15.0)

    # 3. Tokens mixing letters with interior non-standard punctuation (e.g., "th|s", "w0r!d", "a~b")
    corrupt_word_tokens = 0
    for tok in tokens:
        if len(tok) >= 3 and any(c.isalpha() for c in tok):
            inner = tok[1:-1]
            if any(c in "|~^`¬¦!@#*" for c in inner):
                corrupt_word_tokens += 1
    corrupt_ratio = corrupt_word_tokens / len(tokens)
    if corrupt_ratio > 0.06:
        score += min(0.5, corrupt_ratio * 4.0)

    return min(1.0, round(score, 3))


def analyze_page_text_quality(
    doc: fitz.Document,
    page: fitz.Page,
    page_num: int,
    *,
    skip_drawings: bool = False,
    check_tounicode: bool = True,
) -> PageTextQuality:
    """
    Analyzes a single PDF page using PyMuPDF `rawdict`, `get_texttrace()`, font `/ToUnicode`,
    and image coverage to classify text layer trustworthiness:
      - `high`: clean digital text layer
      - `untrusted_mojibake`: replacement chars (U+FFFD), PUA garbage (U+E000-U+F8FF), or broken /ToUnicode
      - `untrusted_dirty_ocr`: invisible OCR (`render_mode == 3`) or high raster coverage (>0.65) with noisy OCR
      - `none_scanned`: <25 non-ws chars with raster image(s)
      - `none_vector_text`: <25 non-ws chars, 0 raster images, >=40 vector drawings (outlined Canva/design text)
      - `blank`: no meaningful text, no raster images, <40 drawings
    """
    reasons: list[str] = []

    # 1. Inspect rawdict for exact character counts, PUA/replacement mojibake, and alpha==0 fallback
    # Image bytes are unnecessary here. Geometry comes from get_image_info below.
    rawdict = page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES) or {}
    has_body_text = False
    height = page.cropbox.height
    all_chars: list[str] = []
    non_watermark_chars: list[str] = []
    non_ws_chars = 0
    non_watermark_non_ws = 0
    ufffd_count = 0
    non_bullet_pua_count = 0
    total_pua_count = 0
    control_char_count = 0
    rawdict_invisible_non_ws = 0
    raised_math = False

    for blk in rawdict.get("blocks", []):
        if blk.get("type") != 0:
            continue
        for line in blk.get("lines", []):
            is_diag_watermark = is_rotated_diagonal_line(line)
            for span in line.get("spans", []):
                span_alpha = span.get("alpha", 255)
                span_rm = span.get("render_mode")
                span_is_invisible = (span_rm == 3) or (span_alpha == 0)
                chars = span.get("chars") or []
                if chars:
                    span_text = "".join(c.get("c", "") for c in chars)
                else:
                    span_text = span.get("text", "")
                if not span_text:
                    continue
                all_chars.append(span_text)
                # TeX symbol fonts can expose integral signs as ordinary letters.
                if (re.match(r"^(?:CMEX|CMSY|CMMI|MSAM|MSBM)\d+$", span.get("font", ""), re.I)
                        or span.get("flags", 0) & fitz.TEXT_FONT_SUPERSCRIPT and re.search(r"[−+⁻⁺-]", span_text)):
                    raised_math = True
                if not is_diag_watermark:
                    non_watermark_chars.append(span_text)
                    bbox = span.get("bbox")
                    if span_text.strip() and (not bbox or (bbox[3] > height * 0.11 and bbox[1] < height * 0.89)):
                        has_body_text = True
                for ch in span_text:
                    if ch.isspace():
                        continue
                    non_ws_chars += 1
                    if not is_diag_watermark:
                        non_watermark_non_ws += 1
                    if span_is_invisible:
                        rawdict_invisible_non_ws += 1
                    cp = ord(ch)
                    if ch == "\ufffd":
                        ufffd_count += 1
                    elif (0xE000 <= cp <= 0xF8FF) or (0xF0000 <= cp <= 0xFFFFD) or (0x100000 <= cp <= 0x10FFFD):
                        total_pua_count += 1
                        if not (_WORD_BULLET_PUA_START <= cp <= _WORD_BULLET_PUA_END):
                            non_bullet_pua_count += 1
                    elif (cp < 32 and ch not in "\t\n\r") or (0x7F <= cp <= 0x9F):
                        control_char_count += 1
            all_chars.append("\n")
            if not is_diag_watermark:
                non_watermark_chars.append("\n")

    full_text = "".join(all_chars)
    body_text = "".join(non_watermark_chars).strip()
    char_count = len(full_text.strip())

    # 2. Inspect texttrace for true PDF render_mode == 3 (3 Tr invisible OCR text)
    trace_total_non_ws = 0
    trace_invisible_non_ws = 0
    if non_ws_chars > 0:
        try:
            for item in page.get_texttrace():
                rm_type = item.get("type", 0)
                chars_list = item.get("chars") or []
                cnt = 0
                for c_tuple in chars_list:
                    if not c_tuple:
                        continue
                    uni = c_tuple[0]
                    if isinstance(uni, int) and uni > 32:
                        cnt += 1
                trace_total_non_ws += cnt
                if rm_type == 3:
                    trace_invisible_non_ws += cnt
        except Exception:
            pass

    if trace_total_non_ws > 0:
        invisible_ratio = trace_invisible_non_ws / trace_total_non_ws
    elif non_ws_chars > 0:
        invisible_ratio = rawdict_invisible_non_ws / non_ws_chars
    else:
        invisible_ratio = 0.0

    # 3. Raster images & union coverage
    img_bboxes: list[tuple[float, float, float, float]] = []
    raster_image_count = 0
    try:
        img_infos = page.get_image_info() or []
        for info in img_infos:
            bbox = info.get("bbox")
            if bbox and len(bbox) == 4:
                img_bboxes.append((float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])))
        raster_image_count = len(img_infos)
        if raster_image_count == 0:
            # Fallback for XObject images not listed in image_info
            raster_image_count = len(page.get_images(full=True))
    except Exception:
        try:
            raster_image_count = len(page.get_images(full=True))
        except Exception:
            raster_image_count = 0

    raster_coverage = _compute_rect_union_coverage(page.rect, img_bboxes)

    # 4. Font /ToUnicode inspection
    broken_fonts = _inspect_page_tounicode_fonts(doc, page) if (check_tounicode and non_ws_chars > 0) else []

    # 5. Script detection & OCR noise score
    scripts, has_unsupported_scripts = detect_scripts(full_text) if non_ws_chars > 0 else ([], False)
    noisy_ocr_score = _compute_noisy_ocr_score(full_text) if non_ws_chars >= 15 else 0.0

    mojibake_hits = ufffd_count + non_bullet_pua_count + control_char_count
    all_mojibake_hits = ufffd_count + total_pua_count + control_char_count
    mojibake_ratio = (mojibake_hits / non_ws_chars) if non_ws_chars > 0 else 0.0
    all_mojibake_ratio = (all_mojibake_hits / non_ws_chars) if non_ws_chars > 0 else 0.0

    # 6. Classify text layer trust
    drawing_count = 0
    trust: TextLayerTrust

    # Check mojibake first when text exists
    is_mojibake = False
    if non_ws_chars > 0:
        if mojibake_hits >= 2 and mojibake_ratio >= 0.02:
            is_mojibake = True
            reasons.append(
                f"Contains {ufffd_count} replacement (U+FFFD) and {non_bullet_pua_count} PUA mojibake characters ({mojibake_ratio:.1%})"
            )
        elif mojibake_hits >= 5:
            is_mojibake = True
            reasons.append(f"Contains {mojibake_hits} Unicode replacement/PUA mojibake characters")
        elif all_mojibake_hits >= 4 and all_mojibake_ratio >= 0.08:
            is_mojibake = True
            reasons.append(f"High corrupted glyph ratio ({all_mojibake_ratio:.1%})")
        elif broken_fonts and not _only_symbol_fonts_broken(broken_fonts, mojibake_hits) and (
            mojibake_hits >= 1 or all_mojibake_hits >= 2 or len(scripts) == 0
        ):
            is_mojibake = True
            reasons.append(f"Broken or missing /ToUnicode CMap on fonts: {', '.join(broken_fonts[:3])}")

    if is_mojibake:
        trust = "untrusted_mojibake"
    elif non_ws_chars >= 5 and (
        (invisible_ratio >= 0.50 and (raster_image_count >= 1 or invisible_ratio >= 0.70))
        or (raster_coverage > 0.65 and non_ws_chars >= 25 and noisy_ocr_score >= 0.22)
    ):
        trust = "untrusted_dirty_ocr"
        if invisible_ratio >= 0.50:
            reasons.append(f"Invisible OCR text layer (render_mode=3 on {invisible_ratio:.0%} of characters)")
        if raster_coverage > 0.65 and noisy_ocr_score >= 0.22:
            reasons.append(
                f"High raster coverage ({raster_coverage:.0%}) with noisy OCR text (score={noisy_ocr_score:.2f})"
            )
    elif non_watermark_non_ws < 25:
        if raster_image_count > 0 and (non_watermark_non_ws == 0 or raster_coverage >= 0.15 or non_watermark_non_ws < 15):
            trust = "none_scanned"
            reasons.append(f"Scanned image page ({non_watermark_non_ws} chars, {raster_image_count} raster image(s))")
        elif raster_image_count == 0:
            if skip_drawings:
                trust = "none_vector_text"
                reasons.append("Dense vector graphics page (drawings inspection skipped for O(1) safety)")
            else:
                try:
                    drawings = page.get_drawings() or []
                    drawing_count = len(drawings)
                    total_items = sum(len(d.get("items") or []) for d in drawings)
                except Exception:
                    drawing_count = 0
                    total_items = 0
                if drawing_count >= 40 or total_items >= 200:
                    trust = "none_vector_text"
                    reasons.append(
                        f"Vector-outlined text / graphic page ({non_watermark_non_ws} chars, 0 images, {drawing_count} vector paths)"
                    )
                elif (
                    non_watermark_non_ws == 0
                    or (not has_body_text and is_bates_or_page_number(body_text))
                ):
                    # An unfilled control may have no text or appearance stream.
                    if page.first_widget is not None:
                        trust = "high"
                    else:
                        trust = "blank"
                        reasons.append("Blank page")
                else:
                    trust = "high"
        else:
            trust = "high"
    else:
        trust = "high"

    has_embedded_scan_candidate = bool(
        trust == "high"
        and raster_image_count >= 1
        and raster_coverage >= 0.35
        and non_watermark_non_ws < 160
    )
    if has_embedded_scan_candidate:
        reasons.append(
            f"Hybrid sparse-caption page with large embedded raster image "
            f"({non_watermark_non_ws} chars, {raster_coverage:.0%} raster coverage)"
        )

    return PageTextQuality(
        page=page_num,
        trust=trust,
        char_count=char_count,
        non_ws_char_count=non_ws_chars,
        raster_image_count=raster_image_count,
        raster_coverage=round(raster_coverage, 4),
        drawing_count=drawing_count,
        invisible_char_ratio=round(invisible_ratio, 4),
        mojibake_char_ratio=round(mojibake_ratio, 4),
        broken_tounicode_fonts=broken_fonts,
        noisy_ocr_score=noisy_ocr_score,
        scripts=scripts,
        has_unsupported_scripts=has_unsupported_scripts,
        has_embedded_scan_candidate=has_embedded_scan_candidate,
        has_math_notation=(
            raised_math or bool(re.search(r"[∫∑∏√∇∂⊗⊙]", body_text))
            or len(re.findall(r"[=≈≤≥]\s*[+\-−]?(?:\d|[α-ω])", body_text)) >= 3
        ),
        reasons=reasons,
    )


def is_bates_or_page_number(text: str) -> bool:
    s = text.strip()
    if not s or len(s) > 40:
        return False
    return bool(_BATES_RE.match(s) or _PAGE_NUM_RE.match(s))


def is_rotated_diagonal_line(line: dict) -> bool:
    """
    Returns True if a PyMuPDF `get_text("dict")` line is rotated diagonally
    (typical of DRAFT / CONFIDENTIAL / COPY diagonal watermarks, ~20-70 deg).
    Horizontal text has dir=(+-1, 0); vertical text has dir=(0, +-1).
    """
    direction = line.get("dir")
    if not direction or len(direction) != 2:
        return False
    dx = abs(float(direction[0]))
    dy = abs(float(direction[1]))
    return dx > 0.18 and dy > 0.18


# A running header that ends in its own page number ("... Civil Action (page 2)", "Report, page 3 of 9").
_TRAILING_PAGE_RE = re.compile(r"[\s,;:–—-]*[(\[]?\s*(?:page|p\.)\s*#(?:\s*(?:of|/)\s*#)?\s*[)\]]?$")
_FORM_HEADER_ID_RE = re.compile(
    r"(?:\bForm\s+[A-Z]{0,6}[- ]?\d{1,5}|\b[A-Z]{1,6}[- ]?\d{1,5})[A-Z]?(?:-[A-Z0-9]{1,4})?"
    r"\s*\((?:Rev|Revised|Revision)\.?\s*[^()\n]{1,24}\)"
)


def _normalize_artifact_key(text: str) -> str:
    collapsed = re.sub(r"\s+", " ", text.strip()).lower()
    keyed = _DIGIT_NORM_RE.sub("#", collapsed)
    # The same header on every page, numbered or not, is one key; a bare "page 2" stays itself.
    trimmed = _TRAILING_PAGE_RE.sub("", keyed)
    return trimmed if trimmed else keyed


def strip_repeated_headers_footers_and_watermarks(
    doc: fitz.Document,
    page_indices: list[int] | None = None,
) -> tuple[dict[int, str], dict[int, list[str]]]:
    """
    Scans `doc` pages to detect and strip:
      1. Rotated diagonal watermarks (e.g., DRAFT / CONFIDENTIAL at 30-60 deg)
      2. Standalone Bates stamps and margin page numbers in top/bottom 10% bands
      3. Repeated-position running headers & footers appearing across >=40% of pages (min 3 pages)

    Returns `(cleaned_text_by_page_num, stripped_artifacts_by_page_num)` with 1-based page numbers.
    """
    indices = page_indices if page_indices is not None else list(range(len(doc)))
    num_pages = len(indices)

    # First pass: collect lines per page & count repeated margin keys
    page_lines: dict[int, list[tuple[str, bool, tuple[str, int, str] | None]]] = {}
    margin_key_pages: dict[tuple[str, int, str], set[int]] = {}

    for idx in indices:
        page = doc[idx]
        pnum = idx + 1
        ph = float(page.cropbox.height) or 1.0
        pdict = page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES) or {}
        lines_out: list[tuple[str, bool, tuple[str, int, str] | None]] = []

        for blk in pdict.get("blocks", []):
            if blk.get("type") != 0:
                continue
            for line in blk.get("lines", []):
                txt = "".join(
                    decode_tex_span(s.get("font", ""), s.get("text", ""))
                    for s in line.get("spans", [])
                ).strip()
                if not txt:
                    continue
                bbox = line.get("bbox") or (0.0, 0.0, 0.0, 0.0)
                y0_frac = float(bbox[1]) / ph
                y1_frac = float(bbox[3]) / ph

                if is_rotated_diagonal_line(line):
                    lines_out.append((txt, True, None))
                    continue

                in_top = y1_frac <= 0.11
                in_bottom = y0_frac >= 0.89
                if (in_top or in_bottom) and is_bates_or_page_number(txt):
                    lines_out.append((txt, True, None))
                    continue

                margin_key: tuple[str, int, str] | None = None
                if (in_top or in_bottom) and len(txt) <= 140:
                    band = "top" if in_top else "bottom"
                    y_bucket = int(round((y0_frac * 50.0)))  # 2% vertical bands
                    norm = _normalize_artifact_key(txt)
                    if norm:
                        margin_key = (band, y_bucket, norm)
                        margin_key_pages.setdefault(margin_key, set()).add(pnum)

                lines_out.append((txt, False, margin_key))

        page_lines[pnum] = lines_out

    repeat_threshold = max(3, int(round(num_pages * 0.40))) if num_pages >= 3 else num_pages + 1
    repeated_keys = {k for k, pages in margin_key_pages.items() if len(pages) >= repeat_threshold}

    cleaned_by_page: dict[int, str] = {}
    stripped_by_page: dict[int, list[str]] = {}
    first_pnum = (indices[0] + 1) if indices else 1

    for pnum, lines in page_lines.items():
        kept: list[str] = []
        removed: list[str] = []
        page1_form_ids: list[str] = []
        for txt, always_strip, margin_key in lines:
            if always_strip or (margin_key is not None and margin_key in repeated_keys):
                removed.append(txt)
                if (
                    pnum == first_pnum
                    and not always_strip
                    and margin_key is not None
                    and margin_key[0] == "top"
                ):
                    m_fid = _FORM_HEADER_ID_RE.search(txt)
                    if m_fid:
                        fid = re.sub(r"\s+", " ", m_fid.group(0)).strip()
                        if fid and fid not in page1_form_ids:
                            page1_form_ids.append(fid)
            else:
                kept.append(txt)
        if page1_form_ids:
            joined_kept = "\n".join(kept)
            squash_kept = re.sub(r"\s+", "", joined_kept).lower()
            prepend_ids = [
                fid for fid in page1_form_ids if re.sub(r"\s+", "", fid).lower() not in squash_kept
            ]
            if prepend_ids:
                kept = prepend_ids + kept
        cleaned_by_page[pnum] = "\n".join(kept).strip()
        stripped_by_page[pnum] = removed

    return cleaned_by_page, stripped_by_page
