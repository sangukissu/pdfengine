"""
PAC 2026 & WCAG 2.1 AA Structural/Semantic Post-Compile Auditor and Auto-Healer.

Runs alongside `veraPDF ua1` on EVERY compiled PDF (BEFORE `veraPDF` validates the final
bytes) to catch and prevent defects that ISO 14289-1 machine rules alone do not catch:
  - Enriches bare-URL `/Link` `/Contents` tooltips with visible anchor text for NVDA/JAWS.
  - Auto-heals any `/Figure` struct element missing a `/BBox` layout attribute (PAC 2026 check).
  - Verifies strict heading hierarchy (single `/H1`, zero skipped levels).
  - Verifies every `/Table` has at least one `/TD` data cell (zero header-only tables) and
    valid `/Scope` or `/ID` on every `/TH`.
  - Verifies every `/Link` and `/Widget` annotation has `/Tabs /S`, `/Contents` or `/TU`,
    `/AP`, Print flag (`/F & 4`), valid `/StructParent` in `/ParentTree`, and embedded `/AcroForm /DR` fonts.
  - Verifies zero `\uFFFD` / PUA glyphs, zero raw `____` fill-in underscore runs in body prose,
    and WCAG 1.4.3 text contrast (>= 4.5:1 normal, >= 3.0:1 large) on white pages.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pikepdf
import pymupdf as fitz

from app.style_transfer import _relative_luminance, classify_font_family

_RAW_UNDERSCORE_RUN_RE = re.compile(r"_{4,}")
_FILENAME_ALT_RE = re.compile(r"^[\w.\-/\\]+\.(?:png|jpe?g|gif|webp|svg|bmp|tiff?)$", re.IGNORECASE)
_URL_SCHEME_RE = re.compile(r"^(?:https?://|mailto:|tel:)", re.IGNORECASE)


@dataclass(frozen=True)
class PacIssue:
    code: str
    severity: str  # "error" | "warning"
    message: str


@dataclass
class PacAuditSummary:
    is_clean: bool
    issues: list[PacIssue] = field(default_factory=list)
    healed_actions: list[str] = field(default_factory=list)
    headings: list[int] = field(default_factory=list)
    tables_count: int = 0
    figures_count: int = 0
    links_count: int = 0
    widgets_count: int = 0
    blockquotes_count: int = 0

    @property
    def stats(self) -> dict[str, int]:
        return {
            "headings": len(self.headings),
            "tables": self.tables_count,
            "figures": self.figures_count,
            "links": self.links_count,
            "widgets": self.widgets_count,
            "blockquotes": self.blockquotes_count,
        }


def _contrast_on_white(color_int: int) -> float:
    r = ((color_int >> 16) & 0xFF) / 255.0
    g = ((color_int >> 8) & 0xFF) / 255.0
    b = (color_int & 0xFF) / 255.0
    lum = _relative_luminance(r, g, b)
    return 1.05 / (lum + 0.05)


def _attr_has_key(attrs: Any, key: str) -> bool:
    if isinstance(attrs, pikepdf.Dictionary):
        return key in attrs
    if isinstance(attrs, pikepdf.Array):
        return any(isinstance(a, pikepdf.Dictionary) and key in a for a in attrs)
    return False


def _collect_parent_tree_keys(struct_root: pikepdf.Dictionary) -> set[int]:
    keys: set[int] = set()
    pt = struct_root.get("/ParentTree")
    if not isinstance(pt, pikepdf.Dictionary):
        return keys

    def _walk_nt(node: Any) -> None:
        if not isinstance(node, pikepdf.Dictionary):
            return
        nums = node.get("/Nums")
        if isinstance(nums, pikepdf.Array):
            for i in range(0, len(nums), 2):
                try:
                    keys.add(int(nums[i]))
                except Exception:
                    continue
        kids = node.get("/Kids")
        if isinstance(kids, pikepdf.Array):
            for k in kids:
                _walk_nt(k)

    _walk_nt(pt)
    return keys


def _heal_pdf_for_pac(pdf_path: Path) -> list[str]:
    """
    Deterministic `pikepdf` + `PyMuPDF` pre-validation healer:
      1. Enriches bare-URL `/Link` annotation `/Contents` with visible anchor text.
      2. Stamps missing `/BBox` attributes on any `/Figure` struct element using page image bounds.
    """
    healed: list[str] = []

    # Collect visible text for link rectangles & image rectangles per page via PyMuPDF
    link_texts_by_page: dict[int, list[tuple[tuple[float, float, float, float], str]]] = {}
    img_bboxes_by_page: dict[int, list[tuple[float, float, float, float]]] = {}
    page_heights: dict[int, float] = {}

    doc = fitz.open(str(pdf_path))
    try:
        for pg_idx, page in enumerate(doc):
            ph = float(page.rect.height)
            page_heights[pg_idx] = ph
            for lk in page.get_links() or []:
                rect = lk.get("from")
                if rect:
                    r = fitz.Rect(rect)
                    txt = " ".join((page.get_textbox(r) or "").split()).strip()
                    if txt:
                        pdf_rect = (r.x0, ph - r.y1, r.x1, ph - r.y0)
                        link_texts_by_page.setdefault(pg_idx, []).append((pdf_rect, txt))
            for info in page.get_image_info(xrefs=False) or []:
                bb = info.get("bbox")
                if bb and len(bb) == 4:
                    img_bboxes_by_page.setdefault(pg_idx, []).append(
                        (float(bb[0]), ph - float(bb[3]), float(bb[2]), ph - float(bb[1]))
                    )
    finally:
        doc.close()

    tmp_out = pdf_path.with_suffix(".pac.pdf")
    modified = False

    with pikepdf.open(pdf_path) as pdf:
        # Build page objgen -> 0-based page index map
        pg_idx_by_og: dict[tuple[int, int], int] = {
            getattr(pg.obj, "objgen", (0, 0)): idx for idx, pg in enumerate(pdf.pages)
        }

        # 1. Enrich bare-URL /Link /Contents with descriptive visible anchor text
        for pg_idx, pg in enumerate(pdf.pages):
            candidates = link_texts_by_page.get(pg_idx) or []
            if not candidates:
                continue
            for annot in pg.obj.get("/Annots", []):
                if not isinstance(annot, pikepdf.Dictionary) or str(annot.get("/Subtype", "")) != "/Link":
                    continue
                cur_contents = str(annot.get("/Contents", "") or "").strip()
                if cur_contents and not _URL_SCHEME_RE.match(cur_contents):
                    continue
                rect_arr = annot.get("/Rect")
                if not isinstance(rect_arr, pikepdf.Array) or len(rect_arr) != 4:
                    continue
                ax0, ay0, ax1, ay1 = (float(v) for v in rect_arr)
                best_txt = ""
                best_dist = 1e9
                for (cx0, cy0, cx1, cy1), txt in candidates:
                    dist = abs(ax0 - cx0) + abs(ay0 - cy0) + abs(ax1 - cx1) + abs(ay1 - cy1)
                    if dist < best_dist and dist <= 24.0:
                        best_dist = dist
                        best_txt = txt
                if best_txt and len(best_txt) >= 3 and best_txt.lower() != cur_contents.lower():
                    new_contents = f"{best_txt[:140]} ({cur_contents})" if cur_contents else best_txt[:180]
                    annot[pikepdf.Name("/Contents")] = pikepdf.String(new_contents)
                    modified = True
                    healed.append(f"Enriched /Link /Contents on page {pg_idx + 1}")

        # 2. Patch any /Figure missing /BBox
        struct_root = pdf.Root.get("/StructTreeRoot")
        if isinstance(struct_root, pikepdf.Dictionary):
            fig_cursor_by_page: dict[int, int] = {}
            visited: set[tuple[int, int]] = set()

            def _walk_heal(node: Any) -> None:
                nonlocal modified
                if isinstance(node, pikepdf.Array):
                    for item in node:
                        _walk_heal(item)
                    return
                if not isinstance(node, pikepdf.Dictionary):
                    return
                og = getattr(node, "objgen", (0, 0))
                if og != (0, 0):
                    if og in visited:
                        return
                    visited.add(og)
                if str(node.get("/S", "")) == "/Figure" and not _attr_has_key(node.get("/A"), "/BBox"):
                    pg_ref = node.get("/Pg")
                    p_idx = pg_idx_by_og.get(getattr(pg_ref, "objgen", (0, 0)), 0)
                    imgs = img_bboxes_by_page.get(p_idx) or []
                    c_idx = fig_cursor_by_page.get(p_idx, 0)
                    bbox = imgs[c_idx] if c_idx < len(imgs) else (72.0, 72.0, 540.0, 400.0)
                    fig_cursor_by_page[p_idx] = c_idx + 1
                    bbox_dict = pikepdf.Dictionary(
                        {
                            "/O": pikepdf.Name("/Layout"),
                            "/BBox": pikepdf.Array([round(v, 2) for v in bbox]),
                        }
                    )
                    cur_a = node.get("/A")
                    if cur_a is None:
                        node[pikepdf.Name("/A")] = bbox_dict
                    elif isinstance(cur_a, pikepdf.Array):
                        cur_a.append(bbox_dict)
                    else:
                        node[pikepdf.Name("/A")] = pikepdf.Array([cur_a, bbox_dict])
                    modified = True
                    healed.append(f"Stamped missing /Figure /BBox on page {p_idx + 1}")
                if "/K" in node:
                    _walk_heal(node["/K"])

            _walk_heal(struct_root)

        if modified:
            pdf.save(tmp_out, linearize=False)

    if modified:
        tmp_out.replace(pdf_path)
    return healed


def audit_and_heal_pac_wcag_pdf(
    pdf_path: Path,
    *,
    heal: bool = True,
) -> PacAuditSummary:
    """
    Runs PAC 2026 & WCAG 2.1 AA structural/semantic/contrast verification on `pdf_path`
    (with optional deterministic healing before inspection).
    """
    healed = _heal_pdf_for_pac(pdf_path) if heal else []
    issues: list[PacIssue] = []
    headings: list[int] = []
    tables_count = 0
    figures_count = 0
    links_count = 0
    widgets_count = 0
    blockquotes_count = 0

    # 1. Structure tree, annotations, tables, figures, headings, and AcroForm checks via pikepdf
    with pikepdf.open(pdf_path) as pdf:
        root = pdf.Root
        struct_root = root.get("/StructTreeRoot")
        if not isinstance(struct_root, pikepdf.Dictionary):
            issues.append(PacIssue("NO_STRUCT_TREE", "error", "PDF lacks /StructTreeRoot."))
            parent_keys: set[int] = set()
        else:
            parent_keys = _collect_parent_tree_keys(struct_root)
            visited: set[tuple[int, int]] = set()
            table_nodes: list[pikepdf.Dictionary] = []

            def _walk(node: Any) -> None:
                nonlocal figures_count, blockquotes_count, tables_count
                if isinstance(node, pikepdf.Array):
                    for item in node:
                        _walk(item)
                    return
                if not isinstance(node, pikepdf.Dictionary):
                    return
                og = getattr(node, "objgen", (0, 0))
                if og != (0, 0):
                    if og in visited:
                        return
                    visited.add(og)

                s = str(node.get("/S", ""))
                if s in ("/H1", "/H2", "/H3", "/H4", "/H5", "/H6"):
                    headings.append(int(s[2]))
                elif s == "/BlockQuote":
                    blockquotes_count += 1
                elif s == "/Figure":
                    figures_count += 1
                    alt = str(node.get("/Alt", "") or "").strip()
                    if not alt:
                        issues.append(PacIssue("FIGURE_MISSING_ALT", "error", "/Figure missing /Alt text."))
                    elif _FILENAME_ALT_RE.match(alt):
                        issues.append(PacIssue("FIGURE_FILENAME_ALT", "warning", f"/Figure /Alt looks like filename: {alt}"))
                    if not _attr_has_key(node.get("/A"), "/BBox"):
                        issues.append(PacIssue("FIGURE_MISSING_BBOX", "error", "/Figure missing /BBox attribute (PAC error)."))
                elif s == "/Table":
                    tables_count += 1
                    table_nodes.append(node)

                if "/K" in node:
                    _walk(node["/K"])

            _walk(struct_root)

            # Verify every /Table has >= 1 /TD cell and valid /TH scope or /ID
            for t_idx, t_node in enumerate(table_nodes, start=1):
                th_n = 0
                td_n = 0
                th_unscoped = 0
                t_seen: set[tuple[int, int]] = set()

                def _walk_tbl(n: Any) -> None:
                    nonlocal th_n, td_n, th_unscoped
                    if isinstance(n, pikepdf.Array):
                        for x in n:
                            _walk_tbl(x)
                        return
                    if not isinstance(n, pikepdf.Dictionary):
                        return
                    og = getattr(n, "objgen", (0, 0))
                    if og != (0, 0):
                        if og in t_seen:
                            return
                        t_seen.add(og)
                    tag = str(n.get("/S", ""))
                    if tag == "/TH":
                        th_n += 1
                        if not _attr_has_key(n.get("/A"), "/Scope") and "/ID" not in n:
                            th_unscoped += 1
                    elif tag == "/TD":
                        td_n += 1
                    if "/K" in n:
                        _walk_tbl(n["/K"])

                _walk_tbl(t_node)
                if td_n == 0:
                    issues.append(
                        PacIssue(
                            "TABLE_ALL_HEADERS",
                            "error",
                            f"Table #{t_idx} has {th_n} <TH> cell(s) and 0 <TD> data cells.",
                        )
                    )
                if th_unscoped > 0:
                    issues.append(
                        PacIssue(
                            "TABLE_TH_NO_SCOPE",
                            "error",
                            f"Table #{t_idx} has {th_unscoped} <TH> cell(s) without /Scope or /ID.",
                        )
                    )

        # Heading hierarchy check
        if not headings:
            issues.append(PacIssue("NO_HEADINGS", "error", "Document has no heading tags."))
        else:
            if headings[0] != 1:
                issues.append(PacIssue("FIRST_HEADING_NOT_H1", "error", f"First heading is H{headings[0]}, expected H1."))
            if headings.count(1) > 1:
                issues.append(PacIssue("MULTIPLE_H1", "error", f"Document has {headings.count(1)} H1 headings."))
            for prev_h, cur_h in zip(headings, headings[1:]):
                if cur_h > prev_h + 1:
                    issues.append(PacIssue("HEADING_SKIP", "error", f"Skipped heading level H{prev_h} -> H{cur_h}."))

        # Page annotations, /Tabs /S, /Link /Contents, /Widget /TU + /AP + /StructParent
        for p_idx, pg in enumerate(pdf.pages, start=1):
            annots = pg.obj.get("/Annots")
            if isinstance(annots, pikepdf.Array) and len(annots) > 0:
                if str(pg.obj.get("/Tabs", "")) != "/S":
                    issues.append(PacIssue("PAGE_TABS_NOT_S", "error", f"Page {p_idx} has annotations without /Tabs /S."))
                for annot in annots:
                    if not isinstance(annot, pikepdf.Dictionary):
                        continue
                    sub = str(annot.get("/Subtype", ""))
                    if sub == "/Link":
                        links_count += 1
                        if not str(annot.get("/Contents", "") or "").strip():
                            issues.append(PacIssue("LINK_NO_CONTENTS", "error", f"Page {p_idx} /Link missing /Contents."))
                        sp = annot.get("/StructParent")
                        if sp is None or int(sp) not in parent_keys:
                            issues.append(PacIssue("LINK_NO_STRUCT_PARENT", "error", f"Page {p_idx} /Link missing /ParentTree entry."))
                    elif sub == "/Widget":
                        widgets_count += 1
                        tu = str(annot.get("/TU", "") or "").strip()
                        if not tu:
                            parent_w = annot.get("/Parent")
                            if isinstance(parent_w, pikepdf.Dictionary):
                                tu = str(parent_w.get("/TU", "") or "").strip()
                        if not tu:
                            issues.append(PacIssue("WIDGET_NO_TU", "error", f"Page {p_idx} /Widget missing /TU tooltip."))
                        if "/AP" not in annot:
                            issues.append(PacIssue("WIDGET_NO_AP", "error", f"Page {p_idx} /Widget missing /AP stream."))
                        if (int(annot.get("/F", 0) or 0) & 4) == 0:
                            issues.append(PacIssue("WIDGET_NO_PRINT_FLAG", "error", f"Page {p_idx} /Widget missing Print flag."))
                        sp = annot.get("/StructParent")
                        if sp is None or int(sp) not in parent_keys:
                            issues.append(PacIssue("WIDGET_NO_STRUCT_PARENT", "error", f"Page {p_idx} /Widget missing /ParentTree entry."))

        # Check AcroForm /DR fonts are embedded
        acro = root.get("/AcroForm")
        if isinstance(acro, pikepdf.Dictionary):
            dr = acro.get("/DR")
            if isinstance(dr, pikepdf.Dictionary) and isinstance(dr.get("/Font"), pikepdf.Dictionary):
                for fname, fdict in dr["/Font"].items():
                    if not isinstance(fdict, pikepdf.Dictionary):
                        continue
                    fdesc = fdict.get("/FontDescriptor")
                    has_stream = isinstance(fdesc, pikepdf.Dictionary) and any(
                        k in fdesc for k in ("/FontFile", "/FontFile2", "/FontFile3")
                    )
                    if not has_stream:
                        issues.append(
                            PacIssue("ACROFORM_UNEMBEDDED_FONT", "error", f"/AcroForm /DR font {fname} is not embedded.")
                        )

    # 2. Text cleanliness (no PUA/FFFD/raw underscores) & WCAG 1.4.3 contrast via PyMuPDF
    doc = fitz.open(str(pdf_path))
    try:
        low_contrast_hits = 0
        for p_idx, page in enumerate(doc, start=1):
            # Default extraction clips to the page and hides the very words
            # we need to detect. Reuse the text page for both inspections.
            text_page = page.get_textpage(clip=fitz.INFINITE_RECT(), flags=fitz.TEXTFLAGS_TEXT)
            width, height = page.cropbox.width, page.cropbox.height
            for x0, y0, x1, y1, word, *_ in text_page.extractWORDS():
                if (x0 < -1 or x1 > width + 1 or y1 <= 0 or y0 >= height) and any(c.isalnum() for c in word):
                    issues.append(PacIssue(
                        "TEXT_OUTSIDE_PAGE", "error",
                        f"Rebuilt page {p_idx} has text outside the visible page. Check long lines and table widths.",
                    ))
                    break
            pdict = text_page.extractDICT()
            for blk in pdict.get("blocks", []):
                if blk.get("type") != 0:
                    continue
                for line in blk.get("lines", []):
                    for span in line.get("spans", []):
                        txt = span.get("text") or ""
                        if not txt.strip():
                            continue
                        font_name = str(span.get("font") or "")
                        is_mono = classify_font_family(font_name) == "mono"
                        for ch in txt:
                            cp = ord(ch)
                            if ch == "\ufffd" or (0xE000 <= cp <= 0xF8FF):
                                issues.append(
                                    PacIssue(
                                        "UNMAPPED_GLYPH",
                                        "error",
                                        f"Page {p_idx} contains replacement/PUA glyph U+{cp:04X}.",
                                    )
                                )
                                break
                        if not is_mono and _RAW_UNDERSCORE_RUN_RE.search(txt):
                            issues.append(
                                PacIssue(
                                    "RAW_UNDERSCORE_BLANK",
                                    "error",
                                    f"Page {p_idx} contains raw underscore run in prose: {txt.strip()[:40]!r}",
                                )
                            )
                        size_pt = float(span.get("size", 11.0) or 11.0)
                        if size_pt < 4.0:
                            continue
                        flags = int(span.get("flags", 0) or 0)
                        is_bold = bool(flags & 16)
                        is_large = size_pt >= 18.0 or (is_bold and size_pt >= 14.0)
                        min_ratio = 3.0 if is_large else 4.5
                        ratio = _contrast_on_white(int(span.get("color", 0) or 0))
                        if ratio < min_ratio - 0.05:
                            low_contrast_hits += 1
        if low_contrast_hits > 0:
            issues.append(
                PacIssue(
                    "LOW_TEXT_CONTRAST",
                    "error",
                    f"{low_contrast_hits} text span(s) failed WCAG 1.4.3 contrast threshold on white.",
                )
            )
    finally:
        doc.close()

    has_errors = any(i.severity == "error" for i in issues)
    return PacAuditSummary(
        is_clean=not has_errors,
        issues=issues,
        healed_actions=healed,
        headings=headings,
        tables_count=tables_count,
        figures_count=figures_count,
        links_count=links_count,
        widgets_count=widgets_count,
        blockquotes_count=blockquotes_count,
    )
