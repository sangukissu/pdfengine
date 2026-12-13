from __future__ import annotations

import io
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pikepdf
import pymupdf as fitz
from PIL import Image

from app.schemas import TriageResult
from app.text_quality import PageTextQuality, SUPPORTED_SCRIPTS, analyze_page_text_quality

MAX_TOTAL_PAGES = 150
MAX_PAGES_PER_JOB = 50
MAP_DIM_THRESHOLD_PT = 1440.0  # 20 inches
MAP_HUGE_MINOR_DIM_PT = 1100.0  # e.g., ANSI C/D/E (18x24, 24x36, 36x48)
MAP_STREAM_BYTES_THRESHOLD = 1_500_000  # 1.5 MB compressed stream
MAP_MAX_TEXT_CHARS = 500

_FLAT_UNDERSCORE_RE = re.compile(r"_{4,}")
_FLAT_CHECKBOX_RE = re.compile(r"[☐☑☒❏❐❑❒□]|(?:\[\s{0,2}\])")
_FLAT_SIGNATURE_RE = re.compile(
    r"(?i)\b(?:signature|applicant\s+signature|authorized\s+signature|signed\s+by|date\s+signed)\s*:"
)


@dataclass
class TriageContext:
    triage: TriageResult
    page_count: int = 0
    is_encrypted: bool = False
    is_owner_restricted: bool = False
    has_xfa: bool = False
    has_portfolio: bool = False
    has_signatures: bool = False
    is_form_pdf: bool = False
    is_scanned: bool = False
    scanned_pages: int = 0
    image_count: int = 0
    skip_verapdf_reason: str | None = None
    fitz_title: str | None = None
    page_qualities: list[PageTextQuality] = field(default_factory=list)


def _read_xref_int_length(doc: fitz.Document, xref: int) -> int:
    """O(1) compressed stream /Length lookup without decompressing stream data."""
    try:
        ktype, kval = doc.xref_get_key(xref, "Length")
    except Exception:
        return 0
    if ktype == "int":
        try:
            return max(0, int(kval))
        except ValueError:
            return 0
    if ktype == "xref":
        try:
            ref_xref = int(kval.split()[0])
            raw = doc.xref_object(ref_xref).strip()
            return max(0, int(raw))
        except Exception:
            return 0
    return 0


def _get_page_compressed_stream_bytes(doc: fitz.Document, page: fitz.Page) -> int:
    """
    O(1) sum of compressed `/Length` across `page.get_contents()` AND all `/Form` XObjects
    referenced via `page.get_xobjects()`. Never decompresses streams or calls `get_drawings()`.
    """
    total = 0
    seen: set[int] = set()

    try:
        for cxref in page.get_contents() or []:
            xi = int(cxref)
            if xi > 0 and xi not in seen:
                seen.add(xi)
                total += _read_xref_int_length(doc, xi)
    except Exception:
        pass

    try:
        for xobj in page.get_xobjects() or []:
            if not xobj:
                continue
            xi = int(xobj[0])
            if xi <= 0 or xi in seen:
                continue
            seen.add(xi)
            try:
                st_type, st_val = doc.xref_get_key(xi, "Subtype")
                if st_type == "name" and st_val == "/Form":
                    total += _read_xref_int_length(doc, xi)
            except Exception:
                continue
    except Exception:
        pass

    return total


def _estimate_page_table_columns(page: fitz.Page) -> int:
    """
    Lightweight pure-PyMuPDF text-span column clustering to estimate maximum table width (in columns)
    WITHOUT calling `page.find_tables()` (which triggers pymupdf.layout/onnxruntime).
    """
    try:
        pdict = page.get_text("dict") or {}
    except Exception:
        return 0

    # Collect visible non-empty spans with coordinates
    spans: list[tuple[float, float, float, float, float]] = []  # (y_mid, x0, x1, size, height)
    for blk in pdict.get("blocks", []):
        if blk.get("type") != 0:
            continue
        for line in blk.get("lines", []):
            # Skip rotated diagonal text
            direction = line.get("dir")
            if direction and len(direction) == 2:
                if abs(float(direction[0])) > 0.18 and abs(float(direction[1])) > 0.18:
                    continue
            for span in line.get("spans", []):
                txt = (span.get("text") or "").strip()
                if not txt:
                    continue
                bbox = span.get("bbox")
                if not bbox or len(bbox) != 4:
                    continue
                x0, y0, x1, y1 = float(bbox[0]), float(bbox[1]), float(bbox[2]), float(bbox[3])
                if x1 <= x0 or y1 <= y0:
                    continue
                sz = max(4.0, float(span.get("size", 10.0)))
                spans.append((0.5 * (y0 + y1), x0, x1, sz, y1 - y0))

    if len(spans) < 8:
        return 0

    # Group spans into horizontal visual rows (y_mid within 4pt)
    spans.sort(key=lambda s: (s[0], s[1]))
    rows: list[list[tuple[float, float, float, float, float]]] = []
    current_row: list[tuple[float, float, float, float, float]] = [spans[0]]
    current_y = spans[0][0]

    for sp in spans[1:]:
        tol = max(3.5, min(6.0, 0.45 * sp[3]))
        if abs(sp[0] - current_y) <= tol:
            current_row.append(sp)
        else:
            rows.append(current_row)
            current_row = [sp]
            current_y = sp[0]
    rows.append(current_row)

    # Count discrete horizontally-separated cells per row & verify vertical column alignment
    # across rows so justified 2-column LaTeX prose / inline math is NEVER mistaken for a wide table.
    row_cells_list: list[list[tuple[float, float]]] = []
    for row in rows:
        row.sort(key=lambda s: s[1])
        cells: list[tuple[float, float]] = []
        cur_x0, cur_x1, cur_sz = row[0][1], row[0][2], row[0][3]
        for _, sx0, sx1, ssz, _ in row[1:]:
            gap = sx0 - cur_x1
            # Merge words separated by normal/justified prose space; keep distinct table gutters separate
            merge_thresh = max(7.5, 0.95 * min(cur_sz, ssz))
            if gap <= merge_thresh:
                cur_x1 = max(cur_x1, sx1)
                cur_sz = max(cur_sz, ssz)
            else:
                cells.append((cur_x0, cur_x1))
                cur_x0, cur_x1, cur_sz = sx0, sx1, ssz
        cells.append((cur_x0, cur_x1))
        if len(cells) >= 4:
            row_cells_list.append(cells)

    if len(row_cells_list) < 2:
        return 0

    # Quantize cell left (x0) and right (x1) edges into 8pt bins; a real table column aligns
    # vertically across >=2 rows (left-aligned labels OR right-aligned financial figures).
    x0_bins: Counter[int] = Counter()
    x1_bins: Counter[int] = Counter()
    for cells in row_cells_list:
        seen_x0: set[int] = set()
        seen_x1: set[int] = set()
        for cx0, cx1 in cells:
            b0 = int(round(cx0 / 8.0))
            b1 = int(round(cx1 / 8.0))
            seen_x0.add(b0)
            seen_x1.add(b1)
        for b0 in seen_x0:
            x0_bins[b0] += 1
        for b1 in seen_x1:
            x1_bins[b1] += 1

    aligned_row_counts: list[int] = []
    for cells in row_cells_list:
        aligned_in_row = 0
        for cx0, cx1 in cells:
            b0 = int(round(cx0 / 8.0))
            b1 = int(round(cx1 / 8.0))
            if (
                max(x0_bins[b0 - 1], x0_bins[b0], x0_bins[b0 + 1]) >= 2
                or max(x1_bins[b1 - 1], x1_bins[b1], x1_bins[b1 + 1]) >= 2
            ):
                aligned_in_row += 1
        if aligned_in_row >= 4:
            aligned_row_counts.append(aligned_in_row)

    if len(aligned_row_counts) < 2:
        return 0

    aligned_row_counts.sort(reverse=True)
    supported_2 = aligned_row_counts[1]
    if supported_2 >= 6:
        return min(supported_2, 40)
    if len(aligned_row_counts) >= 3 and aligned_row_counts[2] >= 4:
        return aligned_row_counts[2]
    return 0


def _count_flat_form_fields(text: str) -> tuple[int, bool]:
    """
    Counts fill-in-the-blank underscores (`____`), checkboxes (`☐` / `[ ]`),
    and signature prompt lines in a page's text layer.
    Returns `(field_count, has_signature_prompt)`.
    """
    if not text:
        return 0, False
    underscores = len(_FLAT_UNDERSCORE_RE.findall(text))
    checkboxes = len(_FLAT_CHECKBOX_RE.findall(text))
    sig_matches = len(_FLAT_SIGNATURE_RE.findall(text))
    # Avoid double-counting a signature prompt line that also ends with underscores
    sig_extra = 0
    for line in text.splitlines():
        if _FLAT_SIGNATURE_RE.search(line) and not _FLAT_UNDERSCORE_RE.search(line):
            sig_extra += 1
    return underscores + checkboxes + sig_extra, sig_matches > 0


def _inspect_scanned_page_geometry(page: fitz.Page) -> tuple[bool, bool]:
    """
    Lightweight downsampled grayscale projection analysis for scanned pages.
    Returns `(is_two_up_spread, is_rotated_90_270)`.
    """
    rect = page.rect
    pw, ph = float(rect.width), float(rect.height)
    if pw <= 0 or ph <= 0:
        return False, False

    aspect = pw / ph
    # Render capped to ~360px on long edge (very fast, <0.2 MB RAM)
    scale = min(1.0, 360.0 / max(pw, ph))
    try:
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csGRAY, alpha=False)
        img = Image.frombytes("L", (pix.width, pix.height), pix.samples)
    except Exception:
        return False, False

    w, h = img.size
    if w < 40 or h < 40:
        return False, False

    px = img.tobytes()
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

    # 1. Check 90/270 degree sideways rotation FIRST via horizontal vs vertical projection variance.
    #    (A 90-deg rotated portrait scan placed on a landscape page has vertical inter-line white gaps
    #    that could otherwise mimic a 2-up center gutter; true 2-up spreads have horizontal text lines!)
    row_mean = sum(row_dark) / len(row_dark)
    col_mean = sum(col_dark) / len(col_dark)
    row_var = sum((v - row_mean) ** 2 for v in row_dark) / len(row_dark)
    col_var = sum((v - col_mean) ** 2 for v in col_dark) / len(col_dark)
    is_rotated_90_270 = col_var > 5e-4 and col_var > row_var * 1.65

    # 2. Check 2-up landscape spread: upright text + w/h > 1.22 + ink on both halves + center gutter valley (44%..56%)
    is_two_up = False
    if not is_rotated_90_270 and aspect > 1.22:
        left_slice = col_dark_full[int(w * 0.10) : int(w * 0.42)]
        center_slice = col_dark_full[int(w * 0.44) : int(w * 0.56)]
        right_slice = col_dark_full[int(w * 0.58) : int(w * 0.90)]
        if left_slice and center_slice and right_slice:
            left_mean = sum(left_slice) / len(left_slice)
            right_mean = sum(right_slice) / len(right_slice)
            min_side = min(left_mean, right_mean)
            max_side = max(left_mean, right_mean)
            if min_side >= 0.008 and max_side > 0 and (min_side / max_side) >= 0.18:
                win = max(3, int(w * 0.03))
                if len(center_slice) >= win:
                    gutter_min = min(
                        sum(center_slice[i : i + win]) / win
                        for i in range(len(center_slice) - win + 1)
                    )
                else:
                    gutter_min = min(center_slice)
                if gutter_min <= 0.25 * min_side or (gutter_min < 0.003 and min_side >= 0.015):
                    is_two_up = True

    return is_two_up, is_rotated_90_270


def _has_predominantly_vertical_text(page: fitz.Page) -> bool:
    """Detects digital pages where >=70% of text lines are rotated 90/270 degrees."""
    try:
        pdict = page.get_text("dict") or {}
    except Exception:
        return False
    total = 0
    vertical = 0
    for blk in pdict.get("blocks", []):
        if blk.get("type") != 0:
            continue
        for line in blk.get("lines", []):
            txt = "".join(s.get("text", "") for s in line.get("spans", [])).strip()
            if len(txt) < 3:
                continue
            direction = line.get("dir")
            if not direction or len(direction) != 2:
                continue
            total += 1
            if abs(float(direction[1])) > 0.85 and abs(float(direction[0])) < 0.25:
                vertical += 1
    return total >= 3 and (vertical / total) >= 0.70


def _inspect_catalog_fast(
    doc: fitz.Document,
    pdf_path: Path,
) -> tuple[bool, bool, bool, bool, int]:
    """
    Fast catalog check returning:
    `(has_portfolio, has_xfa, has_signatures, is_owner_restricted, catalog_acro_field_count)`.
    """
    has_portfolio = False
    has_xfa = False
    has_signatures = False
    catalog_acro_fields = 0

    # PyMuPDF O(1) catalog keys
    try:
        cat_xref = doc.pdf_catalog()
        if cat_xref > 0:
            col_type, _ = doc.xref_get_key(cat_xref, "Collection")
            if col_type != "null":
                has_portfolio = True

            acro_type, acro_val = doc.xref_get_key(cat_xref, "AcroForm")
            if acro_type == "xref":
                acro_xref = int(acro_val.split()[0])
                xfa_type, _ = doc.xref_get_key(acro_xref, "XFA")
                if xfa_type != "null":
                    has_xfa = True
                sig_type, sig_val = doc.xref_get_key(acro_xref, "SigFlags")
                if sig_type == "int":
                    try:
                        if int(sig_val) > 0:
                            has_signatures = True
                    except ValueError:
                        pass
            elif acro_type == "dict":
                if "/XFA" in acro_val:
                    has_xfa = True
                if "/SigFlags" in acro_val:
                    has_signatures = True
    except Exception:
        pass

    fitz_acc_blocked = (doc.permissions & fitz.PDF_PERM_ACCESSIBILITY) == 0
    fitz_copy_blocked = (doc.permissions & fitz.PDF_PERM_COPY) == 0
    is_owner_restricted = fitz_acc_blocked or fitz_copy_blocked

    # Cross-check with pikepdf (accurately reports R=4/R=6 owner encryption & AcroForm/XFA/Sig details)
    try:
        with pikepdf.open(pdf_path) as pdf:
            root = pdf.Root
            if "/Collection" in root:
                has_portfolio = True
            if "/AcroForm" in root:
                acro = root.get("/AcroForm")
                if acro is not None:
                    if "/XFA" in acro:
                        has_xfa = True
                    sig_flags = acro.get("/SigFlags")
                    if sig_flags is not None:
                        try:
                            if int(sig_flags) > 0:
                                has_signatures = True
                        except Exception:
                            pass
                    fields = acro.get("/Fields")
                    if fields is not None:
                        for fld in fields:
                            try:
                                ft = fld.get("/FT")
                                if ft == pikepdf.Name("/Sig"):
                                    has_signatures = True
                                else:
                                    catalog_acro_fields += 1
                            except Exception:
                                catalog_acro_fields += 1
            if pdf.is_encrypted and (not pdf.allow.accessibility or not pdf.allow.extract):
                is_owner_restricted = True
    except Exception:
        pass

    return has_portfolio, has_xfa, has_signatures, is_owner_restricted, catalog_acro_fields


def _choose_recommended_preview_page(
    page_count: int,
    page_qualities: list[PageTextQuality],
    map_page_set: set[int],
    blank_page_set: set[int],
) -> int:
    """
    Picks the best 1-based page for the free sample preview:
    first content-dense, non-cover, non-blank, non-map page.
    """
    if page_count <= 1:
        return 1

    candidates = [
        pq for pq in page_qualities[: min(page_count, 20)]
        if pq.page not in blank_page_set and pq.page not in map_page_set
    ]
    if not candidates:
        return 1

    # If page 1 is a sparse cover (<250 non-ws chars), prefer the first rich page >= 2
    p1 = candidates[0] if candidates[0].page == 1 else None
    if p1 is not None and p1.non_ws_char_count < 250:
        for pq in candidates:
            if pq.page >= 2 and pq.non_ws_char_count >= 250:
                return pq.page

    # Otherwise prefer first page with >=250 non-ws chars
    for pq in candidates:
        if pq.non_ws_char_count >= 250:
            return pq.page

    # For scanned/short docs, pick the page with highest content density (chars or raster coverage)
    best = max(
        candidates,
        key=lambda pq: (pq.non_ws_char_count, pq.raster_coverage, -pq.page),
    )
    return best.page


def triage_pdf_with_context(pdf_path: Path) -> TriageContext:
    """
    Zero-LLM Pre-Spend Triage Router.
    Runs O(1) safety guards BEFORE any heavy operations, `get_drawings()`, or veraPDF.
    Never raises an unhandled exception on corrupt/truncated/encrypted/oversized PDFs.
    """
    # 1. O(1) Corrupt PDF guard
    try:
        doc = fitz.open(str(pdf_path), filetype="pdf")
    except Exception:
        return TriageContext(
            triage=TriageResult(
                tier="red",
                mode="corrupt_pdf",
                can_remediate=False,
                recommended_preview_page=1,
                max_pages_per_job=MAX_PAGES_PER_JOB,
                headline="Corrupt or Unreadable PDF",
                explanation=(
                    "This file could not be opened as a valid PDF (it may be truncated, damaged, or not a PDF). "
                    "Re-export the file from its source application and upload again."
                ),
                warnings=["PDF structure is corrupt or unreadable."],
                detected_categories=["corrupt_pdf"],
            ),
            page_count=0,
            skip_verapdf_reason="corrupt_pdf",
        )

    try:
        if not getattr(doc, "is_pdf", True):
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="corrupt_pdf",
                    can_remediate=False,
                    headline="Invalid PDF File",
                    explanation="This file does not contain a valid PDF document structure.",
                    warnings=["File is not a valid PDF."],
                    detected_categories=["corrupt_pdf"],
                ),
                page_count=0,
                skip_verapdf_reason="corrupt_pdf",
            )

        # 2. O(1) User-encrypted guard (BEFORE len(doc) / page access)
        if bool(doc.is_encrypted and not doc.authenticate("")):
            try:
                pcount = len(doc)
            except Exception:
                pcount = 0
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="user_encrypted_unsupported",
                    can_remediate=False,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline="Password-Protected PDF",
                    explanation=(
                        "This PDF requires an open password to read. Remove the password protection "
                        "in Adobe Acrobat or your PDF viewer before uploading."
                    ),
                    warnings=["User open-password encryption blocks automated auditing and remediation."],
                    detected_categories=["user_encrypted"],
                ),
                page_count=pcount,
                is_encrypted=True,
                skip_verapdf_reason="user_encrypted",
            )

        # 3. O(1) Page count guard (0p and >150p)
        try:
            page_count = len(doc)
        except Exception:
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="corrupt_pdf",
                    can_remediate=False,
                    headline="Corrupt PDF Page Tree",
                    explanation="This PDF has a damaged page tree and cannot be processed.",
                    warnings=["Unable to read page count from PDF."],
                    detected_categories=["corrupt_pdf"],
                ),
                page_count=0,
                skip_verapdf_reason="corrupt_pdf",
            )

        fitz_title = (doc.metadata or {}).get("title") or None

        if page_count == 0:
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="empty_pdf",
                    can_remediate=False,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline="Empty PDF (0 Pages)",
                    explanation="This PDF contains zero pages and has no content to audit or remediate.",
                    warnings=["Document contains 0 pages."],
                    detected_categories=["empty_pdf"],
                ),
                page_count=0,
                skip_verapdf_reason="empty_pdf",
                fitz_title=fitz_title,
            )

        if page_count > MAX_TOTAL_PAGES:
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="page_limit_exceeded",
                    can_remediate=False,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline=f"PDF Exceeds {MAX_TOTAL_PAGES}-Page Upload Limit ({page_count} Pages)",
                    explanation=(
                        f"This PDF has {page_count} pages, which exceeds our {MAX_TOTAL_PAGES}-page maximum per upload. "
                        f"Split the PDF into smaller sections (up to {MAX_PAGES_PER_JOB} pages each) before uploading."
                    ),
                    warnings=[
                        f"Document has {page_count} pages (maximum supported upload is {MAX_TOTAL_PAGES} pages)."
                    ],
                    detected_categories=["oversized_packet"],
                ),
                page_count=page_count,
                skip_verapdf_reason="page_limit_exceeded",
                fitz_title=fitz_title,
            )

        # 4. O(1) Catalog guards: PDF Portfolio (/Collection), XFA (/AcroForm/XFA), Owner Lock, /Sig
        (
            has_portfolio,
            has_xfa,
            has_signatures,
            is_owner_restricted,
            catalog_acro_fields,
        ) = _inspect_catalog_fast(doc, pdf_path)

        if has_portfolio:
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="portfolio_unsupported",
                    can_remediate=False,
                    requires_owner_ack=is_owner_restricted,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline="PDF Portfolio Package Not Supported",
                    explanation=(
                        "This file is a PDF Portfolio (/Collection) containing embedded attachments rather than a standard "
                        "document. Extract the individual PDFs from the portfolio and upload each document separately."
                    ),
                    warnings=["PDF Portfolios (/Collection) cannot be remediated as a single PDF/UA-1 file."],
                    detected_categories=["portfolio"],
                ),
                page_count=page_count,
                has_portfolio=True,
                has_xfa=has_xfa,
                has_signatures=has_signatures,
                is_owner_restricted=is_owner_restricted,
                fitz_title=fitz_title,
            )

        if has_xfa:
            # Distinguish dynamic XFA-only traps (empty /Fields or "Please wait..." placeholder)
            # from static hybrid XFA+AcroForm PDFs (like IRS fw9.pdf) that render full content cleanly.
            p1_txt = ""
            try:
                p1_txt = (doc[0].get_text("text") or "").strip().lower()
            except Exception:
                pass
            is_dynamic_xfa_only = (
                catalog_acro_fields == 0
                or ("please wait" in p1_txt and len(p1_txt) < 1000)
                or len(p1_txt) < 200
            )
            if is_dynamic_xfa_only:
                return TriageContext(
                    triage=TriageResult(
                        tier="red",
                        mode="xfa_unsupported",
                        can_remediate=False,
                        requires_owner_ack=is_owner_restricted,
                        recommended_preview_page=1,
                        max_pages_per_job=MAX_PAGES_PER_JOB,
                        headline="Dynamic XFA Form Not Supported",
                        explanation=(
                            "This PDF uses Adobe LiveCycle / XFA dynamic form architecture, which is prohibited by "
                            "ISO 14289-1 (PDF/UA-1 Clause 7.20) and often displays only a 'Please wait...' placeholder. "
                            "Print to PDF or export as a static PDF/HTML form before remediating."
                        ),
                        warnings=["Dynamic XFA form (/AcroForm/XFA) is prohibited in PDF/UA-1."],
                        detected_categories=["xfa_form"],
                    ),
                    page_count=page_count,
                    has_xfa=True,
                    has_signatures=has_signatures,
                    is_owner_restricted=is_owner_restricted,
                    is_form_pdf=True,
                    fitz_title=fitz_title,
                )

        # 5. O(1) Map / Blueprint pre-scan across all pages BEFORE calling get_drawings() or rendering
        map_page_numbers: list[int] = []
        for idx in range(page_count):
            try:
                page = doc[idx]
            except Exception:
                return TriageContext(
                    triage=TriageResult(
                        tier="red",
                        mode="corrupt_pdf",
                        can_remediate=False,
                        headline="Corrupt PDF Page Object",
                        explanation="One or more pages inside this PDF are damaged and cannot be read.",
                        warnings=[f"Failed to read page {idx + 1}."],
                        detected_categories=["corrupt_pdf"],
                    ),
                    page_count=page_count,
                    skip_verapdf_reason="corrupt_pdf",
                    fitz_title=fitz_title,
                )

            w = float(page.rect.width)
            h = float(page.rect.height)
            stream_bytes = _get_page_compressed_stream_bytes(doc, page)
            is_huge_sheet = max(w, h) > MAP_DIM_THRESHOLD_PT and min(w, h) > MAP_HUGE_MINOR_DIM_PT
            is_oversized = max(w, h) > MAP_DIM_THRESHOLD_PT
            is_dense_stream = stream_bytes > MAP_STREAM_BYTES_THRESHOLD

            if is_huge_sheet:
                map_page_numbers.append(idx + 1)
            elif is_oversized or is_dense_stream:
                quick_text = (page.get_text("text") or "").strip()
                if len(quick_text) < MAP_MAX_TEXT_CHARS:
                    map_page_numbers.append(idx + 1)

        if map_page_numbers and (
            (len(map_page_numbers) / page_count) > 0.5
            or (page_count <= 2 and len(map_page_numbers) >= 1)
        ):
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="map_blueprint_unsupported",
                    can_remediate=False,
                    requires_owner_ack=is_owner_restricted,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline="Oversized Map, GIS Sheet, or Blueprint Detected",
                    explanation=(
                        "This PDF consists predominantly of oversized architectural drawings, engineering blueprints, "
                        "or dense GIS vector maps. Automated text-flow remediation cannot make spatial parcel maps or "
                        "blueprints ADA-compliant; publish a companion text summary or accessible GIS web viewer instead."
                    ),
                    warnings=[
                        f"Detected oversized/dense vector map layout on {len(map_page_numbers)} of {page_count} page(s)."
                    ],
                    detected_categories=["map_blueprint"],
                    map_page_numbers=map_page_numbers,
                ),
                page_count=page_count,
                has_signatures=has_signatures,
                is_owner_restricted=is_owner_restricted,
                skip_verapdf_reason="map_blueprint_unsupported",
                fitz_title=fitz_title,
            )

        # 6. Full per-page analysis (<=150 pages, non-map pages)
        map_page_set = set(map_page_numbers)
        page_qualities: list[PageTextQuality] = []
        blank_page_numbers: list[int] = []
        mojibake_page_numbers: list[int] = []
        dirty_ocr_page_numbers: list[int] = []
        vector_text_page_numbers: list[int] = []
        rotated_page_numbers: list[int] = []
        two_up_page_numbers: list[int] = []

        scanned_pages = 0
        image_count = 0
        max_table_cols = 0
        acro_widget_count = 0
        flat_form_hits = 0
        has_flat_sig_prompt = False
        slide_aspect_pages = 0
        scanned_geom_checks = 0
        statutory_form_hit = False
        script_counter: Counter[str] = Counter()
        has_unsupported_scripts = False
        non_blank_char_counts: list[int] = []

        is_form_fitz = bool(getattr(doc, "is_form_pdf", False))

        for idx in range(page_count):
            page = doc[idx]
            pnum = idx + 1
            is_map = pnum in map_page_set

            pq = analyze_page_text_quality(doc, page, pnum, skip_drawings=is_map)
            page_qualities.append(pq)
            image_count += pq.raster_image_count

            for sc in pq.scripts:
                script_counter[sc] += 1
            if pq.has_unsupported_scripts:
                has_unsupported_scripts = True

            if pq.trust == "blank":
                blank_page_numbers.append(pnum)
            else:
                non_blank_char_counts.append(pq.non_ws_char_count)

            if pq.trust == "untrusted_mojibake":
                mojibake_page_numbers.append(pnum)
            elif pq.trust == "untrusted_dirty_ocr":
                dirty_ocr_page_numbers.append(pnum)
                scanned_pages += 1
            elif pq.trust == "none_scanned":
                scanned_pages += 1
            elif pq.trust == "none_vector_text":
                vector_text_page_numbers.append(pnum)

            # Aspect ratio for slide-deck detection (includes 11x8.5 US-Letter landscape = 1.294)
            pw = float(page.rect.width)
            ph = float(page.rect.height)
            if ph > 0:
                aspect = pw / ph
                if 1.25 <= aspect <= 1.85:
                    slide_aspect_pages += 1

            # Widgets (AcroForm fields & digital signatures)
            try:
                for w in page.widgets() or []:
                    if w.field_type == fitz.PDF_WIDGET_TYPE_SIGNATURE:
                        has_signatures = True
                    else:
                        acro_widget_count += 1
            except Exception:
                pass

            if not is_map:
                if pq.trust in ("high", "untrusted_mojibake"):
                    est_cols = _estimate_page_table_columns(page)
                    if est_cols > max_table_cols:
                        max_table_cols = est_cols

                if pq.trust == "high":
                    page_text = page.get_text("text") or ""
                    if pnum <= 2 and not statutory_form_hit:
                        if re.search(
                            r"\b(?:AO\s+\d{2,4}[A-Z]?|Form\s+(?:W-\d+[A-Z]?|1040[A-Z-]*|1099[A-Z-]*|I-\d+[A-Z]?|941|SS-\d+|N-\d+)|OMB\s+No\.\s*\d{4}-\d{4})\b",
                            page_text,
                        ) or (
                            "UNITED STATES DISTRICT COURT" in page_text.upper()
                            and re.search(r"\b(?:SUBPOENA|SUMMONS|WARRANT|JUDGMENT)\b", page_text, re.I)
                        ):
                            statutory_form_hit = True
                    hits, sig_prompt = _count_flat_form_fields(page_text)
                    flat_form_hits += hits
                    if sig_prompt:
                        has_flat_sig_prompt = True

                    if _has_predominantly_vertical_text(page):
                        rotated_page_numbers.append(pnum)
                elif pq.trust in ("none_scanned", "untrusted_dirty_ocr") and scanned_geom_checks < 15:
                    is_two_up, is_rot = _inspect_scanned_page_geometry(page)
                    scanned_geom_checks += 1
                    if is_two_up:
                        two_up_page_numbers.append(pnum)
                    elif is_rot:
                        rotated_page_numbers.append(pnum)

        # 7. All-blank PDF -> Red Block
        if len(blank_page_numbers) == page_count:
            return TriageContext(
                triage=TriageResult(
                    tier="red",
                    mode="all_blank_pdf",
                    can_remediate=False,
                    requires_owner_ack=is_owner_restricted,
                    recommended_preview_page=1,
                    max_pages_per_job=MAX_PAGES_PER_JOB,
                    headline="All Pages Are Blank",
                    explanation=(
                        "Every page in this PDF appears to be blank with no readable text, images, or vector graphics."
                    ),
                    warnings=["All pages detected as blank."],
                    detected_categories=["all_blank"],
                    blank_page_numbers=blank_page_numbers,
                ),
                page_count=page_count,
                is_owner_restricted=is_owner_restricted,
                has_signatures=has_signatures,
                fitz_title=fitz_title,
                page_qualities=page_qualities,
            )

        # 8. Aggregate document-level classifications
        detected_scripts = [
            s for s, _ in sorted(script_counter.items(), key=lambda kv: (-kv[1], kv[0]))
        ]
        if any(s not in SUPPORTED_SCRIPTS for s in detected_scripts):
            has_unsupported_scripts = True

        acro_field_count = max(acro_widget_count, catalog_acro_fields)
        is_acroform = acro_field_count > 0 or (is_form_fitz and not has_signatures)
        is_flat_form = (not is_acroform) and (
            flat_form_hits >= 4 or (flat_form_hits >= 3 and has_flat_sig_prompt)
        )
        form_field_count = acro_field_count if is_acroform else (flat_form_hits if is_flat_form else 0)
        is_form_pdf = is_acroform

        is_scanned = page_count > 0 and (scanned_pages / page_count) >= 0.5

        # Slide deck detection: >=70% landscape 1.3-1.85 aspect, sparse text, not wide table / 2-up / vector brochure
        sorted_chars = sorted(non_blank_char_counts)
        median_chars = sorted_chars[len(sorted_chars) // 2] if sorted_chars else 0
        is_slide_deck = (
            (slide_aspect_pages / page_count) >= 0.70
            and max_table_cols < 6
            and not two_up_page_numbers
            and not vector_text_page_numbers
            and median_chars <= 900
            and (page_count >= 2 or (not is_scanned and median_chars <= 700))
        )

        # Build categories & human-readable warnings
        categories: list[str] = []
        triage_warnings: list[str] = []
        has_math = any(q.has_math_notation for q in page_qualities)
        if has_math:
            categories.append("math_notation")
            triage_warnings.append("Check equations, powers, subscripts and their spoken descriptions before publishing.")

        if page_count > MAX_PAGES_PER_JOB:
            categories.append("large_packet")
            triage_warnings.append(
                f"Large {page_count}-page packet: select a page range (up to {MAX_PAGES_PER_JOB} pages per job) or split into parts."
            )
        if is_acroform:
            categories.append("acroform")
            triage_warnings.append(
                f"Interactive AcroForm ({acro_field_count} field(s)) detected: remediation rebuilds a reflowed, keyboard-fillable PDF/UA-1 form plus an accessible WCAG 2.1 AA HTML5 web form."
            )
        elif is_flat_form:
            categories.append("flat_form")
            triage_warnings.append(
                f"Printable fill-in-the-blank form (~{flat_form_hits} field(s)) detected: remediation rebuilds a reflowed, keyboard-fillable PDF/UA-1 form plus an accessible WCAG 2.1 AA HTML5 web form."
            )
        if statutory_form_hit and (is_acroform or is_flat_form):
            categories.append("statutory_locked_form")
            triage_warnings.append(
                "Official court, tax, or statutory government form detected: visual layout is reflowed during remediation. Do not file a reflowed copy if agency rules mandate exact original form geometry; publish the HTML web form alongside the original instead."
            )
        if vector_text_page_numbers:
            categories.append("canva_vector_brochure")
            triage_warnings.append(
                f"{len(vector_text_page_numbers)} page(s) contain vector-outlined text (common in Canva/InDesign flyers). Remediation rebuilds content in a clean reflowable accessible layout rather than pixel-identical artwork."
            )
        if max_table_cols >= 6:
            categories.append("wide_table")
            if max_table_cols > 16:
                triage_warnings.append(
                    f"Ultra-wide table (~{max_table_cols} columns) detected: consider using the responsive WCAG HTML table as your primary accessible publication."
                )
            else:
                triage_warnings.append(
                    f"Wide table (~{max_table_cols} columns) detected: wide tables will automatically expand to landscape orientation for readability."
                )
        if two_up_page_numbers:
            categories.append("two_up_spread")
            triage_warnings.append(
                f"{len(two_up_page_numbers)} page(s) appear to be 2-up landscape book spreads and will be split left-to-right before OCR."
            )
        if is_slide_deck:
            categories.append("slide_deck")
            triage_warnings.append(
                "Landscape presentation deck detected: slides will be rebuilt in accessible 16:9 presentation format with per-slide headings."
            )
        if rotated_page_numbers:
            categories.append("rotated_scan")
            triage_warnings.append(
                f"{len(rotated_page_numbers)} page(s) appear rotated sideways (90°/270°) and will be auto-rotated upright before extraction."
            )
        if mojibake_page_numbers:
            categories.append("mojibake_text")
            triage_warnings.append(
                f"{len(mojibake_page_numbers)} page(s) have broken font Unicode mappings (mojibake); the corrupted text layer will be discarded and re-read via Vision OCR."
            )
        if dirty_ocr_page_numbers:
            categories.append("dirty_ocr")
            triage_warnings.append(
                f"{len(dirty_ocr_page_numbers)} page(s) have an untrusted invisible/noisy OCR layer; Vision OCR will re-extract clean text."
            )
        if scanned_pages > 0:
            categories.append("scanned_document")
            triage_warnings.append(
                f"{scanned_pages} of {page_count} page(s) require Vision OCR extraction and are rebuilt into a clean, "
                "high-contrast PDF/UA-1 document and WCAG 2.1 AA web page (excluding decorative letterheads, stamps, "
                "and wet signatures). Keep your original scan archived if wet signatures or visual stamps are required "
                "for official or legal filing, and spot-check key names and numbers in Review Studio."
            )
        if is_owner_restricted:
            categories.append("owner_restricted")
            triage_warnings.append(
                "This PDF has owner copy/accessibility restrictions. Confirm you are authorized to remediate this document before proceeding."
            )
        if has_signatures:
            categories.append("signed_document")
            triage_warnings.append(
                "Cryptographic digital signature(s) detected: accessible rebuild creates a new PDF/UA-1 file that does not carry forward original cryptographic signatures."
            )
        if map_page_numbers:
            categories.append("minority_map_pages")
            triage_warnings.append(
                f"{len(map_page_numbers)} map/diagram page(s) will be preserved as figures flagged for human long-description review."
            )
        if blank_page_numbers:
            triage_warnings.append(
                f"{len(blank_page_numbers)} blank separator page(s) detected and will be skipped automatically."
            )
        if len(detected_scripts) > 1 or any(s != "Latin" for s in detected_scripts):
            categories.append("multilingual")
        if has_unsupported_scripts:
            categories.append("unsupported_scripts")
            unsupported_list = [s for s in detected_scripts if s not in SUPPORTED_SCRIPTS]
            triage_warnings.append(
                f"Rare or unverified Unicode script(s) detected ({', '.join(unsupported_list)}): verify glyph rendering in Review Studio and WCAG HTML."
            )

        if not categories:
            categories.append("standard_digital")

        # Determine primary Tier & Mode
        is_yellow = any(
            [
                page_count > MAX_PAGES_PER_JOB,
                is_acroform,
                is_flat_form,
                bool(vector_text_page_numbers),
                max_table_cols >= 6,
                bool(two_up_page_numbers),
                is_slide_deck,
                bool(rotated_page_numbers),
                bool(mojibake_page_numbers),
                bool(dirty_ocr_page_numbers),
                scanned_pages > 0,
                is_owner_restricted,
                has_signatures,
                bool(map_page_numbers),
                has_unsupported_scripts,
                has_math,
            ]
        )

        if not is_yellow:
            tier = "green"
            mode = "standard_rebuild"
            headline = "Ready for 0-Error Accessible Rebuild"
            explanation = (
                "Clean digital PDF with selectable text. Ready for full PDF/UA-1, WCAG 2.1 AA HTML, "
                "and Canvas LMS remediation."
            )
        else:
            tier = "yellow"
            if page_count > MAX_PAGES_PER_JOB:
                mode = "large_packet_split"
                headline = f"Large {page_count}-Page Packet — Choose Range or Split"
                explanation = (
                    f"Documents over {MAX_PAGES_PER_JOB} pages are processed in parts of up to "
                    f"{MAX_PAGES_PER_JOB} pages per job to guarantee 0-error verification and fast turnaround."
                )
            elif is_acroform or is_flat_form:
                mode = "web_form_hybrid"
                headline = "Form Detected — Reflowed Fillable PDF/UA-1 + Accessible Web Form"
                explanation = (
                    "Forms are rebuilt into a reflowed, keyboard-fillable PDF/UA-1 document with tagged <Form> controls "
                    "plus a script-free WCAG 2.1 AA HTML5 web form. Do not use a reflowed copy for court or tax filings "
                    "whose exact visual geometry is locked by law."
                )
            elif vector_text_page_numbers:
                mode = "reflow_layout_notice"
                headline = "Graphic / Vector-Outlined Layout — Clean Reflowable Rebuild"
                explanation = (
                    "Text in this file is outlined as vector shapes. Remediation extracts all content into a clean, "
                    "reflowable accessible layout rather than preserving decorative flyer artwork. Try the free preview first."
                )
            elif max_table_cols >= 6:
                mode = "wide_table_landscape"
                headline = f"Wide Financial/Data Table (~{max_table_cols} Columns) — Auto-Landscape"
                explanation = (
                    "Wide multi-column tables will automatically switch to landscape pages in PDF/UA-1 and "
                    "include a keyboard-scrollable responsive HTML table."
                )
            elif two_up_page_numbers:
                mode = "two_up_split_reflow"
                headline = "2-Up Landscape Spread Detected — Auto-Split OCR"
                explanation = (
                    "Two-page scanned spreads will be split left-to-right before Vision OCR so reading order stays accurate."
                )
            elif is_slide_deck:
                mode = "slide_deck_rebuild"
                headline = "Presentation Slide Deck — Accessible 16:9 Rebuild"
                explanation = (
                    "Slides will be rebuilt in landscape presentation format with logical heading navigation and figure alt-text."
                )
            elif scanned_pages > 0 or mojibake_page_numbers or dirty_ocr_page_numbers or rotated_page_numbers:
                mode = "ocr_vision_reflow"
                headline = "Vision OCR & Clean Reflow Rebuild"
                explanation = (
                    "Scanned pages are rebuilt into a clean, high-contrast PDF/UA-1 document and WCAG 2.1 AA web page "
                    "(excluding decorative letterheads, stamps, and wet signatures). Keep your original scan archived if "
                    "wet signatures or visual stamps are required for official or legal filing."
                )
            elif is_owner_restricted:
                mode = "owner_restricted_ack"
                headline = "Owner Copy/Accessibility Restriction Detected"
                explanation = (
                    "This PDF restricts text copying or accessibility extraction. Confirm legal authorization "
                    "to remediate before spending credits."
                )
            else:
                mode = "guided_review"
                headline = "Guided Accessible Rebuild (Review Recommended)"
                explanation = (
                    "Special document features were detected (such as signatures, embedded maps, or rare scripts). "
                    "Review the warnings below before proceeding."
                )

        recommended_preview = _choose_recommended_preview_page(
            page_count,
            page_qualities,
            map_page_set,
            set(blank_page_numbers),
        )

        triage = TriageResult(
            tier=tier,
            mode=mode,
            can_remediate=True,
            requires_owner_ack=is_owner_restricted,
            recommended_preview_page=recommended_preview,
            max_pages_per_job=MAX_PAGES_PER_JOB,
            headline=headline,
            explanation=explanation,
            warnings=triage_warnings,
            detected_categories=categories,
            detected_scripts=detected_scripts,
            has_unsupported_scripts=has_unsupported_scripts,
            max_table_cols_estimate=max_table_cols,
            map_page_numbers=map_page_numbers,
            blank_page_numbers=blank_page_numbers,
            rotated_page_numbers=rotated_page_numbers,
            two_up_page_numbers=two_up_page_numbers,
            mojibake_page_numbers=mojibake_page_numbers,
            dirty_ocr_page_numbers=dirty_ocr_page_numbers,
            vector_text_page_numbers=vector_text_page_numbers,
            form_field_count_estimate=form_field_count,
            is_flat_form=is_flat_form,
        )

        return TriageContext(
            triage=triage,
            page_count=page_count,
            is_encrypted=False,
            is_owner_restricted=is_owner_restricted,
            has_xfa=has_xfa,
            has_portfolio=has_portfolio,
            has_signatures=has_signatures,
            is_form_pdf=is_form_pdf,
            is_scanned=is_scanned,
            scanned_pages=scanned_pages,
            image_count=image_count,
            skip_verapdf_reason=None,
            fitz_title=fitz_title,
            page_qualities=page_qualities,
        )
    finally:
        doc.close()


def triage_pdf(pdf_path: Path) -> TriageResult:
    """Public standalone Zero-LLM Pre-Spend Triage Router returning `TriageResult`."""
    return triage_pdf_with_context(pdf_path).triage
