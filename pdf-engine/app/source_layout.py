"""Source geometry checks for information that word recall cannot measure."""
import re

import pymupdf as fitz

from app.ruled_tables import ruled_grids
from app.schemas import FigureBlock, FormFieldBlock, ParagraphBlock, TableBlock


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
    frames = plots(page, page.get_drawings())
    if not frames:
        return
    labels = _plot_labels(frames, blocks)
    for frame, caption in zip(frames, labels):
        position = next((i for i, b in enumerate(blocks) if b["bbox"][1] > frame.y0 + 2), len(blocks))
        blocks.insert(position, {"type": 1, "bbox": tuple(frame), "plot": True, "caption": caption})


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
