"""
Deterministic multi-column layout detection, reading-order inversion verification,
and whitespace-clean column-zone geometry for born-digital and scanned PDFs.

Bag-of-words recall (`Counter`) is blind to cross-column reading-order scrambling
(reading Left-Row-1, Right-Row-1, Left-Row-2, Right-Row-2 scores 100% word recall).
This module:
  1. Detects true multi-column prose bands (2- or 3-column) separated by clean vertical
     whitespace gutters using PyMuPDF span geometry (never fooled by PyMuPDF merging
     adjacent columns into one text block, and never confusing tables with columns).
  2. Computes a ground-truth column-major word sequence and measures cross-column
     inversion rate against extracted AST blocks using unique 3-word/2-word anchors.
  3. Provides exact normalized crop rects (`[ymin, xmin, ymax, xmax]` in 0..1) so
     `extractor.py` can crop and re-extract each column zone cleanly when Gemini
     scrambles reading order.
"""

from __future__ import annotations

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from typing import Literal

import pymupdf as fitz
from PIL import Image

from app.normalizer import UNICODE_WORD_RE, extract_plain_text_from_blocks
from app.schemas import Block
from app.text_quality import is_bates_or_page_number, is_rotated_diagonal_line

COLUMN_INVERSION_THRESHOLD = 0.08
_MIN_ANCHORS_PER_COL = 3
_NUMERIC_TOK_RE = re.compile(r"^[\$€£¥+\-(]*\d[\d,./:%\-)]*$")


@dataclass(frozen=True)
class ColumnZone:
    """One normalized [0..1] crop region in guaranteed reading order."""

    kind: Literal["spanning", "column"]
    band_index: int
    col_index: int  # -1 for full-width spanning bands, 0..k-1 for side-by-side columns
    xmin: float
    ymin: float
    xmax: float
    ymax: float
    words: tuple[str, ...] = ()


@dataclass(frozen=True)
class ColumnLayout:
    num_columns: int
    gutter_xs: tuple[float, ...]
    zones: tuple[ColumnZone, ...]


@dataclass(frozen=True)
class _LineSeg:
    x0: float
    y0: float
    x1: float
    y1: float
    text: str
    words: tuple[str, ...]


def _extract_line_segments(page: fitz.Page) -> list[_LineSeg]:
    """
    Extracts normalized [0..1] horizontal text segments from `page.get_text('dict')`,
    splitting any PyMuPDF line whose spans jump across a wide horizontal gutter (>= 2.2% width)
    so merged-line artifacts never hide a real column gutter.
    """
    pw = float(page.rect.width) or 1.0
    ph = float(page.rect.height) or 1.0
    pdict = page.get_text("dict") or {}
    gutter_split_gap = 0.022 * pw
    segs: list[_LineSeg] = []

    for blk in pdict.get("blocks", []):
        if blk.get("type") != 0:
            continue
        for line in blk.get("lines", []):
            if is_rotated_diagonal_line(line):
                continue
            raw_spans = [
                sp for sp in (line.get("spans") or [])
                if (sp.get("text") or "").strip() and sp.get("bbox")
            ]
            if not raw_spans:
                continue
            raw_spans.sort(key=lambda sp: float(sp["bbox"][0]))

            groups: list[list[dict]] = [[raw_spans[0]]]
            for sp in raw_spans[1:]:
                prev_x1 = float(groups[-1][-1]["bbox"][2])
                cur_x0 = float(sp["bbox"][0])
                if cur_x0 - prev_x1 >= gutter_split_gap:
                    groups.append([sp])
                else:
                    groups[-1].append(sp)

            for grp in groups:
                x0 = min(float(s["bbox"][0]) for s in grp) / pw
                y0 = min(float(s["bbox"][1]) for s in grp) / ph
                x1 = max(float(s["bbox"][2]) for s in grp) / pw
                y1 = max(float(s["bbox"][3]) for s in grp) / ph
                txt = " ".join((s.get("text") or "").strip() for s in grp).strip()
                if not txt:
                    continue
                if (y1 <= 0.08 or y0 >= 0.92) and is_bates_or_page_number(txt):
                    continue
                words = tuple(w.lower() for w in UNICODE_WORD_RE.findall(txt))
                if not words:
                    continue
                segs.append(
                    _LineSeg(
                        x0=max(0.0, min(1.0, x0)),
                        y0=max(0.0, min(1.0, y0)),
                        x1=max(0.0, min(1.0, x1)),
                        y1=max(0.0, min(1.0, y1)),
                        text=txt,
                        words=words,
                    )
                )

    segs.sort(key=lambda s: (round(s.y0, 4), round(s.x0, 4)))
    return segs


def _is_prose_column(segs: list[_LineSeg]) -> bool:
    """
    Distinguishes real prose columns from narrow table/label columns:
    requires sufficient word count, multi-word lines, and non-numeric dominance.
    """
    if len(segs) < 3:
        return False
    all_words = [w for s in segs for w in s.words]
    if len(all_words) < 18:
        return False
    avg_w_per_line = len(all_words) / len(segs)
    multi_word_lines = sum(1 for s in segs if len(s.words) >= 3)
    if avg_w_per_line < 2.8 and multi_word_lines < 3:
        return False
    numeric_toks = sum(1 for w in all_words if _NUMERIC_TOK_RE.match(w))
    if numeric_toks / max(1, len(all_words)) > 0.42:
        return False
    col_span = max(s.x1 for s in segs) - min(s.x0 for s in segs)
    if col_span < 0.18:
        return False
    return True


def _find_best_2col_gutter(segs: list[_LineSeg]) -> tuple[float, int] | None:
    """
    Scans candidate vertical split lines in [0.38, 0.62] for a clean 2-column gutter.
    Returns `(best_gx, score_words)` or None.
    """
    best_gx: float | None = None
    best_score = 0

    for step in range(38, 63):
        gx = step / 100.0
        half_margin = 0.008
        left_segs: list[_LineSeg] = []
        right_segs: list[_LineSeg] = []
        cross_in_body = 0

        for s in segs:
            if s.x1 <= gx + half_margin:
                left_segs.append(s)
            elif s.x0 >= gx - half_margin:
                right_segs.append(s)

        if not left_segs or not right_segs:
            continue

        # Must actually share vertical overlap (side-by-side, not stacked)
        l_y0, l_y1 = min(s.y0 for s in left_segs), max(s.y1 for s in left_segs)
        r_y0, r_y1 = min(s.y0 for s in right_segs), max(s.y1 for s in right_segs)
        ov_y0, ov_y1 = max(l_y0, r_y0), min(l_y1, r_y1)
        if ov_y1 - ov_y0 < 0.08:
            continue

        # Filter to vertically overlapping band to verify real side-by-side prose
        ov_left = [s for s in left_segs if s.y1 >= ov_y0 - 0.01 and s.y0 <= ov_y1 + 0.01]
        ov_right = [s for s in right_segs if s.y1 >= ov_y0 - 0.01 and s.y0 <= ov_y1 + 0.01]
        if not (_is_prose_column(ov_left) and _is_prose_column(ov_right)):
            continue

        # Reject if too many lines bridge across gx inside the overlapping y-band (e.g. centered body text)
        for s in segs:
            if s.y1 >= ov_y0 and s.y0 <= ov_y1 and s.x0 < gx - half_margin and s.x1 > gx + half_margin:
                cross_in_body += 1
        total_ov = len(ov_left) + len(ov_right)
        if cross_in_body > max(3, int(total_ov * 0.25)):
            continue

        # Verify actual whitespace gap around gx (no heavy overlap between left x1 and right x0)
        p90_lx1 = sorted(s.x1 for s in ov_left)[int(len(ov_left) * 0.85)]
        p10_rx0 = sorted(s.x0 for s in ov_right)[int(len(ov_right) * 0.15)]
        gap = p10_rx0 - p90_lx1
        if gap < 0.015:
            continue

        score = min(sum(len(s.words) for s in ov_left), sum(len(s.words) for s in ov_right))
        if score > best_score:
            best_score = score
            # Center gx right inside the actual measured whitespace valley
            best_gx = round((p90_lx1 + p10_rx0) * 0.5, 4)

    if best_gx is None:
        return None
    return best_gx, best_score


def _reading_order(band: list[ColumnZone]) -> list[ColumnZone]:
    """Only reverse a pair when both columns contain predominantly RTL prose."""
    def rtl(zone: ColumnZone) -> bool:
        counts = Counter(unicodedata.bidirectional(c) for word in zone.words for c in word)
        return counts["R"] + counts["AL"] > counts["L"]

    if len(band) >= 2 and all(z.kind == "column" and rtl(z) for z in band):
        return band[::-1]
    return band


def _three_prose_columns(segs: list[_LineSeg]) -> ColumnLayout | None:
    """Two uninterrupted gutters and three overlapping columns of running text."""
    if len(segs) < 30:
        return None
    gaps = []
    edge = 0.0
    for s in sorted(segs, key=lambda s: s.x0):
        if s.x0 - edge >= .008:
            gaps.append((edge + s.x0) / 2)
        edge = max(edge, s.x1)
    gutters = [x for x in gaps if .24 <= x <= .42 or .58 <= x <= .76]
    if len(gutters) != 2 or gutters[1] - gutters[0] < .21:
        return None
    zones = []
    top, bottom = 0., 1.
    for i, (x0, x1) in enumerate(zip([0., *gutters], [*gutters, 1.])):
        lines = [s for s in segs if x0 <= (s.x0 + s.x1) / 2 < x1]
        if len(lines) < 10 or not _is_prose_column(lines):
            return None
        top = max(top, min(s.y0 for s in lines))
        bottom = min(bottom, max(s.y1 for s in lines))
        lines.sort(key=lambda s: (s.y0, s.x0))
        zones.append(ColumnZone("column", 0, i, x0, 0., x1, 1., tuple(w for s in lines for w in s.words)))
    if bottom - top < .30:
        return None
    return ColumnLayout(3, tuple(gutters), tuple(_reading_order(zones)))


def detect_native_column_zones(page: fitz.Page) -> ColumnLayout | None:
    """
    Detects multi-column layout on a born-digital PyMuPDF page and partitions the page
    vertically into spanning bands and side-by-side column zones in strict human reading order.
    Returns None for single-column pages, tables, or sparse pages.
    """
    segs = _extract_line_segments(page)
    if len(segs) < 6:
        return None

    triple = _three_prose_columns(segs)
    if triple is not None:
        return triple
    found = _find_best_2col_gutter(segs)
    if found is None:
        return None
    gx, _ = found
    half_margin = 0.008

    # Classify each segment as 'span', 'left', or 'right'
    tagged: list[tuple[str, _LineSeg]] = []
    for s in segs:
        if s.x1 <= gx + half_margin:
            tagged.append(("left", s))
        elif s.x0 >= gx - half_margin:
            tagged.append(("right", s))
        else:
            tagged.append(("span", s))

    # Partition vertically into alternating spanning bands and 2-column bands.
    # A spanning line only splits a 2-column band if it spans substantially across the gutter (>= 0.28 width).
    bands: list[tuple[str, list[tuple[str, _LineSeg]]]] = []
    for kind, s in tagged:
        is_band_splitter = kind == "span" and (s.x1 - s.x0) >= 0.22
        bkind = "spanning" if is_band_splitter else "cols"
        if not bands or bands[-1][0] != bkind:
            bands.append((bkind, [(kind, s)]))
        else:
            bands[-1][1].append((kind, s))

    zones: list[ColumnZone] = []
    has_valid_2col_band = False
    band_idx = 0

    for bkind, items in bands:
        y0 = max(0.0, min(s.y0 for _, s in items) - 0.006)
        y1 = min(1.0, max(s.y1 for _, s in items) + 0.006)

        if bkind == "cols":
            l_segs = [s for k, s in items if k == "left"]
            r_segs = [s for k, s in items if k == "right"]
            other_segs = [s for k, s in items if k == "span"]
            if _is_prose_column(l_segs) and _is_prose_column(r_segs):
                has_valid_2col_band = True
                # Sort each column strictly top-to-bottom
                l_segs.sort(key=lambda s: (round(s.y0, 4), round(s.x0, 4)))
                r_segs.sort(key=lambda s: (round(s.y0, 4), round(s.x0, 4)))
                # Assign tiny leftover narrow centered items (e.g. figure numbers) to nearer side
                for osg in other_segs:
                    mid = (osg.x0 + osg.x1) * 0.5
                    (l_segs if mid <= gx else r_segs).append(osg)
                l_segs.sort(key=lambda s: (round(s.y0, 4), round(s.x0, 4)))
                r_segs.sort(key=lambda s: (round(s.y0, 4), round(s.x0, 4)))

                zones.append(
                    ColumnZone(
                        kind="column",
                        band_index=band_idx,
                        col_index=0,
                        xmin=0.0,
                        ymin=round(y0, 4),
                        xmax=round(gx, 4),
                        ymax=round(y1, 4),
                        words=tuple(w for s in l_segs for w in s.words),
                    )
                )
                zones.append(
                    ColumnZone(
                        kind="column",
                        band_index=band_idx,
                        col_index=1,
                        xmin=round(gx, 4),
                        ymin=round(y0, 4),
                        xmax=1.0,
                        ymax=round(y1, 4),
                        words=tuple(w for s in r_segs for w in s.words),
                    )
                )
                band_idx += 1
                continue

        # Fallback: single full-width band in top-to-bottom order
        all_s = sorted((s for _, s in items), key=lambda s: (round(s.y0, 4), round(s.x0, 4)))
        zones.append(
            ColumnZone(
                kind="spanning",
                band_index=band_idx,
                col_index=-1,
                xmin=0.0,
                ymin=round(y0, 4),
                xmax=1.0,
                ymax=round(y1, 4),
                words=tuple(w for s in all_s for w in s.words),
            )
        )
        band_idx += 1

    if not has_valid_2col_band:
        return None

    # Merge consecutive spanning zones into one full-width band so crop re-extraction stays minimal
    merged_zones: list[ColumnZone] = []
    for z in zones:
        if z.kind == "spanning" and merged_zones and merged_zones[-1].kind == "spanning":
            prev = merged_zones[-1]
            merged_zones[-1] = ColumnZone(
                kind="spanning",
                band_index=prev.band_index,
                col_index=-1,
                xmin=0.0,
                ymin=min(prev.ymin, z.ymin),
                xmax=1.0,
                ymax=max(prev.ymax, z.ymax),
                words=prev.words + z.words,
            )
        else:
            merged_zones.append(z)

    # Re-index band_index cleanly 0..K-1 after merging
    reindexed: list[ColumnZone] = []
    old_to_new: dict[int, int] = {}
    for z in merged_zones:
        if z.band_index not in old_to_new:
            old_to_new[z.band_index] = len(old_to_new)
        reindexed.append(
            ColumnZone(
                kind=z.kind,
                band_index=old_to_new[z.band_index],
                col_index=z.col_index,
                xmin=z.xmin,
                ymin=z.ymin,
                xmax=z.xmax,
                ymax=z.ymax,
                words=z.words,
            )
        )
    zones = reindexed

    # Adjust adjacent band vertical boundaries smoothly to midpoints so crops never clip ascenders/descenders
    adjusted: list[ColumnZone] = []
    # Group zones by band_index
    by_band: dict[int, list[ColumnZone]] = {}
    for z in zones:
        by_band.setdefault(z.band_index, []).append(z)
    ordered_bids = sorted(by_band)
    band_bounds: dict[int, tuple[float, float]] = {}
    for idx_b, bid in enumerate(ordered_bids):
        cur_y0 = min(z.ymin for z in by_band[bid])
        cur_y1 = max(z.ymax for z in by_band[bid])
        if idx_b == 0:
            cur_y0 = 0.0
        else:
            prev_y1 = band_bounds[ordered_bids[idx_b - 1]][1]
            mid = round((prev_y1 + cur_y0) * 0.5, 4)
            prev_b = ordered_bids[idx_b - 1]
            band_bounds[prev_b] = (band_bounds[prev_b][0], mid)
            cur_y0 = mid
        if idx_b == len(ordered_bids) - 1:
            cur_y1 = 1.0
        band_bounds[bid] = (cur_y0, cur_y1)

    for bid in ordered_bids:
        by0, by1 = band_bounds[bid]
        for position, z in enumerate(_reading_order(by_band[bid])):
            adjusted.append(
                ColumnZone(
                    kind=z.kind,
                    band_index=z.band_index,
                    col_index=position if z.kind == "column" else -1,
                    xmin=z.xmin,
                    ymin=by0,
                    xmax=z.xmax,
                    ymax=by1,
                    words=z.words,
                )
            )

    return ColumnLayout(num_columns=2, gutter_xs=(gx,), zones=tuple(adjusted))


def detect_scanned_column_zones(img: Image.Image) -> ColumnLayout | None:
    """
    Detects crisp 2-column portrait layouts on upright scanned images (w/h <= 1.22)
    by scanning for a continuous vertical whitespace gutter below any spanning header.
    Conservative thresholds avoid ever splitting single-column pages, tables, or diagrams.
    """
    orig_w, orig_h = img.size
    if orig_w < 200 or orig_h < 250 or (orig_w / orig_h) > 1.22:
        return None

    gray = img.convert("L")
    gray.thumbnail((360, 500))
    w, h = gray.size
    if w < 100 or h < 150:
        return None
    px = gray.tobytes()
    dark_t = 215

    # Find top spanning header boundary (if any rows in top 32% cross the center [46%..54%])
    c0, c1 = int(w * 0.46), int(w * 0.54)
    body_y0 = int(h * 0.06)
    for y in range(int(h * 0.06), int(h * 0.36)):
        row_off = y * w
        center_dark = sum(1 for x in range(c0, c1) if px[row_off + x] < dark_t) / max(1, c1 - c0)
        if center_dark > 0.02:
            body_y0 = y + 3

    body_y1 = int(h * 0.92)
    if body_y1 - body_y0 < int(h * 0.45):
        return None

    col_dark = [
        sum(1 for y in range(body_y0, body_y1) if px[y * w + x] < dark_t) / max(1, body_y1 - body_y0)
        for x in range(w)
    ]
    left_mean = sum(col_dark[int(w * 0.08) : int(w * 0.42)]) / max(1, int(w * 0.34))
    right_mean = sum(col_dark[int(w * 0.58) : int(w * 0.92)]) / max(1, int(w * 0.34))
    min_side = min(left_mean, right_mean)
    max_side = max(left_mean, right_mean)
    if min_side < 0.025 or max_side <= 0 or (min_side / max_side) < 0.30:
        return None

    g_lo, g_hi = int(w * 0.45), int(w * 0.55)
    win = max(4, int(w * 0.022))
    best_x = None
    best_val = 1.0
    for x in range(g_lo, max(g_lo + 1, g_hi - win + 1)):
        val = sum(col_dark[x : x + win]) / win
        if val < best_val:
            best_val = val
            best_x = x + win // 2

    if best_x is None or best_val > 0.0025:
        return None

    gx = round(best_x / float(w), 4)
    by0_frac = round(body_y0 / float(h), 4)
    zones: list[ColumnZone] = []
    bid = 0
    if by0_frac > 0.12:
        zones.append(ColumnZone(kind="spanning", band_index=bid, col_index=-1, xmin=0.0, ymin=0.0, xmax=1.0, ymax=by0_frac))
        bid += 1
    else:
        by0_frac = 0.0
    zones.append(ColumnZone(kind="column", band_index=bid, col_index=0, xmin=0.0, ymin=by0_frac, xmax=gx, ymax=1.0))
    zones.append(ColumnZone(kind="column", band_index=bid, col_index=1, xmin=gx, ymin=by0_frac, xmax=1.0, ymax=1.0))
    return ColumnLayout(num_columns=2, gutter_xs=(gx,), zones=tuple(zones))


def _unique_shingles(words: list[str] | tuple[str, ...], n: int) -> dict[tuple[str, ...], int]:
    """Returns `{shingle: index}` for n-grams appearing exactly once."""
    if len(words) < n:
        return {}
    counts: Counter[tuple[str, ...]] = Counter()
    first_pos: dict[tuple[str, ...], int] = {}
    for i in range(len(words) - n + 1):
        sh = tuple(words[i : i + n])
        counts[sh] += 1
        if sh not in first_pos:
            first_pos[sh] = i
    return {sh: pos for sh, pos in first_pos.items() if counts[sh] == 1}


def compute_column_inversion_rate(layout: ColumnLayout, blocks: list[Block]) -> float:
    """
    Measures cross-column reading-order scrambling in `[0.0, 1.0]`.

    Matches unique 3-word (fallback 2-word) anchors from `blocks` to their true
    `(band_index, col_index)` in `layout`. Within each multi-column band, computes
    the fraction of `(col_a, col_b)` anchor pairs that appear in inverted column order
    (`col_index_i > col_index_j` for extracted positions `i < j`).
    Returns `0.0` when reading order is column-consistent or too few anchors match.
    """
    ext_words = [w.lower() for w in UNICODE_WORD_RE.findall(extract_plain_text_from_blocks(blocks))]
    if len(ext_words) < 12:
        return 0.0

    # Group column zones by band_index
    col_bands: dict[int, list[ColumnZone]] = {}
    for z in layout.zones:
        if z.kind == "column" and z.words:
            col_bands.setdefault(z.band_index, []).append(z)
    if not col_bands:
        return 0.0

    # Global unique shingles across the entire page's column zones + extracted text
    all_zone_words: list[str] = []
    zone_tags: list[tuple[int, int]] = []  # (band_index, col_index) per word
    for bid in sorted(col_bands):
        for z in sorted(col_bands[bid], key=lambda item: item.col_index):
            all_zone_words.extend(z.words)
            zone_tags.extend([(z.band_index, z.col_index)] * len(z.words))

    matched_by_band: dict[int, list[tuple[int, int]]] = {}  # bid -> [(ext_pos, col_index)]
    for ngram_n in (3, 2):
        ref_sh = _unique_shingles(all_zone_words, ngram_n)
        ext_sh = _unique_shingles(ext_words, ngram_n)
        matched_by_band.clear()
        for sh, r_pos in ref_sh.items():
            e_pos = ext_sh.get(sh)
            if e_pos is None:
                continue
            # Ensure all words of the shingle belong to the same column zone
            tags = {zone_tags[r_pos + k] for k in range(ngram_n)}
            if len(tags) != 1:
                continue
            bid, cidx = next(iter(tags))
            matched_by_band.setdefault(bid, []).append((e_pos, cidx))
        # Check if any band got enough anchors on both sides
        enough = any(
            sum(1 for _, c in pts if c == 0) >= _MIN_ANCHORS_PER_COL
            and sum(1 for _, c in pts if c == 1) >= _MIN_ANCHORS_PER_COL
            for pts in matched_by_band.values()
        )
        if enough:
            break

    total_cross_pairs = 0
    inverted_cross_pairs = 0

    for bid, pts in matched_by_band.items():
        pts.sort(key=lambda t: t[0])
        c0_cnt = sum(1 for _, c in pts if c == 0)
        c1_cnt = sum(1 for _, c in pts if c == 1)
        if c0_cnt < _MIN_ANCHORS_PER_COL or c1_cnt < _MIN_ANCHORS_PER_COL:
            continue
        # Cross-column pairs: every pair of anchors from different columns
        cross_pairs = c0_cnt * c1_cnt
        total_cross_pairs += cross_pairs
        seen_second = 0
        for _, col in pts:
            if col > 0:
                seen_second += 1
            else:
                inverted_cross_pairs += seen_second

    if total_cross_pairs == 0:
        return 0.0
    return round(inverted_cross_pairs / total_cross_pairs, 4)


def sort_page_dict_blocks_by_columns(
    page_blocks: list[dict],
    page_rect: fitz.Rect,
    layout: ColumnLayout,
) -> list[dict]:
    """
    Reorders PyMuPDF `get_text('dict')['blocks']` into deterministic `ColumnLayout` order
    for offline extraction and RECITATION fallback.
    """
    pw = float(page_rect.width) or 1.0
    ph = float(page_rect.height) or 1.0

    def _zone_key(b: dict) -> tuple[int, float, float]:
        bbox = b.get("bbox") or (0.0, 0.0, 0.0, 0.0)
        cx = ((float(bbox[0]) + float(bbox[2])) * 0.5) / pw
        cy = ((float(bbox[1]) + float(bbox[3])) * 0.5) / ph
        for z_idx, z in enumerate(layout.zones):
            if z.ymin <= cy <= z.ymax and z.xmin <= cx <= z.xmax:
                return (z_idx, round(float(bbox[1]), 2), round(float(bbox[0]), 2))
        return (len(layout.zones), round(float(bbox[1]), 2), round(float(bbox[0]), 2))

    # Some PDF text layers put horizontally adjacent lines in one block.
    # Sorting that block by its centre still interleaves the columns.
    separated = []
    for block in page_blocks:
        if block.get("type") != 0 or not block.get("lines"):
            separated.append(block)
            continue
        groups = {}
        for line in block["lines"]:
            groups.setdefault(_zone_key(line)[0], []).append(line)
        if len(groups) == 1:
            separated.append(block)
            continue
        for lines in groups.values():
            box = fitz.Rect(lines[0]["bbox"])
            for line in lines[1:]:
                box.include_rect(line["bbox"])
            separated.append(dict(block, bbox=tuple(box), lines=lines))
    return sorted(separated, key=_zone_key)
