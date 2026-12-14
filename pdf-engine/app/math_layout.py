"""General geometric 2D math layout reconstruction for digital PDFs.

Recovers structured LaTeX and spoken descriptions (MathBlock and inline math
TextRuns) from digital PDFs containing TeX/math fonts, horizontal fraction bars,
radical vincula, overbars, big operators with limits, and geometric superscripts
and subscripts. Declines pages without genuine mathematical layout signals so
ordinary prose, tables, and forms are completely unaffected.
"""
from __future__ import annotations

import re
from typing import Any

import pymupdf as fitz

from app.column_layout import detect_native_column_zones
from app.math_atoms import _Atom, _LIST_MARKER_RE, _MATH_UNICODE_CHARS
from app.math_geometry import _build_2d_nodes
from app.math_lines import _group_visual_lines, _render_line_to_runs_or_math
from app.schemas import Block, FigureBlock, HeadingBlock, MathBlock, ParagraphBlock, TextRun
from app.tex_fonts import base_font_name, decode_tex_span, is_tex_math_extension_font, is_tex_math_font

_HEADING_PREFIX_RE = re.compile(r"^(?:Problem|Exercise|Theorem|Lemma|Definition|Corollary|Example)\s+\d+", re.I)


def _safe_links(page: fitz.Page) -> list[tuple[fitz.Rect, str]]:
    """Collect links while ignoring tiny icon-only internal navigation links."""
    out: list[tuple[fitz.Rect, str]] = []
    for lnk in page.get_links() or []:
        uri = lnk.get("uri")
        dest_page = lnk.get("page")
        rect = lnk.get("from")
        if not rect:
            continue
        r = fitz.Rect(rect)
        if uri:
            out.append((r, str(uri).strip()))
        elif isinstance(dest_page, int) and dest_page >= 0:
            # Skip tiny navigation-toolbar icon links (e.g. Beamer bottom-right arrows)
            if r.width <= 16.0 and r.height <= 16.0:
                txt = (page.get_textbox(r) or "").strip()
                if not re.search(r"[A-Za-z]{2,}", txt):
                    continue
            out.append((r, f"#page-{dest_page + 1}"))
    return out


def _match_link(bbox: tuple[float, float, float, float], links: list[tuple[fitz.Rect, str]]) -> str | None:
    s_rect = fitz.Rect(bbox)
    s_area = max(s_rect.get_area(), 1e-3)
    for lr, uri in links:
        inter = s_rect & lr
        if not inter.is_empty and (inter.get_area() / s_area) >= 0.45:
            return uri
    return None


def _horizontal_bars(page: fitz.Page) -> list[tuple[float, float, float]]:
    """Extract thin horizontal vector rules that could be fraction bars, vincula, or overbars."""
    pw = float(page.rect.width) or 612.0
    bars: list[tuple[float, float, float]] = []
    v_rules: list[tuple[float, float, float]] = []
    filled_boxes: list[fitz.Rect] = []
    try:
        drawings = page.get_drawings() or []
    except Exception:
        return bars
    for d in drawings:
        r = d["rect"]
        w, h = float(r.width), float(r.height)
        items = d.get("items") or []
        if d.get("fill") is not None and w >= 20.0 and h >= 8.0:
            filled_boxes.append(r)
        if len(items) == 1 and items[0][0] in ("l", "re"):
            if w <= 1.6 and h >= 6.0:
                v_rules.append((0.5 * (float(r.x0) + float(r.x1)), float(r.y0), float(r.y1)))
            elif h <= 1.6 and 3.0 <= w <= pw * 0.72:
                bars.append((float(r.x0), 0.5 * (float(r.y0) + float(r.y1)), float(r.x1)))
    # Filter out table grid lines (touching vertical lines) and shaded box top/bottom borders
    filtered: list[tuple[float, float, float]] = []
    for x0, y, x1 in bars:
        touches_v = any(
            (abs(vx - x0) <= 2.5 or abs(vx - x1) <= 2.5) and vy0 - 2.5 <= y <= vy1 + 2.5
            for vx, vy0, vy1 in v_rules
        )
        if touches_v:
            continue
        on_box_edge = any(
            x0 >= fb.x0 - 2.5 and x1 <= fb.x1 + 2.5
            and (abs(y - fb.y0) <= 2.0 or abs(y - fb.y1) <= 2.0)
            for fb in filled_boxes
        )
        if on_box_edge:
            continue
        filtered.append((x0, y, x1))
    # Deduplicate overlapping identical bars
    filtered.sort(key=lambda b: (round(b[1], 1), round(b[0], 1), -(b[2] - b[0])))
    dedup: list[tuple[float, float, float]] = []
    for x0, y, x1 in filtered:
        if any(abs(y - dy) <= 0.8 and abs(x0 - dx0) <= 1.5 and abs(x1 - dx1) <= 1.5 for dx0, dy, dx1 in dedup):
            continue
        dedup.append((x0, y, x1))
    return dedup


def page_has_math_layout(page: fitz.Page, dict_blocks: list[dict[str, Any]]) -> bool:
    """Fast gate: true only when the page shows dedicated math fonts, math symbols, or math scripts."""
    if page.rotation or page.first_widget:
        return False
    col_layout = detect_native_column_zones(page)
    if col_layout is not None and col_layout.num_columns >= 2:
        return False
    for b in dict_blocks:
        if not isinstance(b, dict) or b.get("type") != 0:
            continue
        for line in b.get("lines", []):
            spans = [s for s in line.get("spans", []) if (s.get("text") or "").strip()]
            for si, span in enumerate(spans):
                txt = (span.get("text") or "").strip()
                font = span.get("font", "")
                if is_tex_math_font(font):
                    return True
                if any(ch in _MATH_UNICODE_CHARS for ch in txt):
                    return True
                # Detect subscripted/superscripted italic math variables (e.g. A_i, B_i, x^2)
                if si > 0:
                    prev = spans[si - 1]
                    p_txt = (prev.get("text") or "").strip()
                    p_sz = float(prev.get("size", 11.0))
                    c_sz = float(span.get("size", 11.0))
                    p_fl = int(prev.get("flags", 0))
                    p_ital = bool(p_fl & 2) or "ital" in base_font_name(prev.get("font", "")).lower()
                    if (
                        p_ital
                        and re.fullmatch(r"[A-Za-z]", p_txt)
                        and c_sz <= p_sz * 0.85
                        and re.fullmatch(r"[A-Za-z0-9]{1,3}", txt)
                    ):
                        p_mid = 0.5 * (prev["bbox"][1] + prev["bbox"][3])
                        c_mid = 0.5 * (span["bbox"][1] + span["bbox"][3])
                        if abs(c_mid - p_mid) >= 0.12 * p_sz:
                            return True
    return False


def _collect_atoms(
    dict_blocks: list[dict[str, Any]],
    links: list[tuple[fitz.Rect, str]],
) -> tuple[list[_Atom], list[dict[str, Any]]]:
    atoms: list[_Atom] = []
    non_text: list[dict[str, Any]] = []
    for b in dict_blocks:
        if not isinstance(b, dict):
            continue
        if b.get("type") != 0:
            non_text.append(b)
            continue
        for line in b.get("lines", []):
            for span in line.get("spans", []):
                raw_txt = span.get("text", "")
                if not raw_txt or not raw_txt.strip():
                    continue
                raw_font = span.get("font", "")
                font = base_font_name(raw_font)
                is_cmex = is_tex_math_extension_font(font)
                decoded = decode_tex_span(font, raw_txt)
                if not decoded.strip():
                    continue
                bbox = span["bbox"]
                x0, y0, x1, y1 = float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])
                flags = int(span.get("flags", 0))
                fl = font.lower()
                is_italic = bool(flags & 2) or "ital" in fl or "obli" in fl or fl.startswith("cmmi")
                is_bold = bool(flags & 16) or "bold" in fl or fl.startswith("cmbx")
                is_math_f = is_tex_math_font(font) or fl.startswith("cmss")
                is_big_delim = is_cmex and decoded.strip() in ("(", ")", "[", "]", "{", "}", "⌊", "⌋", "⌈", "⌉", "⟨", "⟩")
                href = _match_link((x0, y0, x1, y1), links)
                atoms.append(
                    _Atom(
                        kind="span",
                        x0=x0, y0=y0, x1=x1, y1=y1,
                        mid_y=0.5 * (y0 + y1),
                        size=float(span.get("size", 11.0)),
                        text=decoded,
                        font=font,
                        is_cmex=is_cmex,
                        is_math_font=is_math_f,
                        is_italic=is_italic,
                        is_bold=is_bold,
                        href=href,
                        is_big_delim=is_big_delim,
                    )
                )
    return atoms, non_text


def _runs_plain(runs: list[TextRun]) -> str:
    return re.sub(r"\s+", " ", "".join(r.text or "" for r in runs)).strip()


def extract_math_page_blocks(
    page: fitz.Page,
    page_num: int,
    dict_blocks: list[dict[str, Any]],
    *,
    median_size: float,
    include_images: bool = True,
    id_prefix: str = "",
) -> tuple[list[Block], str | None] | None:
    """Reconstruct page blocks with structured math when the page has genuine math layout."""
    if not page_has_math_layout(page, dict_blocks):
        return None

    links = _safe_links(page)
    bars = _horizontal_bars(page)
    atoms, non_text = _collect_atoms(dict_blocks, links)
    if not atoms:
        return None

    # Build 2D nodes (radicals, fractions, overbars, big operators) and group lines
    all_atoms = _build_2d_nodes(atoms, bars)
    lines = _group_visual_lines(all_atoms)
    if not lines:
        return None

    # Build positioned items (y0, kind, payload) so figures/plots stay in exact vertical order
    positioned: list[tuple[float, str, Any]] = []
    bullet_icons: list[tuple[float, float]] = []  # (x1, y_mid) of tiny decorative bullet images
    pw, ph = float(page.rect.width) or 1.0, float(page.rect.height) or 1.0
    if include_images:
        for nb in non_text:
            if nb.get("type") != 1:
                continue
            r = fitz.Rect(nb["bbox"])
            if not nb.get("plot") and min(r.width, r.height) <= 14.0:
                bullet_icons.append((float(r.x1), 0.5 * (float(r.y0) + float(r.y1))))
                continue
            bbox = [
                round((r.y0 / ph) * 1000, 1),
                round((r.x0 / pw) * 1000, 1),
                round((r.y1 / ph) * 1000, 1),
                round((r.x1 / pw) * 1000, 1),
            ]
            positioned.append((r.y0, "figure", (bbox, nb)))

    for line in lines:
        y0 = min(a.y0 for a in line)
        y1 = max(a.y1 for a in line)
        x0 = min(a.x0 for a in line)
        max_sz = max(a.size for a in line)
        kind, payload = _render_line_to_runs_or_math(line)
        positioned.append((y0, kind, (y0, y1, x0, max_sz, payload)))

    positioned.sort(key=lambda item: item[0])

    # Emit blocks, merging wrapped prose lines cleanly while keeping headings, list items, and math blocks distinct
    blocks: list[Block] = []
    detected_title: str | None = None
    b_idx = 0
    prev_para_meta: tuple[float, float, float] | None = None  # (y1, x0, size)

    for _, kind, payload in positioned:
        if kind == "figure":
            bbox, nb = payload
            # Ignore tiny decorative bullet icons (< 14pt) when deciding paragraph continuation
            r_nb = fitz.Rect(nb["bbox"])
            if not nb.get("plot") and min(r_nb.width, r_nb.height) <= 14.0:
                continue
            prev_para_meta = None
            b_idx += 1
            alt = nb.get("alt_text") or (
                f"Graph on page {page_num}, description needed" if nb.get("plot")
                else f"Embedded figure on page {page_num}"
            )
            needs_rev = bool(nb.get("needs_human_alt_review", True))
            blocks.append(
                FigureBlock(
                    id=f"p{page_num}-{id_prefix}b{b_idx}",
                    page=page_num,
                    bbox=bbox,
                    alt_text=alt,
                    figure_kind="chart" if nb.get("plot") else None,
                    caption=nb.get("caption") if nb.get("plot") else None,
                    needs_human_alt_review=needs_rev,
                )
            )
            continue

        y0, y1, x0, max_sz, data = payload
        if kind == "math":
            prev_para_meta = None
            latex, spoken = data
            b_idx += 1
            blocks.append(
                MathBlock(
                    id=f"p{page_num}-{id_prefix}b{b_idx}",
                    page=page_num,
                    latex=latex,
                    spoken_alt=spoken,
                    display=True,
                )
            )
            continue

        runs: list[TextRun] = data
        joined = _runs_plain(runs)
        if not joined:
            continue

        has_inline_math = any(r.math_latex for r in runs)
        is_heading = (not has_inline_math) and max_sz >= median_size * 1.25 and len(joined) <= 140
        if is_heading:
            prev_para_meta = None
            b_idx += 1
            lvl = 1 if max_sz >= median_size * 1.55 else 2
            if page_num == 1 and detected_title is None and lvl == 1:
                detected_title = joined
            blocks.append(HeadingBlock(id=f"p{page_num}-{id_prefix}b{b_idx}", page=page_num, level=lvl, text=joined))
            continue

        # Decide whether this line is a wrapped continuation of the previous paragraph
        line_mid_y = 0.5 * (y0 + y1)
        has_bullet_icon = any(
            abs(by - line_mid_y) <= max(6.0, max_sz * 0.6) and 0.0 <= x0 - bx1 <= 24.0
            for bx1, by in bullet_icons
        )
        starts_new_item = bool(
            has_bullet_icon
            or _LIST_MARKER_RE.match(joined.split()[0])
            or _HEADING_PREFIX_RE.match(joined)
            or re.match(r"^\d{1,2}\s+[A-Z]", joined)
        )
        can_merge = (
            prev_para_meta is not None
            and isinstance(blocks[-1], ParagraphBlock)
            and not starts_new_item
            and 0.0 <= (y0 - prev_para_meta[0]) <= max(3.5, prev_para_meta[2] * 0.36)
            and abs(x0 - prev_para_meta[1]) <= 18.0
            and abs(max_sz - prev_para_meta[2]) <= 1.2
        )
        # Never merge an item line ("a) 9x^7") into a preceding "Problem 1:" prompt
        if can_merge and _HEADING_PREFIX_RE.match(_runs_plain(blocks[-1].runs)):
            # Only merge wrapped prose continuation of the Problem prompt itself (not an exercise starting with a) or math)
            if has_inline_math and not re.search(r"-$", _runs_plain(blocks[-1].runs)):
                can_merge = False
        if can_merge:
            prev_runs = blocks[-1].runs
            # De-hyphenate wrapped English word ("func-" + "tions" -> "functions")
            if (
                prev_runs
                and not prev_runs[-1].math_latex
                and re.search(r"[A-Za-z]{2,}-$", prev_runs[-1].text or "")
                and runs
                and not runs[0].math_latex
                and re.match(r"^[a-z]{2,}", (runs[0].text or "").lstrip())
            ):
                prev_runs[-1] = prev_runs[-1].model_copy(update={"text": (prev_runs[-1].text or "")[:-1]})
                runs[0] = runs[0].model_copy(update={"text": (runs[0].text or "").lstrip()})
            else:
                prev_runs.append(TextRun(text=" "))
            prev_runs.extend(runs)
            prev_para_meta = (y1, min(prev_para_meta[1], x0), max_sz)
        else:
            b_idx += 1
            blocks.append(ParagraphBlock(id=f"p{page_num}-{id_prefix}b{b_idx}", page=page_num, runs=runs))
            prev_para_meta = (y1, x0, max_sz)

    # Confirm at least one structured math element was recovered; otherwise return None to keep baseline behavior
    has_any_math = any(
        isinstance(b, MathBlock) or (isinstance(b, ParagraphBlock) and any(r.math_latex for r in b.runs))
        for b in blocks
    )
    if not has_any_math:
        return None
    return blocks, detected_title
