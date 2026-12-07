"""
PDF/UA-1 (ISO 14289-1) Interactive AcroForm Widget Post-Processor.

Typst 0.15.1 does not emit PDF `/AcroForm` widgets natively. `compiler_typst.py` draws each
`FormFieldBlock` visually with an invisible `#pdf.artifact` coordinate token (`A11YFLD<idx>`).
After Typst compiles `accessible.pdf`, this module:
  1. Locates each coordinate token via PyMuPDF and cleanly redacts the invisible token text
     so zero synthetic tokens appear in copy-paste text or screen-reader narration.
  2. Embeds a full WinAnsi TrueType font (`LiberationSans-Regular.ttf` / system sans TTF)
     in `/AcroForm /DR /Font << /F_Form ... >>` + `/DA` so any PDF viewer renders typed text
     with embedded glyphs (zero veraPDF Clause 7.21.4.1 unembedded Base-14 `Helv`/`ZaDb` errors).
  3. Injects interactive `/Widget` annotations (`/Tx` single-line & multiline, `/Btn` checkbox
     and radio groups, `/Ch` select combobox) with `/TU` accessible tooltips, `/F 4` (Print),
     pure-vector `/AP` appearance streams, and `/StructParent`.
  4. Splices `<Form> -> /OBJR` structure elements directly into each field's owning block inside
     `/StructTreeRoot` (in exact inline reading order), updates `/ParentTree`, and sets `/Tabs /S`.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from pathlib import Path

import pikepdf
import pymupdf as fitz

_FONT_CANDIDATES: tuple[str, ...] = (
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\calibri.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
)

_FF_REQUIRED = 1 << 1
_FF_MULTILINE = 1 << 12
_FF_NO_TOGGLE_TO_OFF = 1 << 14
_FF_RADIO = 1 << 15
_FF_COMBO = 1 << 17
_FF_EDIT = 1 << 18


@dataclass(frozen=True)
class FormWidgetSpec:
    marker_id: str  # e.g. "A11YFLD0"
    field_name: str
    tooltip: str
    field_type: str  # text | textarea | checkbox | radio | select | date | signature | email | tel | number
    required: bool = False
    options: tuple[str, ...] = ()
    value: str = ""
    group_name: str | None = None  # shared field name for radio option groups
    option_value: str | None = None  # export value for radio/checkbox option
    checked: bool = False
    body_pt: float = 11.0
    label_hint: str = ""
    inline_width_pt: float | None = None
    extra_markers: tuple[str, ...] = field(default_factory=tuple)


def _find_sans_ttf() -> Path | None:
    for cand in _FONT_CANDIDATES:
        if os.path.exists(cand):
            return Path(cand)
    return None


def _pdf_escape_text(val: str) -> str:
    return val.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _make_winansi_form_font(pdf: pikepdf.Pdf) -> pikepdf.Object | None:
    ttf_path = _find_sans_ttf()
    if ttf_path is None:
        return None
    ttf_bytes = ttf_path.read_bytes()
    fobj = fitz.Font(fontfile=str(ttf_path))
    widths = [
        round(fobj.glyph_advance(cp) * 1000) if fobj.has_glyph(cp) else 500
        for cp in range(32, 256)
    ]
    ff2 = pdf.make_stream(ttf_bytes)
    ff2[pikepdf.Name("/Length1")] = len(ttf_bytes)
    fdesc = pdf.make_indirect(
        pikepdf.Dictionary(
            {
                "/Type": pikepdf.Name("/FontDescriptor"),
                "/FontName": pikepdf.Name("/A11yPDFFormSans"),
                "/Flags": 32,  # Nonsymbolic
                "/FontBBox": pikepdf.Array([-200, -300, 1200, 1000]),
                "/ItalicAngle": 0,
                "/Ascent": max(500, round(fobj.ascender * 1000)),
                "/Descent": min(-150, round(fobj.descender * 1000)),
                "/CapHeight": 700,
                "/StemV": 80,
                "/FontFile2": ff2,
            }
        )
    )
    return pdf.make_indirect(
        pikepdf.Dictionary(
            {
                "/Type": pikepdf.Name("/Font"),
                "/Subtype": pikepdf.Name("/TrueType"),
                "/BaseFont": pikepdf.Name("/A11yPDFFormSans"),
                "/FirstChar": 32,
                "/LastChar": 255,
                "/Widths": pikepdf.Array(widths),
                "/Encoding": pikepdf.Name("/WinAnsiEncoding"),
                "/FontDescriptor": fdesc,
            }
        )
    )


def _sanitize_pdf_name(val: str, fallback: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_]+", "_", (val or "").strip()).strip("_")
    return cleaned[:48] if cleaned else fallback


def _make_checkbox_ap(
    pdf: pikepdf.Pdf,
    w_pt: float,
    h_pt: float,
    *,
    is_radio: bool,
    on_name: str,
) -> pikepdf.Dictionary:
    """Pure-vector Off/On appearance streams (zero unembedded ZaDb font)."""
    if is_radio:
        cx, cy = w_pt * 0.5, h_pt * 0.5
        r = max(2.5, min(w_pt, h_pt) * 0.44)
        k = r * 0.55228475
        circle_path = (
            f"{cx + r:.2f} {cy:.2f} m "
            f"{cx + r:.2f} {cy + k:.2f} {cx + k:.2f} {cy + r:.2f} {cx:.2f} {cy + r:.2f} c "
            f"{cx - k:.2f} {cy + r:.2f} {cx - r:.2f} {cy + k:.2f} {cx - r:.2f} {cy:.2f} c "
            f"{cx - r:.2f} {cy - k:.2f} {cx - k:.2f} {cy - r:.2f} {cx:.2f} {cy - r:.2f} c "
            f"{cx + k:.2f} {cy - r:.2f} {cx + r:.2f} {cy - k:.2f} {cx + r:.2f} {cy:.2f} c"
        )
        off_cmd = (
            f"q 0.973 0.980 0.988 rg 0.65 w 0.278 0.333 0.412 RG {circle_path} B Q"
        ).encode("ascii")
        ir = r * 0.52
        ik = ir * 0.55228475
        dot_path = (
            f"{cx + ir:.2f} {cy:.2f} m "
            f"{cx + ir:.2f} {cy + ik:.2f} {cx + ik:.2f} {cy + ir:.2f} {cx:.2f} {cy + ir:.2f} c "
            f"{cx - ik:.2f} {cy + ir:.2f} {cx - ir:.2f} {cy + ik:.2f} {cx - ir:.2f} {cy:.2f} c "
            f"{cx - ir:.2f} {cy - ik:.2f} {cx - ik:.2f} {cy - ir:.2f} {cx:.2f} {cy - ir:.2f} c "
            f"{cx + ik:.2f} {cy - ir:.2f} {cx + ir:.2f} {cy - ik:.2f} {cx + ir:.2f} {cy:.2f} c"
        )
        on_cmd = (
            f"q 0.973 0.980 0.988 rg 0.65 w 0.278 0.333 0.412 RG {circle_path} B "
            f"0.067 0.094 0.153 rg {dot_path} f Q"
        ).encode("ascii")
    else:
        rw = max(1.0, w_pt - 1.0)
        rh = max(1.0, h_pt - 1.0)
        off_cmd = (
            f"q 0.973 0.980 0.988 rg 0.65 w 0.278 0.333 0.412 RG 0.5 0.5 {rw:.2f} {rh:.2f} re B Q"
        ).encode("ascii")
        on_cmd = (
            f"q 0.973 0.980 0.988 rg 0.65 w 0.278 0.333 0.412 RG 0.5 0.5 {rw:.2f} {rh:.2f} re B "
            f"1.35 w 1 J 1 j 0.067 0.094 0.153 RG "
            f"{w_pt * 0.20:.2f} {h_pt * 0.50:.2f} m "
            f"{w_pt * 0.42:.2f} {h_pt * 0.24:.2f} l "
            f"{w_pt * 0.82:.2f} {h_pt * 0.78:.2f} l S Q"
        ).encode("ascii")

    off_stream = pdf.make_stream(off_cmd)
    off_stream[pikepdf.Name("/Type")] = pikepdf.Name("/XObject")
    off_stream[pikepdf.Name("/Subtype")] = pikepdf.Name("/Form")
    off_stream[pikepdf.Name("/BBox")] = pikepdf.Array([0, 0, w_pt, h_pt])

    on_stream = pdf.make_stream(on_cmd)
    on_stream[pikepdf.Name("/Type")] = pikepdf.Name("/XObject")
    on_stream[pikepdf.Name("/Subtype")] = pikepdf.Name("/Form")
    on_stream[pikepdf.Name("/BBox")] = pikepdf.Array([0, 0, w_pt, h_pt])

    return pikepdf.Dictionary({"/N": pikepdf.Dictionary({"/Off": off_stream, f"/{on_name}": on_stream})})


def _make_text_ap(pdf: pikepdf.Pdf, w_pt: float, h_pt: float) -> pikepdf.Dictionary:
    """Clean transparent normal appearance stream (Typst already draws the crisp field border/underline)."""
    ap_stream = pdf.make_stream(b"q Q")
    ap_stream[pikepdf.Name("/Type")] = pikepdf.Name("/XObject")
    ap_stream[pikepdf.Name("/Subtype")] = pikepdf.Name("/Form")
    ap_stream[pikepdf.Name("/BBox")] = pikepdf.Array([0, 0, w_pt, h_pt])
    return pikepdf.Dictionary({"/N": ap_stream})


def _compute_widget_rect(
    spec: FormWidgetSpec,
    marker_rect: fitz.Rect,
    page_w: float,
    page_h: float,
) -> fitz.Rect:
    """
    Computes PDF-viewer-friendly widget bounds anchored at `marker_rect` (top-down fitz coords).
    `compiler_typst.py` places every marker via `#place(top + left, dx: -inset_x, dy: -inset_y)`,
    so `(marker_rect.x0, marker_rect.y0)` is the exact outer top-left corner of the Typst box.
    """
    margin_r = 46.8 if page_w > 650.0 else 61.2
    body = max(9.0, min(14.0, spec.body_pt))

    if spec.inline_width_pt is not None:
        h = max(14.0, body * 1.38)
        x0 = max(36.0, marker_rect.x0)
        y0 = max(36.0, marker_rect.y0)
        x1 = min(page_w - 36.0, x0 + spec.inline_width_pt)
        y1 = min(page_h - 36.0, y0 + h)
        return fitz.Rect(x0, y0, max(x0 + 24.0, x1), max(y0 + 12.0, y1))

    if spec.field_type in ("checkbox", "radio"):
        side = max(9.5, min(13.5, body * 0.92))
        x0 = max(36.0, marker_rect.x0)
        y0 = max(36.0, marker_rect.y0)
        x1 = min(page_w - 36.0, x0 + side)
        y1 = min(page_h - 36.0, y0 + side)
        return fitz.Rect(x0, y0, max(x0 + 9.0, x1), max(y0 + 9.0, y1))

    if spec.field_type == "textarea":
        h = max(26.0, body * 2.85)
        x0 = max(36.0, marker_rect.x0)
        x1 = max(x0 + 120.0, page_w - margin_r)
        y0 = max(36.0, marker_rect.y0)
        y1 = min(page_h - 36.0, y0 + h)
        return fitz.Rect(x0, y0, min(page_w - 36.0, x1), max(y0 + 22.0, y1))

    # Single-line text / date / email / tel / number / select / signature
    em_mult = 1.65 if len(spec.label_hint) > 36 else 1.55
    h = max(15.5, body * em_mult)
    x0 = max(36.0, marker_rect.x0)
    x1 = max(x0 + 90.0, page_w - margin_r)
    y0 = max(36.0, marker_rect.y0)
    y1 = min(page_h - 36.0, y0 + h)
    return fitz.Rect(x0, y0, min(page_w - 36.0, x1), max(y0 + 14.0, y1))


def _node_page_objgen(node: pikepdf.Object) -> tuple[int, int] | None:
    if not isinstance(node, pikepdf.Dictionary):
        return None
    pg = node.get("/Pg")
    if isinstance(pg, pikepdf.Dictionary):
        return getattr(pg, "objgen", None)
    k = node.get("/K")
    if isinstance(k, pikepdf.Dictionary):
        return _node_page_objgen(k)
    if isinstance(k, pikepdf.Array):
        for item in k:
            res = _node_page_objgen(item)
            if res is not None:
                return res
    return None


def _find_parent_block_for_page(
    doc_elem: pikepdf.Dictionary,
    page_objgen: tuple[int, int],
    used_indices: set[int],
) -> tuple[pikepdf.Dictionary, int | None]:
    """
    Finds the next `/P` structure element on `page_objgen` to hold an inline `<Form>` child,
    keeping screen-reader Tab/reading order strictly aligned with each page.
    """
    kids = doc_elem.get("/K")
    if not isinstance(kids, pikepdf.Array):
        return doc_elem, None

    page_p_indices: list[int] = []
    last_page_idx: int | None = None
    for idx, child in enumerate(kids):
        if not isinstance(child, pikepdf.Dictionary):
            continue
        cpg = _node_page_objgen(child)
        if cpg == page_objgen:
            last_page_idx = idx
            if str(child.get("/S", "")) == "/P":
                page_p_indices.append(idx)

    for idx in page_p_indices:
        if idx not in used_indices:
            return kids[idx], idx

    if last_page_idx is not None:
        return doc_elem, last_page_idx
    return doc_elem, None


def inject_pdf_ua1_acroform_widgets(
    pdf_path: Path,
    specs: list[FormWidgetSpec],
) -> int:
    """
    Replaces `A11YFLD*` artifact coordinate anchors inside `pdf_path` with genuine,
    keyboard-tabbable, screen-reader-labelled PDF/UA-1 `/AcroForm` widgets.
    Returns the number of interactive widgets injected.
    """
    if not specs or not pdf_path.exists():
        return 0

    # 1. Locate all marker rectangles on pages & redact invisible marker text via PyMuPDF
    located: list[tuple[int, FormWidgetSpec, fitz.Rect]] = []
    tmp_redacted = pdf_path.with_suffix(".formtmp.pdf")

    doc = fitz.open(str(pdf_path))
    try:
        any_redaction = False
        spec_by_marker = {sp.marker_id: sp for sp in specs}
        found_markers: set[str] = set()

        for pg_idx in range(len(doc)):
            page = doc[pg_idx]
            pw, ph = float(page.rect.width), float(page.rect.height)
            pg_redactions: list[fitz.Rect] = []
            for sp in specs:
                if sp.marker_id in found_markers:
                    continue
                hits = page.search_for(sp.marker_id)
                if not hits:
                    continue
                found_markers.add(sp.marker_id)
                mrect = hits[0]
                wrect = _compute_widget_rect(sp, mrect, pw, ph)
                located.append((pg_idx, sp, wrect))
                pg_redactions.append(mrect)
            if pg_redactions:
                for rr in pg_redactions:
                    page.add_redact_annot(rr)
                page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE)
                any_redaction = True

        if not located:
            return 0
        if any_redaction:
            doc.save(str(tmp_redacted), garbage=1, deflate=True)
        else:
            tmp_redacted.write_bytes(pdf_path.read_bytes())
    finally:
        doc.close()

    # 2. Inject PDF/UA-1 compliant widgets, embedded /DR font, <Form> -> /OBJR, /ParentTree
    tmp_out = pdf_path.with_suffix(".acro.pdf")
    injected = 0

    with pikepdf.open(tmp_redacted) as pdf:
        root = pdf.Root
        struct_root = root.get("/StructTreeRoot")
        if not isinstance(struct_root, pikepdf.Dictionary):
            tmp_redacted.unlink(missing_ok=True)
            return 0

        doc_elem = struct_root.get("/K")
        if isinstance(doc_elem, pikepdf.Array) and len(doc_elem) > 0:
            doc_elem = doc_elem[0]
        if not isinstance(doc_elem, pikepdf.Dictionary):
            tmp_redacted.unlink(missing_ok=True)
            return 0

        pt = struct_root.get("/ParentTree")
        if not isinstance(pt, pikepdf.Dictionary) or "/Nums" not in pt:
            tmp_redacted.unlink(missing_ok=True)
            return 0
        nums = pt["/Nums"]
        max_k = -1
        for i in range(0, len(nums), 2):
            try:
                val = int(nums[i])
                if val > max_k:
                    max_k = val
            except Exception:
                continue
        next_k = max(max_k + 1, int(struct_root.get("/ParentTreeNextKey", 0) or 0))

        form_font = _make_winansi_form_font(pdf)
        da_str = "/F_Form 10 Tf 0.067 0.094 0.153 rg"

        acro_fields = pikepdf.Array()
        used_names: dict[str, int] = {}
        radio_parents: dict[str, pikepdf.Dictionary] = {}
        used_block_indices: set[int] = set()

        def _unique_name(raw_name: str) -> str:
            base = _sanitize_pdf_name(raw_name, "field")
            n = used_names.get(base, 0) + 1
            used_names[base] = n
            return base if n == 1 else f"{base}_{n}"

        for pg_idx, sp, wrect in located:
            pg_obj = pdf.pages[pg_idx].obj
            pg_obj[pikepdf.Name("/Tabs")] = pikepdf.Name("/S")
            mbox = [float(v) for v in pg_obj["/MediaBox"]]
            page_h = mbox[3] - mbox[1]
            x0 = round(float(wrect.x0), 2)
            y0 = round(page_h - float(wrect.y1), 2)
            x1 = round(float(wrect.x1), 2)
            y1 = round(page_h - float(wrect.y0), 2)
            w_pt = max(6.0, x1 - x0)
            h_pt = max(6.0, y1 - y0)

            annots = pg_obj.get("/Annots")
            if annots is None:
                annots = pikepdf.Array()
                pg_obj[pikepdf.Name("/Annots")] = annots

            req_flag = _FF_REQUIRED if sp.required else 0

            if sp.field_type == "radio" and sp.group_name:
                grp_key = _sanitize_pdf_name(sp.group_name, "radio_group")
                parent = radio_parents.get(grp_key)
                if parent is None:
                    parent = pdf.make_indirect(
                        pikepdf.Dictionary(
                            {
                                "/FT": pikepdf.Name("/Btn"),
                                "/Ff": _FF_RADIO | _FF_NO_TOGGLE_TO_OFF | req_flag,
                                "/T": pikepdf.String(_unique_name(grp_key)),
                                "/TU": pikepdf.String(sp.label_hint or sp.tooltip),
                                "/V": pikepdf.Name("/Off"),
                                "/Kids": pikepdf.Array(),
                            }
                        )
                    )
                    radio_parents[grp_key] = parent
                    acro_fields.append(parent)
                on_name = _sanitize_pdf_name(sp.option_value or sp.field_name, f"Opt{injected + 1}")
                ap = _make_checkbox_ap(pdf, w_pt, h_pt, is_radio=True, on_name=on_name)
                as_name = pikepdf.Name(f"/{on_name}") if sp.checked else pikepdf.Name("/Off")
                if sp.checked:
                    parent[pikepdf.Name("/V")] = as_name
                widget = pdf.make_indirect(
                    pikepdf.Dictionary(
                        {
                            "/Type": pikepdf.Name("/Annot"),
                            "/Subtype": pikepdf.Name("/Widget"),
                            "/Parent": parent,
                            "/TU": pikepdf.String(sp.tooltip),
                            "/Rect": pikepdf.Array([x0, y0, x1, y1]),
                            "/P": pg_obj,
                            "/F": 4,
                            "/AS": as_name,
                            "/AP": ap,
                            "/StructParent": next_k,
                        }
                    )
                )
                parent["/Kids"].append(widget)

            elif sp.field_type in ("checkbox", "radio"):
                on_name = "Yes"
                ap = _make_checkbox_ap(pdf, w_pt, h_pt, is_radio=(sp.field_type == "radio"), on_name=on_name)
                state = pikepdf.Name("/Yes") if sp.checked else pikepdf.Name("/Off")
                widget = pdf.make_indirect(
                    pikepdf.Dictionary(
                        {
                            "/Type": pikepdf.Name("/Annot"),
                            "/Subtype": pikepdf.Name("/Widget"),
                            "/FT": pikepdf.Name("/Btn"),
                            "/Ff": req_flag,
                            "/T": pikepdf.String(_unique_name(sp.field_name)),
                            "/TU": pikepdf.String(sp.tooltip),
                            "/Rect": pikepdf.Array([x0, y0, x1, y1]),
                            "/P": pg_obj,
                            "/F": 4,
                            "/V": state,
                            "/AS": state,
                            "/AP": ap,
                            "/StructParent": next_k,
                        }
                    )
                )
                acro_fields.append(widget)

            elif sp.field_type == "select":
                ap = _make_text_ap(pdf, w_pt, h_pt)
                wdict: dict[str, object] = {
                    "/Type": pikepdf.Name("/Annot"),
                    "/Subtype": pikepdf.Name("/Widget"),
                    "/FT": pikepdf.Name("/Ch"),
                    "/Ff": _FF_COMBO | _FF_EDIT | req_flag,
                    "/T": pikepdf.String(_unique_name(sp.field_name)),
                    "/TU": pikepdf.String(sp.tooltip),
                    "/Rect": pikepdf.Array([x0, y0, x1, y1]),
                    "/P": pg_obj,
                    "/F": 4,
                    "/V": pikepdf.String(sp.value or ""),
                    "/AP": ap,
                    "/StructParent": next_k,
                }
                if sp.options:
                    wdict["/Opt"] = pikepdf.Array([pikepdf.String(o) for o in sp.options])
                if form_font is not None:
                    wdict["/DA"] = pikepdf.String(da_str)
                widget = pdf.make_indirect(pikepdf.Dictionary(wdict))
                acro_fields.append(widget)

            else:
                ap = _make_text_ap(pdf, w_pt, h_pt)
                ff = req_flag | (_FF_MULTILINE if sp.field_type == "textarea" else 0)
                wdict = {
                    "/Type": pikepdf.Name("/Annot"),
                    "/Subtype": pikepdf.Name("/Widget"),
                    "/FT": pikepdf.Name("/Tx"),
                    "/Ff": ff,
                    "/T": pikepdf.String(_unique_name(sp.field_name)),
                    "/TU": pikepdf.String(sp.tooltip),
                    "/Rect": pikepdf.Array([x0, y0, x1, y1]),
                    "/P": pg_obj,
                    "/F": 4,
                    "/V": pikepdf.String(sp.value or ""),
                    "/AP": ap,
                    "/StructParent": next_k,
                }
                if form_font is not None:
                    wdict["/DA"] = pikepdf.String(da_str)
                widget = pdf.make_indirect(pikepdf.Dictionary(wdict))
                acro_fields.append(widget)

            annots.append(widget)

            # Splice <Form> -> /OBJR inline into the matching structure element on this page
            pg_og = getattr(pg_obj, "objgen", (0, 0))
            parent_elem, matched_idx = _find_parent_block_for_page(doc_elem, pg_og, used_block_indices)
            if matched_idx is not None and parent_elem is not doc_elem:
                used_block_indices.add(matched_idx)

            objr = pdf.make_indirect(
                pikepdf.Dictionary(
                    {
                        "/Type": pikepdf.Name("/OBJR"),
                        "/Obj": widget,
                        "/Pg": pg_obj,
                    }
                )
            )
            form_elem = pdf.make_indirect(
                pikepdf.Dictionary(
                    {
                        "/Type": pikepdf.Name("/StructElem"),
                        "/S": pikepdf.Name("/Form"),
                        "/P": parent_elem,
                        "/Pg": pg_obj,
                        "/K": objr,
                    }
                )
            )
            if "/K" not in parent_elem:
                parent_elem[pikepdf.Name("/K")] = pikepdf.Array([form_elem])
            elif isinstance(parent_elem["/K"], pikepdf.Array):
                if parent_elem is doc_elem and matched_idx is not None:
                    parent_elem["/K"].insert(matched_idx + 1, form_elem)
                else:
                    parent_elem["/K"].append(form_elem)
            else:
                parent_elem[pikepdf.Name("/K")] = pikepdf.Array([parent_elem["/K"], form_elem])

            nums.append(next_k)
            nums.append(form_elem)
            next_k += 1
            injected += 1

        struct_root[pikepdf.Name("/ParentTreeNextKey")] = next_k
        acro_dict = pikepdf.Dictionary({"/Fields": acro_fields})
        if form_font is not None:
            acro_dict[pikepdf.Name("/DR")] = pikepdf.Dictionary(
                {"/Font": pikepdf.Dictionary({"/F_Form": form_font})}
            )
            acro_dict[pikepdf.Name("/DA")] = pikepdf.String(da_str)
        root[pikepdf.Name("/AcroForm")] = acro_dict

        pdf.save(tmp_out, linearize=False)

    tmp_redacted.unlink(missing_ok=True)
    tmp_out.replace(pdf_path)
    return injected
