"""Source geometry checks for information that word recall cannot measure."""
from pathlib import Path
import re

import pymupdf as fitz

from app.plot_description import describe_vector_plot
from app.ruled_tables import ruled_grids
from app.schemas import FigureBlock, FormFieldBlock, ParagraphBlock, TableBlock

_GENERIC_FIG_ALT_RE = re.compile(
    r"^(?:figure\s+from\s+page\s+\d+|embedded\s+figure\b.*|graph\s+on\s+page\s+\d+.*)$",
    re.I,
)


def _norm_plot_label(text: str) -> str:
    s = (text or "").strip()
    s = s.replace("’", "'").replace("′", "'").replace("”", "''").replace("″", "''").replace('"', "''")
    return re.sub(r"\s+", "", s)


def plots(page, drawings):
    """A row of isolated plots with axes and a traced curve, not boxes or rules alone."""
    if page.rotation or not 4 <= len(drawings) <= 600 or not hasattr(page, "cluster_drawings"):
        return []
    curves = [d["rect"] for d in drawings if len(d["items"]) >= 12 and
              d["rect"].width > 30 and d["rect"].height > 10]
    if not curves:
        return []
    areas = page.cluster_drawings(drawings=drawings)
    words = page.get_text("words")
    frames = []
    for box in areas:
        if min(box.width, box.height) < 45 or box.get_area() > page.rect.get_area() / 4:
            continue
        # Respect the frame when a clipped curve extends past the printed border.
        rules = [d["rect"] for d in drawings if len(d["items"]) == 1 and d["rect"] in box]
        horizontal = [r for r in rules if r.width >= box.width * .8 and r.height < 2]
        vertical = [r for r in rules if r.height >= box.height * .6 and r.width < 2]
        if len(horizontal) < 2 or len(vertical) < 2:
            continue
        frame = fitz.Rect(min(r.x0 for r in vertical), min(r.y0 for r in horizontal),
                          max(r.x1 for r in vertical), max(r.y1 for r in horizontal))
        if min(frame.width, frame.height) < 45 or any(((w[0]+w[2])/2, (w[1]+w[3])/2) in frame for w in words):
            continue
        frames.append(frame)
    if not 2 <= len(frames) <= 20 or not any(r.intersects(c) for c in curves for r in frames):
        return []
    return sorted(frames, key=lambda r: (round(r.y0 / 4), r.x0))


def add_plot_crops(page, blocks):
    """Feed missing vector-only graphics to the ordinary bounded image cropper."""
    if page.rotation or page.first_widget or any(b["type"] == 1 for b in blocks):
        return
    drawings = page.get_drawings()
    frames = plots(page, drawings)
    if not frames:
        return
    labels = _plot_labels(frames, blocks)
    for frame, caption in zip(frames, labels):
        position = next((i for i, b in enumerate(blocks) if b["bbox"][1] > frame.y0 + 2), len(blocks))
        desc = describe_vector_plot(frame, drawings)
        blocks.insert(position, {
            "type": 1,
            "bbox": tuple(frame),
            "plot": True,
            "caption": caption,
            "alt_text": desc,
            "needs_human_alt_review": desc is None,
        })


def _plot_labels(frames, blocks):
    """Move short, uniquely aligned labels only if the entire set can be paired."""
    candidates = []
    for b in blocks:
        for line in b.get("lines", []):
            label = "".join(s["text"] for s in line["spans"]).strip()
            if re.fullmatch(r"[\w]{1,4}[.)'’”′″]*", label):
                candidates.append((line, label))
    used = set()
    captions = []
    for frame in frames:
        matches = [(line, label) for line, label in candidates
                   if 0 <= line["bbox"][1] - frame.y1 <= 10
                   and abs(line["bbox"][0] - frame.x0) <= 4]
        if len(matches) != 1 or id(matches[0][0]) in used:
            return [None] * len(frames)
        used.add(id(matches[0][0]))
        captions.append(matches[0][1])
    if len(set(captions)) != len(frames):
        return [None] * len(frames)
    kept = []
    for b in blocks:
        lines = [line for line in b.get("lines", []) if id(line) not in used]
        if len(lines) == len(b.get("lines", [])):
            kept.append(b)
        elif lines:
            kept.append(dict(b, lines=lines, bbox=lines[0]["bbox"]))
    blocks[:] = kept
    return captions


def recover_vector_plot_figures(page, blocks, page_image, figures_dir: Path) -> int:
    """Pair vector coordinate-plot frames with uncropped or undescribed FigureBlocks (production Gemini & offline).

    When a digital PDF contains isolated vector coordinate plots (`plots(page, drawings)`) and
    extraction emitted placeholder FigureBlocks lacking bounding boxes, cropped PNGs, captions, or
    descriptions, crop each frame directly from the rendered page image, pair geometric captions,
    remove redundant standalone label-only paragraphs, and supply objective geometric descriptions.
    """
    if page.rotation or page.first_widget or page_image is None:
        return 0
    drawings = page.get_drawings()
    frames = plots(page, drawings)
    if not frames:
        return 0
    pw, ph = float(page.rect.width), float(page.rect.height)
    if pw <= 0 or ph <= 0:
        return 0
    iw, ih = page_image.size

    figs = [b for b in blocks if isinstance(b, FigureBlock) and not b.is_decorative]
    uncropped = [f for f in figs if not f.local_path or not f.bbox]
    # Only pair when the page's vector plots are missing crops/descriptions
    if not uncropped and len(figs) >= len(frames):
        needs_desc = [f for f in figs if not (f.alt_text or "").strip() or _GENERIC_FIG_ALT_RE.match((f.alt_text or "").strip())]
        if not needs_desc:
            return 0

    dict_blocks = [b for b in page.get_text("dict").get("blocks", []) if isinstance(b, dict) and b.get("type") == 0]
    labels = _plot_labels(frames, list(dict_blocks))
    figures_dir.mkdir(parents=True, exist_ok=True)

    # Pair frames with existing uncropped FigureBlocks when counts match, otherwise insert missing ones
    if len(uncropped) == len(frames):
        paired = list(zip(frames, labels, uncropped))
    elif len(figs) == len(frames):
        paired = list(zip(frames, labels, figs))
    else:
        return 0

    cropped_count = 0
    assigned_labels: set[str] = set()
    for frame, caption, fig in paired:
        norm_bbox = [
            round(max(0.0, min(1000.0, (frame.y0 / ph) * 1000.0)), 1),
            round(max(0.0, min(1000.0, (frame.x0 / pw) * 1000.0)), 1),
            round(max(0.0, min(1000.0, (frame.y1 / ph) * 1000.0)), 1),
            round(max(0.0, min(1000.0, (frame.x1 / pw) * 1000.0)), 1),
        ]
        if not fig.local_path or not fig.bbox:
            fig.bbox = norm_bbox
            px0 = max(0, min(iw - 1, int(round((frame.x0 / pw) * iw)) - 2))
            py0 = max(0, min(ih - 1, int(round((frame.y0 / ph) * ih)) - 2))
            px1 = max(px0 + 1, min(iw, int(round((frame.x1 / pw) * iw)) + 2))
            py1 = max(py0 + 1, min(ih, int(round((frame.y1 / ph) * ih)) + 2))
            crop_path = figures_dir / f"{fig.id}.png"
            page_image.crop((px0, py0, px1, py1)).save(crop_path, format="PNG")
            fig.local_path = str(crop_path)
            fig.image_r2_key = f"figures/{fig.id}.png"
            cropped_count += 1
        if caption and not (fig.caption or "").strip():
            fig.caption = caption
            assigned_labels.add(_norm_plot_label(caption))
        cur_alt = (fig.alt_text or "").strip()
        if not cur_alt or _GENERIC_FIG_ALT_RE.match(cur_alt):
            desc = describe_vector_plot(frame, drawings)
            if desc:
                fig.alt_text = desc
                fig.needs_human_alt_review = False
            else:
                fig.alt_text = f"Graph on page {fig.page}, description needed"
                fig.needs_human_alt_review = True

    if assigned_labels:
        # Remove orphan standalone label paragraphs whose label moved onto the paired FigureBlock caption
        consumed: set[str] = set()
        cleaned_blocks = []
        for b in blocks:
            if isinstance(b, ParagraphBlock):
                txt = "".join(r.text or "" for r in b.runs if not r.math_latex).strip()
                norm = _norm_plot_label(txt)
                if norm and norm in assigned_labels and norm not in consumed:
                    consumed.add(norm)
                    continue
            cleaned_blocks.append(b)
        blocks[:] = cleaned_blocks

    return cropped_count


def check_layout(page, blocks, meta, native):
    if not native or meta.is_scanned or meta.was_two_up_split or meta.is_blank:
        return
    fields = [b for b in blocks if isinstance(b, FormFieldBlock) and not b.source_field]
    rules = len(re.findall(r"_{3,}", native))
    if rules >= 6 and not page.first_widget:
        inline = sum(len(re.findall(r"_{3,}", "".join(r.text for r in b.runs)))
                     for b in blocks if isinstance(b, ParagraphBlock))
        if inline and fields and inline + len(fields) > rules:
            meta.review_warnings.append(
                "Printed blanks and separate fields may ask for the same answer twice. "
                "Compare both form exports and remove duplicate inputs before publishing."
            )
    drawings = page.get_drawings()
    if not 4 <= len(drawings) <= 1500:
        return
    frames = plots(page, drawings)
    if frames:
        figures = [b for b in blocks if isinstance(b, FigureBlock) and not b.is_decorative]
        if len(figures) < len(frames) or any(f.needs_human_alt_review for f in figures):
            meta.review_warnings.append(
                "Compare the plotted graphs with the original. Check each curve, its label and its text "
                "description. If a graph is missing, do not publish this copy."
            )
    if page.first_widget or any(isinstance(b, TableBlock) for b in blocks):
        return
    for grid in ruled_grids(page):
        if grid.row_count < 3 or grid.col_count < 2:
            continue
        rows = grid.extract()
        # Exclude slide frames and empty answer grids already represented by inputs.
        if sum(sum(bool(v and v.strip()) for v in row) >= 2 for row in rows) < 3:
            continue
        meta.review_warnings.append(
            "A grid in the original has no matching table. Check each value with its row, column and "
            "heading. If the relationships are missing, restore the table before publishing."
        )
        break
