from __future__ import annotations

import hashlib
import io
from pathlib import Path

import pymupdf as fitz
from PIL import Image

from app.schemas import Block, FigureBlock

VISION_MAX_EDGE_PX = 2200
FIGURE_CROP_MAX_EDGE_PX = 2600
REVIEW_WEBP_MAX_EDGE_PX = 1100
REVIEW_WEBP_QUALITY = 78

NON_INFORMATIONAL_FIGURE_KINDS: frozenset[str] = frozenset(
    {"logo", "seal_stamp", "signature", "letterhead", "decorative"}
)
INFORMATIONAL_FIGURE_KINDS: frozenset[str] = frozenset(
    {"chart", "diagram", "photo", "map"}
)
GIANT_FIGURE_AREA_GUARD = 0.35


def is_giant_figure_bbox(
    bbox: list[float] | None,
    threshold: float = GIANT_FIGURE_AREA_GUARD,
) -> bool:
    """True when a normalized `[ymin, xmin, ymax, xmax]` (`0..1000`) covers `>= threshold` of page area."""
    if not bbox or len(bbox) != 4:
        return False
    ymin, xmin, ymax, xmax = [max(0.0, min(1000.0, float(v))) for v in bbox]
    if ymax <= ymin or xmax <= xmin:
        return False
    return ((ymax - ymin) * (xmax - xmin)) / 1_000_000.0 >= threshold


def mark_non_informational_figures_decorative(blocks: list[Block]) -> int:
    """
    Deterministically marks normal-sized (`< 35%` page area) non-informational figures
    (`logo`, `seal_stamp`, `signature`, `letterhead`, `decorative`) as `is_decorative=True`
    and clears cropped file references so they are never uploaded or rendered.
    Never suppresses giant figures (`>= 35%` page area) so un-OCR'd page scans cannot vanish silently.
    """
    marked = 0
    for blk in blocks:
        if not isinstance(blk, FigureBlock):
            continue
        if blk.figure_kind in NON_INFORMATIONAL_FIGURE_KINDS and not is_giant_figure_bbox(
            blk.bbox, GIANT_FIGURE_AREA_GUARD
        ):
            if not blk.is_decorative:
                blk.is_decorative = True
                marked += 1
            if blk.local_path:
                try:
                    Path(blk.local_path).unlink(missing_ok=True)
                except Exception:
                    pass
            blk.local_path = None
            blk.image_r2_key = None
            blk.r2_key = None
            blk.image_data_uri = None
            blk.needs_human_alt_review = False
    return marked


def render_page_image(
    page: fitz.Page,
    *,
    target_dpi: int = 180,
    max_edge: int = VISION_MAX_EDGE_PX,
) -> Image.Image:
    """
    Renders a PyMuPDF page to a Pillow RGB Image while strictly enforcing `max_edge`
    so oversized pages or high-DPI scans never cause container OOM.
    """
    pw = max(1.0, float(page.rect.width))
    ph = max(1.0, float(page.rect.height))
    scale = min(target_dpi / 72.0, max_edge / max(pw, ph))
    scale = max(0.05, scale)
    pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    if max(img.size) > max_edge:
        img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    return img


def encode_review_webp(
    img: Image.Image,
    *,
    max_edge: int = REVIEW_WEBP_MAX_EDGE_PX,
    quality: int = REVIEW_WEBP_QUALITY,
) -> bytes:
    """Encodes a Review Studio page preview WebP capped at `max_edge` px."""
    work = img.copy()
    if max(work.size) > max_edge:
        work.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    work.save(buf, format="WEBP", quality=quality, method=4)
    return buf.getvalue()


def encode_vision_png(
    img: Image.Image,
    *,
    max_edge: int = VISION_MAX_EDGE_PX,
) -> bytes:
    """Encodes a PNG capped at `max_edge` px for Gemini Vision."""
    work = img
    if max(work.size) > max_edge:
        work = img.copy()
        work.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    work.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def split_image_horizontally_clean(
    img: Image.Image,
    *,
    search_start_frac: float = 0.42,
    search_end_frac: float = 0.58,
) -> tuple[Image.Image, Image.Image, float]:
    """
    Splits a page image into top and bottom halves along the cleanest horizontal
    whitespace row inside `[search_start_frac, search_end_frac]` so a split never slices
    through a line of text. Returns `(top_img, bottom_img, split_frac)`.
    """
    w, h = img.size
    if h < 80:
        mid = max(1, h // 2)
        return img.crop((0, 0, w, mid)), img.crop((0, mid, w, h)), mid / max(1.0, float(h))

    gray = img.convert("L")
    scale = min(1.0, 400.0 / max(1, w))
    sw = max(20, int(round(w * scale)))
    sh = max(40, int(round(h * scale)))
    if scale < 1.0:
        gray = gray.resize((sw, sh), Image.Resampling.BILINEAR)
    px = gray.tobytes()

    y_lo = max(1, int(sh * search_start_frac))
    y_hi = min(sh - 2, int(sh * search_end_frac))
    x_lo = int(sw * 0.05)
    x_hi = max(x_lo + 1, int(sw * 0.95))

    best_y = (y_lo + y_hi) // 2
    best_score = float("inf")
    # Score 3-row bands so we pick the middle of an actual inter-line whitespace gap
    for y in range(y_lo, y_hi + 1):
        dark = 0
        for dy in (-1, 0, 1):
            yy = max(0, min(sh - 1, y + dy))
            row_off = yy * sw
            dark += sum(1 for x in range(x_lo, x_hi) if px[row_off + x] < 220)
        # Slight preference for staying close to 50% on exact ties
        score = dark + abs(y - (sh * 0.5)) * 0.01
        if score < best_score:
            best_score = score
            best_y = y

    split_frac = best_y / float(sh)
    split_y = max(1, min(h - 1, int(round(split_frac * h))))
    return img.crop((0, 0, w, split_y)), img.crop((0, split_y, w, h)), split_y / float(h)


def apply_rotation_cw(img: Image.Image, degrees_cw: int) -> Image.Image:
    """Rotates a Pillow image clockwise by 0/90/180/270 degrees."""
    deg = degrees_cw % 360
    if deg == 0:
        return img
    # Pillow rotate() is counter-clockwise
    return img.rotate(-deg, expand=True)


def _projection_stats(img: Image.Image) -> tuple[float, float, list[float], int, int]:
    """
    Downsamples `img` to <=360px grayscale and returns:
    `(row_var, col_var, col_dark_full, w, h)`.
    """
    gray = img.convert("L")
    gray.thumbnail((360, 360))
    w, h = gray.size
    if w < 30 or h < 30:
        return 0.0, 0.0, [], w, h
    px = gray.tobytes()
    x0, x1 = int(w * 0.06), int(w * 0.94)
    y0, y1 = int(h * 0.06), int(h * 0.94)
    inner_w = max(1, x1 - x0)
    inner_h = max(1, y1 - y0)

    dark_thresh = 220
    row_dark = [
        sum(1 for x in range(x0, x1) if px[y * w + x] < dark_thresh) / inner_w
        for y in range(y0, y1)
    ]
    col_dark_full = [
        sum(1 for y in range(y0, y1) if px[y * w + x] < dark_thresh) / inner_h
        for x in range(w)
    ]
    col_dark = col_dark_full[x0:x1]

    r_mean = sum(row_dark) / len(row_dark)
    c_mean = sum(col_dark) / len(col_dark)
    row_var = sum((v - r_mean) ** 2 for v in row_dark) / len(row_dark)
    col_var = sum((v - c_mean) ** 2 for v in col_dark) / len(col_dark)
    return row_var, col_var, col_dark_full, w, h


def detect_sideways_rotation_cw(img: Image.Image) -> int:
    """
    Uses projection variance to detect 90/270-degree sideways scanned pages.
    Returns `90` (clockwise rotation needed to bring vertical text lines horizontal) or `0`.
    """
    row_var, col_var, _, _, _ = _projection_stats(img)
    if col_var > 5e-4 and col_var > row_var * 1.65:
        return 90
    return 0


def detect_and_split_two_up(img: Image.Image) -> tuple[bool, list[Image.Image]]:
    """
    Detects scanned 2-up landscape textbook spreads (`w/h > 1.22` + center gutter valley
    in 44%..56% width with horizontal text lines on both halves) and splits left-to-right.
    Returns `(was_split, [left_img, right_img])` or `(False, [img])`.
    """
    orig_w, orig_h = img.size
    if orig_h <= 0 or (orig_w / orig_h) <= 1.22:
        return False, [img]

    row_var, col_var, col_dark_full, w, h = _projection_stats(img)
    if not col_dark_full or w < 40 or h < 40:
        return False, [img]

    # Do not confuse sideways 90/270 rotated portrait scans with 2-up spreads
    if col_var > 5e-4 and col_var > row_var * 1.65:
        return False, [img]

    left_slice = col_dark_full[int(w * 0.10) : int(w * 0.42)]
    c_start = int(w * 0.44)
    c_end = int(w * 0.56)
    center_slice = col_dark_full[c_start:c_end]
    right_slice = col_dark_full[int(w * 0.58) : int(w * 0.90)]
    if not left_slice or not center_slice or not right_slice:
        return False, [img]

    left_mean = sum(left_slice) / len(left_slice)
    right_mean = sum(right_slice) / len(right_slice)
    min_side = min(left_mean, right_mean)
    max_side = max(left_mean, right_mean)
    if min_side < 0.008 or max_side <= 0 or (min_side / max_side) < 0.18:
        return False, [img]

    win = max(3, int(w * 0.03))
    best_idx = 0
    gutter_min = 1.0
    if len(center_slice) >= win:
        for i in range(len(center_slice) - win + 1):
            val = sum(center_slice[i : i + win]) / win
            if val < gutter_min:
                gutter_min = val
                best_idx = i + win // 2
    else:
        gutter_min = min(center_slice)
        best_idx = center_slice.index(gutter_min)

    if gutter_min <= 0.25 * min_side or (gutter_min < 0.003 and min_side >= 0.015):
        split_frac = (c_start + best_idx) / float(w)
        split_x = max(1, min(orig_w - 1, int(round(split_frac * orig_w))))
        left_img = img.crop((0, 0, split_x, orig_h))
        right_img = img.crop((split_x, 0, orig_w, orig_h))
        return True, [left_img, right_img]

    return False, [img]


def crop_figures_from_image(
    img: Image.Image,
    blocks: list[Block],
    figures_dir: Path,
    *,
    mark_decorative_kinds: bool = True,
) -> int:
    """
    Crops non-decorative informational `FigureBlock`s from an already-oriented, pixel-capped Pillow image
    using normalized `[ymin, xmin, ymax, xmax]` (0..1000) bounding boxes.
    Never embeds base64 `image_data_uri`; writes PNG files to `figures_dir/{id}.png`.
    """
    if mark_decorative_kinds:
        mark_non_informational_figures_decorative(blocks)
    fig_blocks = [
        b
        for b in blocks
        if isinstance(b, FigureBlock)
        and not b.is_decorative
        and b.bbox
        and not (
            b.figure_kind in NON_INFORMATIONAL_FIGURE_KINDS
            and not is_giant_figure_bbox(b.bbox, GIANT_FIGURE_AREA_GUARD)
        )
    ]
    if not fig_blocks:
        return 0

    figures_dir.mkdir(parents=True, exist_ok=True)
    w, h = img.size
    cropped_count = 0

    for fb in fig_blocks:
        bbox = fb.bbox
        if not bbox or len(bbox) != 4:
            continue
        ymin, xmin, ymax, xmax = [max(0.0, min(1000.0, float(v))) for v in bbox]
        if ymax <= ymin or xmax <= xmin:
            continue

        pad = 2
        px0 = max(0, int((xmin / 1000.0) * w) - pad)
        py0 = max(0, int((ymin / 1000.0) * h) - pad)
        px1 = min(w, int((xmax / 1000.0) * w) + pad)
        py1 = min(h, int((ymax / 1000.0) * h) + pad)

        if (px1 - px0) < 48 or (py1 - py0) < 48:
            if mark_decorative_kinds:
                fb.is_decorative = True
            continue

        crop = img.crop((px0, py0, px1, py1))
        out_file = figures_dir / f"{fb.id}.png"
        crop.save(out_file, format="PNG", optimize=True)
        fb.local_path = str(out_file)
        fb.image_r2_key = f"figures/{fb.id}.png"
        fb.image_data_uri = None
        cropped_count += 1

    return cropped_count


def _is_corner_margin_stamp(bbox: list[float]) -> bool:
    """
    Returns True for small publisher/archive watermarks & corner stamps (e.g. ERIC, JSTOR,
    ProQuest, library stamps) tucked into a top/bottom page corner margin.
    """
    if len(bbox) != 4:
        return False
    ymin, xmin, ymax, xmax = [max(0.0, min(1000.0, float(v))) for v in bbox]
    w = max(0.0, xmax - xmin)
    h = max(0.0, ymax - ymin)
    area_frac = (w * h) / 1_000_000.0
    if area_frac > 0.045 or w > 210.0 or h > 150.0:
        return False
    in_vertical_margin = (ymin >= 820.0) or (ymax <= 160.0)
    in_horizontal_corner = (xmax <= 260.0) or (xmin >= 740.0)
    return in_vertical_margin and in_horizontal_corner


def _is_thin_rule_artifact(bbox: list[float]) -> bool:
    """Returns True for thin horizontal/vertical scanner border lines or decorative bars."""
    if len(bbox) != 4:
        return False
    ymin, xmin, ymax, xmax = [max(0.0, min(1000.0, float(v))) for v in bbox]
    w = max(1.0, xmax - xmin)
    h = max(1.0, ymax - ymin)
    aspect = max(w / h, h / w)
    return aspect >= 8.0 and min(w, h) <= 40.0


def deduplicate_repeated_logos_and_stamps(
    blocks: list[Block],
    *,
    total_pages: int = 1,
) -> int:
    """
    Marks explicit non-informational figure kinds (`logo`, `seal_stamp`, `signature`, `letterhead`,
    `decorative` covering <35% of page area), repeated logos, recurring corner watermarks/stamps
    (e.g. ERIC, JSTOR, library stamps), and thin scanner border lines as `is_decorative=True`
    across ALL document types so they are never blown up into content figures or announced repetitively.
    Returns number of figures marked decorative.
    """
    marked = mark_non_informational_figures_decorative(blocks)
    figs = [b for b in blocks if isinstance(b, FigureBlock) and not b.is_decorative]
    if not figs:
        return marked

    remaining: list[FigureBlock] = []
    for fb in figs:
        if fb.bbox and len(fb.bbox) == 4:
            if _is_thin_rule_artifact(fb.bbox):
                fb.is_decorative = True
                marked += 1
                continue
            if total_pages >= 2 and _is_corner_margin_stamp(fb.bbox):
                fb.is_decorative = True
                marked += 1
                continue
        remaining.append(fb)

    if len(remaining) < 2:
        return marked

    # Group by quantized bbox (for small figures <=14% page area) AND by cropped file hash
    bbox_pages: dict[tuple[int, int, int, int], set[int]] = {}
    hash_pages: dict[str, set[int]] = {}
    fig_hash: dict[str, str] = {}

    for fb in remaining:
        if fb.bbox and len(fb.bbox) == 4:
            ymin, xmin, ymax, xmax = fb.bbox
            area_frac = max(0.0, (ymax - ymin) * (xmax - xmin)) / 1_000_000.0
            if area_frac <= 0.14:
                qkey = (
                    int(round(ymin / 30.0)),
                    int(round(xmin / 30.0)),
                    int(round(ymax / 30.0)),
                    int(round(xmax / 30.0)),
                )
                bbox_pages.setdefault(qkey, set()).add(fb.page)

        if fb.local_path:
            lp = Path(fb.local_path)
            if lp.exists():
                h = hashlib.sha256(lp.read_bytes()).hexdigest()
                fig_hash[fb.id] = h
                hash_pages.setdefault(h, set()).add(fb.page)

    repeated_bboxes = {k for k, pages in bbox_pages.items() if len(pages) >= 3}
    repeated_hashes = {h for h, pages in hash_pages.items() if len(pages) >= 2}

    for fb in remaining:
        is_rep = False
        if fb.bbox and len(fb.bbox) == 4:
            ymin, xmin, ymax, xmax = fb.bbox
            area_frac = max(0.0, (ymax - ymin) * (xmax - xmin)) / 1_000_000.0
            if area_frac <= 0.14:
                qkey = (
                    int(round(ymin / 30.0)),
                    int(round(xmin / 30.0)),
                    int(round(ymax / 30.0)),
                    int(round(xmax / 30.0)),
                )
                if qkey in repeated_bboxes:
                    is_rep = True
                if fb.id in fig_hash and fig_hash[fb.id] in repeated_hashes:
                    is_rep = True
        elif fb.id in fig_hash and fig_hash[fb.id] in repeated_hashes:
            is_rep = True
        if is_rep:
            fb.is_decorative = True
            marked += 1

    return marked


def deduplicate_repeated_slide_logos(blocks: list[Block]) -> int:
    """Backward-compatible alias for `deduplicate_repeated_logos_and_stamps`."""
    pages = {b.page for b in blocks if getattr(b, "page", None)}
    return deduplicate_repeated_logos_and_stamps(blocks, total_pages=max(1, len(pages)))
