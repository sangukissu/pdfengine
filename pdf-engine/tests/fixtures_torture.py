"""Deterministic, offline Layer-1 synthetic torture PDF fixture generator.

Produces all 20 hostile / real-world PDF categories defined in Section 5 of the
A11yPDF V2 Real-World Upgrade Plan using only PyMuPDF, pikepdf, and Pillow
(zero network calls, deterministic pixel and vector output).

Usage:
    # As a library inside pytest suites:
    from tests.fixtures_torture import build_all_torture_fixtures

    # As a standalone CLI verification script:
    python pdf-engine/tests/fixtures_torture.py [optional_output_dir]
"""

from __future__ import annotations

import hashlib
import io
import os
import random
import re
import sys
import tempfile
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pikepdf
import pymupdf as fitz
from PIL import Image, ImageDraw, ImageFont


# ---------------------------------------------------------------------------
# Cross-platform deterministic font discovery helpers
# ---------------------------------------------------------------------------

def _find_ttf(candidates: list[str]) -> str | None:
    for candidate in candidates:
        if os.path.isfile(candidate):
            return candidate
    return None


def _pil_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    path = _find_ttf(
        [
            "C:/Windows/Fonts/arial.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/calibri.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
        ]
    )
    if path:
        try:
            return ImageFont.truetype(path, size=size)
        except Exception:
            pass
    return ImageFont.load_default()


def _fitz_font_for_script(script: str) -> fitz.Font:
    """Return an embeddable PyMuPDF Font covering the requested script."""
    if script in ("zh", "ja", "ru"):
        return fitz.Font("cjk")

    candidates_by_script: dict[str, list[str]] = {
        "ar": [
            "/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/tahoma.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        "he": [
            "/usr/share/fonts/truetype/noto/NotoSansHebrew-Regular.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/tahoma.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        "hi": [
            "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf",
            "C:/Windows/Fonts/Nirmala.ttc",
            "C:/Windows/Fonts/mangal.ttf",
            "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
        ],
    }
    fontfile = _find_ttf(candidates_by_script.get(script, []))
    if fontfile:
        return fitz.Font(fontfile=fontfile)
    return fitz.Font("cjk")


def _png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _render_text_page_image(
    width: int,
    height: int,
    lines: list[str],
    *,
    title: str | None = None,
    margin_x: int = 90,
    margin_y: int = 90,
    line_spacing: int = 44,
    font_size: int = 26,
    bg_color: tuple[int, int, int] = (248, 247, 243),
) -> Image.Image:
    """Render a crisp, high-contrast synthetic scanned page image."""
    img = Image.new("RGB", (width, height), color=bg_color)
    draw = ImageDraw.Draw(img)
    title_font = _pil_font(int(font_size * 1.35))
    body_font = _pil_font(font_size)

    y = margin_y
    if title:
        draw.text((margin_x, y), title, fill=(15, 20, 30), font=title_font)
        y += int(line_spacing * 1.6)
        draw.line([(margin_x, y - 14), (width - margin_x, y - 14)], fill=(60, 65, 75), width=2)

    for line in lines:
        if y > height - margin_y:
            break
        draw.text((margin_x, y), line, fill=(20, 20, 22), font=body_font)
        y += line_spacing

    return img


# ---------------------------------------------------------------------------
# Structured ground-truth fixture data (used by compiler/normalizer tests too)
# ---------------------------------------------------------------------------

MULTILINGUAL_SAMPLES: dict[str, str] = {
    "ar": "\u0625\u0634\u0639\u0627\u0631 \u0625\u0645\u0643\u0627\u0646\u064a\u0629 \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0631\u0642\u0645\u064a \u0644\u0644\u062c\u0645\u0647\u0648\u0631",
    "he": "\u05d4\u05d5\u05d3\u05e2\u05ea \u05e0\u05d2\u05d9\u05e9\u05d5\u05ea \u05d3\u05d9\u05d2\u05d9\u05d8\u05dc\u05d9\u05ea \u05dc\u05e6\u05d9\u05d1\u05d5\u05e8",
    "zh": "\u6570\u5b57\u65e0\u969c\u788d\u5408\u89c4\u516c\u544a\u4e0e\u516c\u5f00\u6307\u5357",
    "ja": "\u30c7\u30b8\u30bf\u30eb\u30a2\u30af\u30bb\u30b7\u30d3\u30ea\u30c6\u30a3\u9069\u5408\u30ac\u30a4\u30c9\u30e9\u30a4\u30f3",
    "ru": "\u0423\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u0435 \u043e \u0446\u0438\u0444\u0440\u043e\u0432\u043e\u0439 \u0434\u043e\u0441\u0442\u0443\u043f\u043d\u043e\u0441\u0442\u0438 \u0434\u043e\u043a\u0443\u043c\u0435\u043d\u0442\u043e\u0432",
    "hi": "\u0938\u093e\u0930\u094d\u0935\u091c\u0928\u093f\u0915 \u0926\u0938\u094d\u0924\u093e\u0935\u0947\u091c\u093c \u0921\u093f\u091c\u093f\u091f\u0932 \u0938\u0941\u0917\u092e\u094d\u092f\u0924\u093e \u0938\u0942\u091a\u0928\u093e",
}

STEM_PAPER_FIXTURE_DATA: dict[str, Any] = {
    "title": "Linear Models, Quadratic Roots, and Eigenvalue Stability",
    "equations": [
        {
            "id": "m-linear",
            "latex": r"y = mx + b",
            "spoken_alt": "y equals m x plus b",
        },
        {
            "id": "m-quad",
            "latex": r"x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}",
            "spoken_alt": "x equals negative b plus or minus the square root of b squared minus 4 a c, all divided by 2 a",
        },
        {
            "id": "m-matrix",
            "latex": r"A = \begin{pmatrix} a_{11} & a_{12} \\ a_{21} & a_{22} \end{pmatrix}",
            "spoken_alt": "Matrix A equals 2 by 2 matrix with top row a 1 1, a 1 2 and bottom row a 2 1, a 2 2",
        },
    ],
    "inline_math": {
        "latex": r"E = mc^2",
        "spoken_alt": "E equals m c squared",
    },
    "footnotes": [
        "1. Derived from ISO 14289-1 Clause 7.7 formula tagging guidelines.",
        "2. Evaluated across 10,000 synthetic boundary-value trials.",
    ],
    "code": (
        "def solve_quadratic(a: float, b: float, c: float) -> tuple[float, float]:\n"
        "    disc = (b ** 2 - 4 * a * c) ** 0.5\n"
        "    return ((-b + disc) / (2 * a), (-b - disc) / (2 * a))\n"
    ),
    "hyperlinks": [
        ("arXiv Preprint Archive", "https://arxiv.org/abs/2401.00001"),
        ("W3C MathML Core", "https://www.w3.org/TR/mathml-core/"),
        ("DOJ ADA Title II Rule", "https://www.ada.gov/resources/2024-03-08-web-rule/"),
    ],
}

BROKEN_LATEX_FIXTURE_DATA: dict[str, Any] = {
    "title": "Surgical Tier-1 Repair Verification Document",
    "broken_latex": r"\unknownmacro{x} + \frac{1}{2}",
    "spoken_alt": "unknown macro of x plus one half",
    "hyperlinks": [
        ("ADA Title II Guidance", "https://www.ada.gov/"),
        ("W3C WAI WCAG 2.1", "https://www.w3.org/WAI/"),
        ("Accessibility Office", "mailto:accessibility@university.edu"),
    ],
}

NESTED_LISTS_AND_LINKS_FIXTURE_DATA: dict[str, Any] = {
    "title": "Campus Emergency & Policy Handbook",
    "list_items": [
        {"indent": 0, "ordered": True, "text": "Emergency Notification Protocol"},
        {"indent": 1, "ordered": False, "text": "Campus Safety Dispatch"},
        {"indent": 2, "ordered": False, "text": "After-hours escalation desk"},
        {"indent": 1, "ordered": False, "text": "Building Evacuation Wardens"},
        {"indent": 0, "ordered": True, "text": "Accessibility Accommodations"},
    ],
    "tel_href": "tel:+1-555-0199",
    "anchor_href": "#section-2",
    "paragraph_with_fake_list": (
        "Annual compliance filings are due on April 26 of each calendar year.\n"
        "1. Not a list item — this is a continuing paragraph sentence starting with a number."
    ),
}

FINANCIAL_BUDGET_14COL_HEADERS: list[str] = [
    "Department",
    "FY23",
    "FY24",
    "FY25",
    "Q1",
    "Q2",
    "Q3",
    "Q4",
    "Grants",
    "Bonds",
    "Payroll",
    "Ops",
    "CapEx",
    "FY26 Total",
]


# ---------------------------------------------------------------------------
# 20 Individual Torture Fixture Builders
# ---------------------------------------------------------------------------

def make_01_broken_tounicode_pdf(path: Path) -> Path:
    """1. Broken ToUnicode CMap producing genuine U+FFFD and PUA U+E000.. characters."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    tw = fitz.TextWriter(page.rect)
    font = fitz.Font("cjk")
    lines = [
        "Municipal Water Quality Compliance Annual Report 2026",
        "Prepared by the Department of Environmental Health and Safety.",
        "Section One: Distribution System Testing and Lead Service Line Inventory.",
        "All forty-two public monitoring stations remained within federal thresholds.",
        "Section Two: Capital Replacement Schedule for Fiscal Years 2026 through 2028.",
    ]
    y = 72
    for line in lines:
        tw.append((60, y), line, font=font, fontsize=12)
        y += 24
    tw.write_text(page)
    raw = doc.tobytes()
    doc.close()

    # Keep space (CID 0001 -> U+0020); map half of CIDs to lone surrogate <D800>
    # (which MuPDF decodes to genuine U+FFFD) and half to PUA U+E000..U+E05F.
    bf_entries = ["<0001> <0020>"]
    for cid in range(0x0002, 0x0060):
        if cid % 2 == 0:
            bf_entries.append(f"<{cid:04X}> <D800>")
        else:
            bf_entries.append(f"<{cid:04X}> <{0xE000 + (cid - 2):04X}>")
    cmap = (
        "/CIDInit /ProcSet findresource begin\n"
        "12 dict begin\n"
        "begincmap\n"
        "/CIDSystemInfo <</Registry(Adobe)/Ordering(UCS)/Supplement 0>> def\n"
        "/CMapName /Broken-ToUnicode-Torture def\n"
        "/CMapType 2 def\n"
        "1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n"
        f"{len(bf_entries)} beginbfchar\n"
        + "\n".join(bf_entries)
        + "\nendbfchar\n"
        "endcmap\n"
        "CMapName currentdict /CMap defineresource pop\n"
        "end\nend\n"
    ).encode("ascii")

    with pikepdf.open(io.BytesIO(raw)) as pdf:
        for _fname, fobj in pdf.pages[0].Resources.Font.items():
            fobj["/ToUnicode"] = pdf.make_stream(cmap)
        pdf.save(path)
    return path


def make_02_dirty_invisible_ocr_pdf(path: Path) -> Path:
    """2. Dirty invisible Xerox OCR (render_mode=3 / '3 Tr') over full-page scan image."""
    clean_scan_lines = [
        "CITY OF RIVERDALE - BOARD OF EDUCATION",
        "Regular Meeting Minutes - October 14, 2026",
        "1. Call to Order: Chair Elena Ramirez called the meeting to order at 6:00 PM.",
        "2. Approval of Agenda: Moved by Trustee Patel, seconded by Trustee Chen.",
        "3. Public Comment: Three residents spoke regarding ADA Title II web timelines.",
        "4. Fiscal Report: General Fund balance stands at $14,280,500 as of Q3.",
        "5. Adjournment: Motion carried 5-0 at 7:42 PM.",
    ]
    img = _render_text_page_image(
        1200,
        1550,
        clean_scan_lines,
        title="SCANNED ARCHIVE COPY - XEROX WORKCENTRE",
        font_size=24,
        line_spacing=52,
    )

    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_image(page.rect, stream=_png_bytes(img))

    # Overlay noisy invisible Xerox OCR text (PDF render_mode=3 -> '3 Tr')
    dirty_ocr_lines = [
        "ClTY 0F RlVERDA1E - B0ARD 0F EDUCATl0N",
        "Regu1ar Meetlng Mlnutes - 0ct0ber l4, 2O26",
        "l. Ca11 t0 0rder: Cha1r E1ena Rarnlrez ca11ed the rneetlng t0 0rder at 6:OO Prn.",
        "2. Appr0va1 0f Agenda: M0ved by Tru5tee Pate1, sec0nded by Tru5tee Chen.",
        "3. Pub1lc C0rnment: Three resldents sp0ke regardlng ADA Tlt1e ll web tlrne1lnes.",
        "4. Flsca1 Rep0rt: Genera1 Fund ba1ance 5tands at $l4,28O,5OO as 0f Q3.",
        "5. Adj0urnrnent: M0tl0n carrled 5-O at 7:42 Prn. ||| ~~~ ###",
    ]
    y = 140
    for line in dirty_ocr_lines:
        page.insert_text((50, y), line, fontsize=11, render_mode=3)
        y += 28
    doc.save(path)
    doc.close()
    return path


def make_03_canva_vector_outlined_text_pdf(path: Path) -> Path:
    """3. Canva vector-outlined text (0 chars, 0 raster imgs, >=120 vector paths)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)

    # Colored Canva-style flyer backdrop panels (pure vector paths, no raster images)
    bg = page.new_shape()
    bg.draw_rect(fitz.Rect(0, 0, 612, 180))
    bg.finish(fill=(29 / 255, 78 / 255, 216 / 255), color=None)
    bg.commit()

    accent = page.new_shape()
    accent.draw_rect(fitz.Rect(36, 210, 576, 740))
    accent.finish(fill=(248 / 255, 250 / 255, 252 / 255), color=(203 / 255, 213 / 255, 225 / 255), width=1.5)
    accent.commit()

    # Draw 150 distinct outlined glyph-like vector paths (0 text chars, 0 raster images)
    for row in range(10):
        y = 45 + row * 68 if row < 2 else 245 + (row - 2) * 58
        for col in range(15):
            x = 56 + col * 33
            shape = page.new_shape()
            if (row + col) % 3 == 0:
                shape.draw_rect(fitz.Rect(x, y, x + 20, y + 26))
            elif (row + col) % 3 == 1:
                shape.draw_oval(fitz.Rect(x, y, x + 20, y + 26))
            else:
                shape.draw_polyline(
                    [
                        fitz.Point(x, y + 26),
                        fitz.Point(x + 10, y),
                        fitz.Point(x + 20, y + 26),
                        fitz.Point(x + 4, y + 16),
                        fitz.Point(x + 16, y + 16),
                    ]
                )
            stroke = (1.0, 1.0, 1.0) if row < 2 else (15 / 255, 23 / 255, 42 / 255)
            shape.finish(color=stroke, width=1.8)
            shape.commit()

    doc.save(path)
    doc.close()
    return path


def make_04_xfa_only_form_pdf(path: Path) -> Path:
    """4. XFA-only dynamic form (/AcroForm/XFA with empty /Fields + 'Please wait...')."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 120), "Please wait...", fontsize=20)
    page.insert_textbox(
        fitz.Rect(72, 155, 540, 320),
        (
            "If this message is not eventually replaced by the proper contents of the document, "
            "your PDF viewer may not be able to display this type of document. You can upgrade "
            "to the latest version of Adobe Reader for Windows, Mac, or Linux."
        ),
        fontsize=12,
    )
    raw = doc.tobytes()
    doc.close()

    xfa_xml = (
        b'<?xml version="1.0" encoding="UTF-8"?>\n'
        b'<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/">\n'
        b'  <template xmlns="http://www.xfa.org/schema/xfa-template/3.3/">\n'
        b'    <subform name="DynamicPermitForm">\n'
        b'      <field name="ApplicantName"><ui><textEdit/></ui></field>\n'
        b'      <field name="TaxID"><ui><textEdit/></ui></field>\n'
        b"    </subform>\n"
        b"  </template>\n"
        b"</xdp:xdp>\n"
    )
    with pikepdf.open(io.BytesIO(raw)) as pdf:
        pdf.Root["/AcroForm"] = pikepdf.Dictionary(
            {
                "/Fields": pikepdf.Array(),
                "/XFA": pdf.make_stream(xfa_xml),
                "/NeedAppearances": True,
            }
        )
        pdf.save(path)
    return path


def make_05_pdf_portfolio_pdf(path: Path) -> Path:
    """5. PDF Portfolio (/Collection in catalog + embedded files)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 100), "PDF Portfolio Cover Sheet", fontsize=18)
    page.insert_text(
        (72, 140),
        "For the best experience, open this PDF Portfolio in Adobe Acrobat.",
        fontsize=12,
    )
    raw = doc.tobytes()
    doc.close()

    with pikepdf.open(io.BytesIO(raw)) as pdf:
        pdf.attachments["exhibit-a.txt"] = b"Embedded portfolio attachment A\n"
        pdf.attachments["exhibit-b.txt"] = b"Embedded portfolio attachment B\n"
        pdf.Root["/Collection"] = pikepdf.Dictionary(
            {
                "/Type": pikepdf.Name("/Collection"),
                "/View": pikepdf.Name("/D"),
            }
        )
        pdf.save(path)
    return path


def make_06a_user_encrypted_pdf(path: Path) -> Path:
    """6a. User-password encrypted PDF (cannot open without user password)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 90), "Confidential Personnel Evaluation - Password Protected", fontsize=14)
    doc.save(
        path,
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw="secret-user-2026",
        owner_pw="secret-owner-2026",
        permissions=fitz.PDF_PERM_PRINT,
    )
    doc.close()
    return path


def make_06b_owner_copy_locked_pdf(path: Path) -> Path:
    """6b. Owner-password copy-locked PDF (opens with empty password, PDF_PERM_ACCESSIBILITY=0)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((72, 90), "Vendor Specification Manual (Copy & Accessibility Locked)", fontsize=14)
    page.insert_textbox(
        fitz.Rect(72, 130, 540, 300),
        (
            "This PDF opens without a user password, but its owner security dictionary "
            "explicitly clears PDF_PERM_COPY and PDF_PERM_ACCESSIBILITY so screen readers "
            "and text extraction tools are blocked unless authorized."
        ),
        fontsize=11,
    )
    doc.save(
        path,
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw="",
        owner_pw="owner-lock-2026",
        permissions=fitz.PDF_PERM_PRINT,
    )
    doc.close()
    return path


def make_07a_corrupt_truncated_pdf(path: Path) -> Path:
    """7a. Corrupt truncated PDF that fails fitz.open()."""
    corrupt_bytes = (
        b"%PDF-1.7\n"
        b"%\xe2\xe3\xcf\xd3\n"
        b"1 0 obj\n<< /Type /Catalog\n"
        b"\x00\xff\xfe\xde\xad\xbe\xefTRUNCATED_CORRUPT_NO_PAGES_NO_XREF"
    )
    path.write_bytes(corrupt_bytes)
    return path


def make_07b_zero_page_pdf(path: Path) -> Path:
    """7b. Structurally valid 0-page PDF."""
    pdf = pikepdf.Pdf.new()
    pdf.save(path)
    pdf.close()
    return path


def make_08_leading_offset_pdf(path: Path) -> Path:
    """8. ISO 32000-1 leading-offset %PDF- (exactly 512 bytes leading header before %PDF-1.7)."""
    doc = fitz.open()
    for i in range(1, 3):
        page = doc.new_page(width=612, height=792)
        page.insert_text((72, 72), f"ISO 32000-1 Offset Header Test Document - Page {i}", fontsize=15)
        page.insert_textbox(
            fitz.Rect(72, 110, 540, 260),
            (
                "Per ISO 32000-1 Section 7.5.2, a PDF header '%PDF-1.x' may appear anywhere "
                "within the first 1,024 bytes of the file stream. Legacy banking and government "
                "export wrappers occasionally prepend MIME or mainframe header bytes."
            ),
            fontsize=11,
        )
    pdf_bytes = doc.tobytes()
    doc.close()

    # Ensure standard %PDF-1.7 header starts at offset 0 of pdf_bytes
    header_idx = pdf_bytes.find(b"%PDF-")
    assert header_idx == 0, f"Unexpected PDF header index: {header_idx}"
    if not pdf_bytes.startswith(b"%PDF-1.7"):
        pdf_bytes = b"%PDF-1.7" + pdf_bytes[8:]

    prefix_header = b"X-Legacy-Wrapper: municipal-export-gateway\r\n"
    pad_len = 512 - len(prefix_header)
    prefix = prefix_header + (b"0" * (pad_len - 2)) + b"\r\n"
    assert len(prefix) == 512
    assert b"%PDF-" not in prefix

    path.write_bytes(prefix + pdf_bytes)
    return path


def make_09_ansi_d_blueprint_form_xobject_pdf(path: Path) -> Path:
    """9. 24x36 ANSI D blueprint (1728x2592 pt) with 15,000 vector paths inside a /Form XObject."""
    width_pt = 24 * 72  # 1728 pt
    height_pt = 36 * 72  # 2592 pt

    doc = fitz.open()
    page = doc.new_page(width=width_pt, height=height_pt)
    page.insert_text((72, 72), "CITY PLANNING DEPT - ZONING PARCEL BLUEPRINT SHEET A-14", fontsize=18)
    page.insert_text((72, 102), "SCALE 1:200 | ANSI D (24x36 IN) | DO NOT SCALE FROM PRINT", fontsize=12)
    raw = doc.tobytes()
    doc.close()

    # 15,000 deterministic vector path commands inside a /Subtype /Form XObject
    cmds = ["0.5 w 0.1 0.2 0.3 RG"]
    for i in range(15000):
        x0 = 60.0 + ((i * 37.13) % 1580.0)
        y0 = 140.0 + ((i * 53.29) % 2360.0)
        dx = 8.0 + ((i * 11) % 42)
        dy = 8.0 + ((i * 17) % 42)
        cmds.append(f"{x0:.1f} {y0:.1f} m {x0 + dx:.1f} {y0 + dy:.1f} l S")
    form_stream_bytes = ("\n".join(cmds) + "\n").encode("ascii")

    with pikepdf.open(io.BytesIO(raw)) as pdf:
        xobj = pdf.make_stream(form_stream_bytes)
        xobj["/Type"] = pikepdf.Name("/XObject")
        xobj["/Subtype"] = pikepdf.Name("/Form")
        xobj["/BBox"] = pikepdf.Array([0, 0, width_pt, height_pt])
        if "/XObject" not in pdf.pages[0].Resources:
            pdf.pages[0].Resources["/XObject"] = pikepdf.Dictionary()
        pdf.pages[0].Resources["/XObject"]["/FmBlueprint"] = xobj

        invoke = pdf.make_stream(b"\nq /FmBlueprint Do Q\n")
        orig = pdf.pages[0]["/Contents"]
        if isinstance(orig, pikepdf.Array):
            orig.append(invoke)
        else:
            pdf.pages[0]["/Contents"] = pikepdf.Array([orig, invoke])
        pdf.save(path)
    return path


def make_09b_dense_form_xobject_letter_map_pdf(path: Path) -> Path:
    """Helper variant: Letter-sized map (612x792 pt) whose /Form XObject compressed stream > 1.6 MB.

    Tests O(1) /Form XObject stream-size map detection independently of the >1440 pt physical size guard.
    """
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((36, 42), "GIS PARCEL OVERLAY MAP - LETTER EXPORT", fontsize=11)
    raw = doc.tobytes()
    doc.close()

    # Fast deterministic high-entropy comment payload (~1.65 MB compressed after FlateDecode)
    # so compressed /Form XObject /Length exceeds the 1.5 MB O(1) map-triage threshold.
    chunks: list[bytes] = [b"0.2 w\n"]
    for i in range(400):
        x = (i * 13) % 550 + 20
        y = (i * 29) % 720 + 40
        chunks.append(f"{x} {y} m {x + 15} {y + 10} l S\n".encode("ascii"))

    # Map all 256 byte values to printable ASCII 0x21..0x7E (~6.5 bits/byte -> ~1.7 MB flated)
    alphabet = bytes(range(0x21, 0x7F))
    trans_table = bytes(alphabet[i % len(alphabet)] for i in range(256))
    raw_rand = random.Random(42).randbytes(2_100_000).translate(trans_table)
    # Wrap in valid PDF comment lines (64 bytes per line)
    comment_body = b"%" + b"\n%".join(raw_rand[i : i + 64] for i in range(0, len(raw_rand), 64)) + b"\n"
    form_bytes = b"".join(chunks) + comment_body

    with pikepdf.open(io.BytesIO(raw)) as pdf:
        xobj = pdf.make_stream(form_bytes)
        xobj["/Type"] = pikepdf.Name("/XObject")
        xobj["/Subtype"] = pikepdf.Name("/Form")
        xobj["/BBox"] = pikepdf.Array([0, 0, 612, 792])
        if "/XObject" not in pdf.pages[0].Resources:
            pdf.pages[0].Resources["/XObject"] = pikepdf.Dictionary()
        pdf.pages[0].Resources["/XObject"]["/FmGisDense"] = xobj

        invoke = pdf.make_stream(b"\nq /FmGisDense Do Q\n")
        orig = pdf.pages[0]["/Contents"]
        if isinstance(orig, pikepdf.Array):
            orig.append(invoke)
        else:
            pdf.pages[0]["/Contents"] = pikepdf.Array([orig, invoke])
        pdf.save(path)
    return path


def make_10_rotated_scans_pdf(path: Path) -> Path:
    """10. 90-degree and 180-degree pixel-rotated scans with /Rotate 0."""
    upright_lines = [
        "CHAPTER 4: CONSTITUTIONAL FRAMEWORK OF ACCESSIBLE GOVERNANCE",
        "Public entities must ensure that communications with individuals with",
        "disabilities are as effective as communications with others across all",
        "digital channels, including archived PDF bulletins and hearing packets.",
        "This scanned textbook excerpt is rendered upright first so horizontal",
        "text lines produce strong horizontal projection peaks, then rotated in",
        "pixel space while preserving PDF page dictionary /Rotate 0 metadata.",
        "Section 4.1: Evaluating Historical Photocopied Course Packets",
        "Instructors frequently upload sideways 90-degree or upside-down 180-degree",
        "photocopies scanned directly from library flatbed copiers without deskew.",
        "Automated pre-OCR orientation detection restores upright reading order",
        "prior to Gemini Vision extraction and figure bounding-box cropping.",
    ] * 2
    upright = _render_text_page_image(
        1100,
        1450,
        upright_lines,
        title="HIST 310 - SCANNED COURSE READER",
        font_size=24,
        line_spacing=46,
    )

    rot_90 = upright.rotate(-90, expand=True)
    rot_180 = upright.rotate(180)

    doc = fitz.open()
    # Page 1: 90-degree pixel-rotated scan on portrait-or-landscape page with /Rotate 0
    p1 = doc.new_page(width=792, height=612)
    p1.insert_image(p1.rect, stream=_png_bytes(rot_90))
    # Page 2: 180-degree upside-down pixel-rotated scan with /Rotate 0
    p2 = doc.new_page(width=612, height=792)
    p2.insert_image(p2.rect, stream=_png_bytes(rot_180))

    doc.save(path)
    doc.close()
    return path


def make_11_two_up_spread_scan_pdf(path: Path) -> Path:
    """11. 2-up landscape scanned textbook spread (two page columns + clear center gutter valley)."""
    w, h = 2200, 1500
    img = Image.new("RGB", (w, h), color=(250, 249, 245))
    draw = ImageDraw.Draw(img)
    title_font = _pil_font(30)
    body_font = _pil_font(22)

    # Left page (x = 90..940 -> 4%..42.7%)
    draw.text((90, 60), "112   INTRODUCTION TO URBAN ECONOMICS", fill=(15, 15, 20), font=title_font)
    draw.line([(90, 108), (940, 108)], fill=(40, 40, 45), width=2)
    left_lines = [
        "Municipal capital budgets allocate long-term investments",
        "across transportation corridors, water treatment plants,",
        "stormwater drainage systems, and public library facilities.",
        "In contrast to annual operating budgets, capital projects",
        "are commonly financed through general obligation bonds",
        "repaid over twenty to thirty fiscal years by local levies.",
        "Figure 6.2 demonstrates the historical relationship between",
        "infrastructure maintenance deferrals and repair inflation.",
        "Cities that publish accessible digital budget books report",
        "higher civic participation during council public hearings.",
        "Every line on this left page occupies the left half cleanly.",
    ] * 2
    y = 140
    for line in left_lines:
        draw.text((90, y), line, fill=(20, 20, 24), font=body_font)
        y += 54

    # Center gutter valley (x = 980..1220 -> 44.5%..55.5%): clean bright valley with subtle spine line
    draw.rectangle([975, 0, 1225, h], fill=(254, 254, 252))
    draw.line([(1100, 20), (1100, h - 20)], fill=(232, 232, 228), width=3)

    # Right page (x = 1260..2110 -> 57.3%..95.9%)
    draw.text((1260, 60), "CHAPTER 6: CAPITAL FINANCING   113", fill=(15, 15, 20), font=title_font)
    draw.line([(1260, 108), (2110, 108)], fill=(40, 40, 45), width=2)
    right_lines = [
        "Section 6.4: Evaluating Federal and State Matching Grants",
        "Intergovernmental grants substantially reduce the effective",
        "borrowing cost for mid-sized municipalities implementing",
        "accessibility upgrades across transit stops and web portals.",
        "Reviewers should note that two-up textbook scans require",
        "bilateral splitting along the center binding valley before",
        "optical character recognition so left and right columns do",
        "not merge across lines during layout analysis and reflow.",
        "Exercises: 1. Compute net present value of a $5M bond.",
        "2. Compare pay-as-you-go funding against revenue bonds.",
        "Every line on this right page occupies the right half cleanly.",
    ] * 2
    y = 140
    for line in right_lines:
        draw.text((1260, y), line, fill=(20, 20, 24), font=body_font)
        y += 54

    doc = fitz.open()
    page = doc.new_page(width=792, height=612)  # Landscape w/h = 1.294 > 1.22
    page.insert_image(page.rect, stream=_png_bytes(img))
    doc.save(path)
    doc.close()
    return path


def make_12_wide_financial_budget_14col_pdf(path: Path) -> Path:
    """12. 14-column wide financial budget + 4-page multi-page rowspan + mid-table spanning sub-headers."""
    doc = fitz.open()
    headers = FINANCIAL_BUDGET_14COL_HEADERS
    n_cols = len(headers)  # 14

    divisions = [
        ("PUBLIC SAFETY DIVISION", ["Police Patrol", "Fire Suppression", "EMS Dispatch", "Emergency Mgmt"]),
        ("INFRASTRUCTURE & PUBLIC WORKS", ["Street Paving", "Water Utility", "Stormwater", "Fleet Ops"]),
        ("COMMUNITY & LIBRARY SERVICES", ["Main Library", "Branch Libs", "Parks & Rec", "Senior Center"]),
        ("GENERAL ADMINISTRATION", ["City Clerk", "Finance Dept", "IT & ADA Web", "Human Resources"]),
    ]

    page_w, page_h = 792.0, 612.0
    left_x = 24.0
    col_widths = [96.0] + [49.8] * (n_cols - 1)  # total ~743.4 pt inside 792 pt landscape

    for p_idx, (div_title, depts) in enumerate(divisions):
        page = doc.new_page(width=page_w, height=page_h)
        page.insert_text(
            (left_x, 34),
            f"CITY OF OAKRIDGE — FY2026 ADOPTED 14-COLUMN OPERATING BUDGET (Page {p_idx + 1} of 4)",
            fontsize=11,
        )

        # Table header row
        y = 54.0
        row_h = 22.0
        x = left_x
        for col_i, h_text in enumerate(headers):
            rect = fitz.Rect(x, y, x + col_widths[col_i], y + row_h)
            page.draw_rect(rect, color=(0.2, 0.25, 0.35), fill=(0.88, 0.91, 0.96), width=0.6)
            page.insert_text((x + 3, y + 14), h_text, fontsize=6.8)
            x += col_widths[col_i]
        y += row_h

        # Mid-table spanning sub-header band across all 14 columns
        total_w = sum(col_widths)
        band = fitz.Rect(left_x, y, left_x + total_w, y + 19.0)
        page.draw_rect(band, color=(0.2, 0.25, 0.35), fill=(0.80, 0.85, 0.92), width=0.6)
        page.insert_text((left_x + 6, y + 13), f"{div_title} (Continued Multi-Page Schedule)", fontsize=7.5)
        y += 19.0

        # Draw grouped rows with visual rowspan on col 0 (2 rows per dept: Operating & Personnel)
        for d_idx, dept in enumerate(depts):
            group_h = row_h * 2
            # Left column spanning 2 rows (visual rowspan)
            span_rect = fitz.Rect(left_x, y, left_x + col_widths[0], y + group_h)
            page.draw_rect(span_rect, color=(0.35, 0.4, 0.45), fill=(0.97, 0.98, 0.99), width=0.5)
            page.insert_text((left_x + 3, y + 16), dept, fontsize=6.8)
            page.insert_text((left_x + 3, y + 28), "(2-row group)", fontsize=5.8)

            for sub_i in range(2):
                row_y = y + sub_i * row_h
                x = left_x + col_widths[0]
                base = 120 + (p_idx * 40) + (d_idx * 17) + (sub_i * 9)
                vals = [base + c * 11 for c in range(n_cols - 2)]
                total_val = sum(vals)
                row_strs = [f"${v:,}k" for v in vals] + [f"${total_val:,}k"]
                for col_i, val_str in enumerate(row_strs, start=1):
                    cell = fitz.Rect(x, row_y, x + col_widths[col_i], row_y + row_h)
                    page.draw_rect(cell, color=(0.45, 0.5, 0.55), width=0.4)
                    page.insert_text((x + 3, row_y + 14), val_str, fontsize=6.4)
                    x += col_widths[col_i]
            y += group_h

        # Add a second mid-table spanning sub-header for summary totals
        sub_band = fitz.Rect(left_x, y + 4, left_x + total_w, y + 23)
        page.draw_rect(sub_band, color=(0.2, 0.25, 0.35), fill=(0.90, 0.93, 0.97), width=0.6)
        page.insert_text((left_x + 6, y + 17), f"SUBTOTAL SUMMARY — {div_title}", fontsize=7.2)

    doc.save(path)
    doc.close()
    return path


def make_13_stem_paper_pdf(path: Path) -> Path:
    """13. STEM 2-column paper (y=mx+b, quadratic, pmatrix, inline math, footnotes, code, links)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)

    page.insert_text((50, 56), STEM_PAPER_FIXTURE_DATA["title"], fontsize=15)
    page.insert_text((50, 76), "A. Turing, E. Noether — Department of Applied Mathematics (2026)", fontsize=9.5)

    # Left column
    left_rect = fitz.Rect(50, 100, 295, 580)
    left_body = (
        "1. Linear Regression and Inline Energy Bounds\n"
        "Consider a linear affine predictor y = mx + b relating feature x to response y.\n"
        "In relativistic systems, rest energy satisfies inline math E = mc^2 where c is\n"
        "the speed of light [1].\n\n"
        "2. Quadratic Characteristic Roots\n"
        "The roots of ax^2 + bx + c = 0 are given by the nested radical:\n"
        "    x = (-b +/- sqrt(b^2 - 4ac)) / (2a)\n\n"
        "3. State Transition Matrix\n"
        "Let A = pmatrix(a_11, a_12; a_21, a_22) denote the Jacobian matrix [2].\n"
        "See full proofs on arXiv Preprint Archive and W3C MathML Core."
    )
    page.insert_textbox(left_rect, left_body, fontsize=9.5)

    # Right column: multi-line code + hyperlinks
    page.insert_text((315, 112), "4. Reference Python Implementation", fontsize=11)
    code_y = 132
    for code_line in STEM_PAPER_FIXTURE_DATA["code"].splitlines():
        page.insert_text((315, code_y), code_line, fontname="cour", fontsize=7.5)
        code_y += 13

    page.insert_text((315, 210), "5. External Standards & References", fontsize=11)
    link_y = 232
    for label, uri in STEM_PAPER_FIXTURE_DATA["hyperlinks"]:
        page.insert_text((315, link_y), label, fontsize=9.5, color=(0.05, 0.25, 0.7))
        link_rect = fitz.Rect(315, link_y - 10, 520, link_y + 3)
        page.insert_link({"kind": fitz.LINK_URI, "from": link_rect, "uri": uri})
        link_y += 22

    # Footnotes at page bottom
    page.draw_line((50, 700), (560, 700), color=(0.4, 0.4, 0.4), width=0.5)
    fn_y = 716
    for fn in STEM_PAPER_FIXTURE_DATA["footnotes"]:
        page.insert_text((50, fn_y), fn, fontsize=8.5)
        fn_y += 14

    # Page 2 continuation
    p2 = doc.new_page(width=612, height=792)
    p2.insert_text((50, 60), "6. Convergence Proof and Discussion", fontsize=13)
    p2.insert_textbox(
        fitz.Rect(50, 90, 550, 300),
        (
            "Empirical evaluation across 10,000 random 2x2 matrices confirms stability whenever "
            "the discriminant b^2 - 4ac remains non-negative. Accessible PDF/UA-1 output must "
            "preserve both spoken Formula /Alt attributes and W3C MathML markup."
        ),
        fontsize=10.5,
    )

    doc.save(path)
    doc.close()
    return path


def make_14_broken_latex_and_links_pdf(path: Path) -> Path:
    """14. Forced broken LaTeX macro fixture PDF + 3 real hyperlinks."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 68), BROKEN_LATEX_FIXTURE_DATA["title"], fontsize=16)
    page.insert_textbox(
        fitz.Rect(60, 100, 550, 220),
        (
            "This document intentionally pairs an unsupported LaTeX macro expression "
            f"({BROKEN_LATEX_FIXTURE_DATA['broken_latex']}) with three authoritative hyperlinks. "
            "Surgical Tier-1 repair must downgrade only the failing math block while "
            "preserving 100% (3/3) of hyperlinks intact."
        ),
        fontsize=11,
    )

    y = 240
    for label, uri in BROKEN_LATEX_FIXTURE_DATA["hyperlinks"]:
        page.insert_text((60, y), f"{label}: {uri}", fontsize=10.5, color=(0.05, 0.25, 0.7))
        page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(60, y - 11, 480, y + 4), "uri": uri})
        y += 26

    doc.save(path)
    doc.close()
    return path


def make_15_nested_lists_links_and_fake_list_pdf(path: Path) -> Path:
    """15. 3-level nested lists + tel: + #anchor + paragraph containing '\\n1. Not a list'."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 64), NESTED_LISTS_AND_LINKS_FIXTURE_DATA["title"], fontsize=16)

    # 3-level nested list geometry
    y = 104
    for item in NESTED_LISTS_AND_LINKS_FIXTURE_DATA["list_items"]:
        indent = int(item["indent"])
        bullet = "1." if item["ordered"] else ("-" if indent == 1 else "*")
        x = 64 + indent * 26
        page.insert_text((x, y), f"{bullet} {item['text']}", fontsize=11)
        y += 22

    # tel: link and internal #anchor link
    y += 14
    tel_uri = NESTED_LISTS_AND_LINKS_FIXTURE_DATA["tel_href"]
    page.insert_text((60, y), f"Call Campus Dispatch: {tel_uri}", fontsize=11, color=(0.05, 0.25, 0.7))
    page.insert_link({"kind": fitz.LINK_URI, "from": fitz.Rect(60, y - 11, 320, y + 4), "uri": tel_uri})

    y += 26
    page.insert_text((60, y), "Jump to Section 2 (#section-2)", fontsize=11, color=(0.05, 0.25, 0.7))
    page.insert_link({"kind": fitz.LINK_GOTO, "from": fitz.Rect(60, y - 11, 290, y + 4), "page": 0, "to": fitz.Point(60, 420)})

    # Body paragraph containing literal '\n1. Not a list...'
    y += 38
    page.insert_textbox(
        fitz.Rect(60, y, 540, y + 90),
        NESTED_LISTS_AND_LINKS_FIXTURE_DATA["paragraph_with_fake_list"],
        fontsize=11,
    )

    page.insert_text((60, 420), "Section 2: Filing Deadlines", fontsize=13)
    page.insert_text((60, 444), "All departments submit quarterly certifications to the ADA Coordinator.", fontsize=11)

    doc.save(path)
    doc.close()
    return path


def _normalize_arabic_tounicode_in_pdf(raw_pdf: bytes, out_path: Path) -> None:
    """Normalize Arabic Presentation Forms (U+FB50..U+FEFF) in ToUnicode CMaps to base U+0600..U+06FF."""
    with pikepdf.open(io.BytesIO(raw_pdf)) as pdf:
        for page in pdf.pages:
            fonts = page.Resources.get("/Font")
            if not fonts:
                continue
            for _fname, fobj in fonts.items():
                tu = fobj.get("/ToUnicode")
                if tu is None:
                    continue
                cmap_str = bytes(tu.read_bytes()).decode("latin1")
                # Fast-path skip: only touch fonts that actually map Arabic Presentation Forms
                if not re.search(r"<[Ff][BbCcDdEe][0-9A-Fa-f]{2}>", cmap_str):
                    continue

                # Rewrite only lines inside beginbfchar/beginbfrange strictly line-by-line
                out_lines: list[str] = []
                extra_bfchar: list[tuple[int, int]] = []
                changed = False
                for line in cmap_str.splitlines():
                    m2 = re.match(r"^\s*<([0-9A-Fa-f]{4})>[ \t]+<([0-9A-Fa-f]{4})>\s*$", line)
                    if m2:
                        cid, dst = int(m2.group(1), 16), int(m2.group(2), 16)
                        if 0xFB50 <= dst <= 0xFEFF:
                            norm = unicodedata.normalize("NFKC", chr(dst))
                            if len(norm) == 1 and 0x0600 <= ord(norm) <= 0x06FF:
                                out_lines.append(f"<{cid:04X}> <{ord(norm):04X}>")
                                changed = True
                                continue
                        out_lines.append(line)
                        continue

                    m3 = re.match(r"^\s*<([0-9A-Fa-f]{4})>[ \t]+<([0-9A-Fa-f]{4})>[ \t]+<([0-9A-Fa-f]{4})>\s*$", line)
                    if m3:
                        c1, c2, dst_start = int(m3.group(1), 16), int(m3.group(2), 16), int(m3.group(3), 16)
                        span = c2 - c1
                        if 0 <= span <= 512 and (0xFB50 <= dst_start <= 0xFEFF or 0xFB50 <= dst_start + span <= 0xFEFF):
                            for off in range(span + 1):
                                dst = dst_start + off
                                if 0xFB50 <= dst <= 0xFEFF:
                                    norm = unicodedata.normalize("NFKC", chr(dst))
                                    if len(norm) == 1 and 0x0600 <= ord(norm) <= 0x06FF:
                                        dst = ord(norm)
                                        changed = True
                                extra_bfchar.append((c1 + off, dst))
                            # Keep original line count intact inside bfrange (later bfchar overrides)
                            out_lines.append(line)
                            continue
                    out_lines.append(line)

                if changed:
                    if extra_bfchar:
                        chunks = []
                        for i in range(0, len(extra_bfchar), 100):
                            batch = extra_bfchar[i : i + 100]
                            chunks.append(
                                f"{len(batch)} beginbfchar\n"
                                + "\n".join(f"<{c:04X}> <{u:04X}>" for c, u in batch)
                                + "\nendbfchar"
                            )
                        rebuilt_str = "\n".join(out_lines)
                        rebuilt_str = rebuilt_str.replace("endcmap", "\n".join(chunks) + "\nendcmap", 1)
                    else:
                        rebuilt_str = "\n".join(out_lines)
                    fobj["/ToUnicode"] = pdf.make_stream((rebuilt_str + "\n").encode("ascii"))
        pdf.save(out_path)


def make_16_multilingual_pdf(path: Path) -> Path:
    """16. Multilingual PDF (Arabic RTL, Hebrew RTL, Simplified Chinese, Japanese, Cyrillic, Devanagari)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((56, 56), "Multilingual Public Accessibility Notice (6 Scripts)", fontsize=15)

    labels = [
        ("ar", "Arabic (RTL)"),
        ("he", "Hebrew (RTL)"),
        ("zh", "Simplified Chinese"),
        ("ja", "Japanese"),
        ("ru", "Cyrillic (Russian)"),
        ("hi", "Devanagari (Hindi)"),
    ]

    y = 96
    for code, label in labels:
        page.insert_text((56, y), f"{label}:", fontsize=10.5)
        y += 22
        tw = fitz.TextWriter(page.rect)
        font = _fitz_font_for_script(code)
        tw.append((72, y), MULTILINGUAL_SAMPLES[code], font=font, fontsize=13)
        tw.write_text(page)
        y += 38

    raw = doc.tobytes()
    doc.close()
    _normalize_arabic_tounicode_in_pdf(raw, path)
    return path


def make_17a_mixed_packet_65p_pdf(path: Path) -> Path:
    """17a. 65-page mixed packet (digital + scans + blank separators + diagonal watermark + bookmarks)."""
    doc = fitz.open()
    blank_pages = {10, 20, 30, 40, 50, 60}
    scan_pages = {6, 12, 18, 24, 31, 36, 42, 48, 53, 57, 61, 64}

    # Pre-build one reusable scan PNG for fast deterministic generation
    scan_img = _render_text_page_image(
        900,
        1160,
        [
            "EXHIBIT ATTACHMENT - SCANNED SIGNED RESOLUTION",
            "City Council Agenda Packet Supplemental Exhibit",
            "The undersigned Municipal Clerk certifies that the resolution",
            "attached hereto was duly adopted by majority council vote.",
            "Signed: M. Alvarez, City Clerk | Seal Affixed",
        ],
        title="SCANNED MUNICIPAL EXHIBIT",
        font_size=22,
        line_spacing=48,
    )
    scan_png = _png_bytes(scan_img)

    for pno in range(1, 66):
        page = doc.new_page(width=612, height=792)

        if pno in blank_pages:
            # Completely blank separator page (0 chars, 0 images)
            continue

        if pno == 1:
            # Sparse cover page (so recommended_preview_page should skip p1 and pick content-dense p2+)
            page.insert_text((90, 260), "CITY OF WESTBROOK", fontsize=24)
            page.insert_text((90, 305), "REGULAR COUNCIL AGENDA PACKET", fontsize=18)
            page.insert_text((90, 345), "November 18, 2026 — 65 Pages", fontsize=13)
            continue

        if pno in scan_pages:
            page.insert_image(page.rect, stream=scan_png)
            continue

        # Digital agenda/minutes page with repeated running header, footer, Bates stamp, & 45-deg watermark
        agenda_topics = [
            "Consent Calendar & Minutes Approval",
            "Water Utility Capital Bond Series B",
            "Downtown Transit Stop ADA Upgrades",
            "Stormwater Drainage Easement Award",
            "Public Library Digital Archive Policy",
            "Parks Trail Lighting Renovation",
            "Zoning Text Amendment Chapter 14",
            "Municipal Cybersecurity Audit Review",
        ]
        topic = agenda_topics[pno % len(agenda_topics)]
        page.insert_text((50, 32), "City of Westbrook — Regular Council Agenda Packet", fontsize=8.5, color=(0.4, 0.4, 0.4))
        page.insert_text((50, 96), f"Agenda Item #{pno}: {topic}", fontsize=14)
        body = (
            f"Summary for Packet Page {pno}: Staff recommends approval of Resolution 2026-{pno:03d} "
            "authorizing ADA Title II digital accessibility remediation for municipal agendas, "
            "ordinances, public notices, and budget schedules. Total estimated allocation is "
            f"${12500 + pno * 350:,} from the General Administrative Modernization Fund.\n\n"
            "Background: Under 28 CFR Part 35, public entities must ensure web content and "
            "downloadable PDF documents conform to WCAG 2.1 Level AA technical standards. "
            "Department heads reviewed the implementation timeline and confirmed readiness."
        )
        page.insert_textbox(fitz.Rect(50, 118, 560, 440), body, fontsize=11)

        # Diagonal 45-degree repeated watermark across page center
        page.insert_text(
            fitz.Point(150, 520),
            "DRAFT — DO NOT DISTRIBUTE",
            fontsize=32,
            color=(0.82, 0.82, 0.82),
            morph=(fitz.Point(150, 520), fitz.Matrix(45)),
        )

        # Repeated running footer + Bates stamp
        page.insert_text((50, 766), f"Page {pno} of 65", fontsize=8.5, color=(0.4, 0.4, 0.4))
        page.insert_text((470, 766), f"WESTBROOK-{pno:06d}", fontsize=8.5, color=(0.4, 0.4, 0.4))

    doc.set_toc(
        [
            [1, "Cover", 1],
            [1, "I. Call to Order & Consent Calendar", 2],
            [1, "II. Budget & Finance Resolutions", 15],
            [1, "III. Public Works & Exhibits", 31],
            [1, "IV. Appendices & Certifications", 51],
        ]
    )
    doc.save(path)
    doc.close()
    return path


def make_17b_oversized_packet_180p_pdf(path: Path) -> Path:
    """17b. 180-page oversized packet (triggers O(1) Red page_limit_exceeded in <200ms)."""
    doc = fitz.open()
    for pno in range(1, 181):
        page = doc.new_page(width=612, height=792)
        page.insert_text((60, 72), f"Annual Comprehensive Financial Report — Page {pno} of 180", fontsize=12)
    doc.save(path)
    doc.close()
    return path


def make_18a_interactive_acroform_pdf(path: Path) -> Path:
    """18a. Interactive AcroForm with text, checkbox, and dropdown widgets."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    page.insert_text((60, 64), "Municipal Public Records Request Form (Interactive AcroForm)", fontsize=15)

    fields = [
        ("requester_name", "Requester Full Name:", 110, fitz.PDF_WIDGET_TYPE_TEXT),
        ("requester_email", "Email Address:", 150, fitz.PDF_WIDGET_TYPE_TEXT),
        ("request_date", "Date of Request:", 190, fitz.PDF_WIDGET_TYPE_TEXT),
        ("record_description", "Description of Records:", 230, fitz.PDF_WIDGET_TYPE_TEXT),
    ]
    for name, label, y, wtype in fields:
        page.insert_text((60, y), label, fontsize=11)
        w = fitz.Widget()
        w.field_name = name
        w.field_type = wtype
        w.rect = fitz.Rect(210, y - 14, 520, y + 6)
        w.border_color = (0.3, 0.3, 0.3)
        page.add_widget(w)

    page.insert_text((60, 280), "Delivery Preference:", fontsize=11)
    cb = fitz.Widget()
    cb.field_name = "delivery_method"
    cb.field_type = fitz.PDF_WIDGET_TYPE_COMBOBOX
    cb.choice_values = ["Electronic PDF", "Accessible HTML", "Paper Mail"]
    cb.field_value = "Electronic PDF"
    cb.rect = fitz.Rect(210, 266, 420, 288)
    page.add_widget(cb)

    page.insert_text((60, 326), "I certify this request is accurate:", fontsize=11)
    chk = fitz.Widget()
    chk.field_name = "certify_checkbox"
    chk.field_type = fitz.PDF_WIDGET_TYPE_CHECKBOX
    chk.rect = fitz.Rect(250, 312, 268, 330)
    page.add_widget(chk)

    doc.save(path)
    doc.close()
    return path


def make_18b_flat_printable_form_pdf(path: Path) -> Path:
    """18b. Flat printable fill-in-the-blank form (____, ballot box, [ ], signature line; 0 AcroForm widgets)."""
    doc = fitz.open()
    page = doc.new_page(width=612, height=792)
    tw = fitz.TextWriter(page.rect)
    font = fitz.Font("cjk")

    lines = [
        ("COMMUNITY EVENT PERMIT APPLICATION (PRINTABLE FORM)", 15, 64),
        ("Please print legibly in black ink and return to City Hall Room 204.", 10.5, 92),
        ("Applicant Full Legal Name: ________________________________________", 11, 134),
        ("Organization / Affiliation: _______________________________________", 11, 168),
        ("Street Address: __________________________________________________", 11, 202),
        ("Telephone: _______________________   Email: ______________________", 11, 236),
        ("Event Category:   \u2610 Parade    \u2610 Street Fair    \u2610 Concert    \u2610 Rally", 11, 276),
        ("Required Enclosures:  [ ] Site Map   [ ] Insurance   [ ] Fee Check", 11, 312),
        ("Expected Attendance: ______________   Event Date: _________________", 11, 348),
        ("Applicant Signature: ___________________________   Date: __________", 11, 404),
    ]
    for text, size, y in lines:
        tw.append((56, y), text, font=font, fontsize=size)
    tw.write_text(page)

    doc.save(path)
    doc.close()
    return path


def make_19_powerpoint_16_9_deck_pdf(path: Path) -> Path:
    """19. PowerPoint 16:9 slide deck (960x540 pt) with repeated logo + SmartArt diagram."""
    # Reusable repeated corner logo PNG (identical bytes on every slide)
    logo = Image.new("RGB", (140, 60), color=(15, 23, 42))
    ld = ImageDraw.Draw(logo)
    ld.rectangle([6, 6, 46, 54], fill=(56, 189, 248))
    ld.text((54, 18), "A11Y", fill=(255, 255, 255), font=_pil_font(22))
    logo_png = _png_bytes(logo)

    # SmartArt workflow diagram PNG for slides 3 & 5
    diag = Image.new("RGB", (680, 220), color=(255, 255, 255))
    dd = ImageDraw.Draw(diag)
    steps = ["1. Upload PDF", "2. Smart Triage", "3. Review Studio", "4. 0-Error UA-1"]
    for i, label in enumerate(steps):
        x0 = 16 + i * 166
        dd.rounded_rectangle([x0, 55, x0 + 142, 160], radius=12, fill=(29, 78, 216), outline=(15, 23, 42), width=2)
        dd.text((x0 + 12, 95), label, fill=(255, 255, 255), font=_pil_font(16))
        if i < len(steps) - 1:
            dd.line([(x0 + 142, 108), (x0 + 166, 108)], fill=(15, 23, 42), width=3)
    diag_png = _png_bytes(diag)

    slides = [
        ("ADA Title II Compliance Roadmap 2027", ["Public Entity Accessibility Initiative", "Presented by Digital Services Office"]),
        ("Key Statutory Deadlines", ["Populations >= 50,000: April 26, 2027", "Populations < 50,000: April 24, 2028", "Standard: WCAG 2.1 Level AA + PDF/UA-1"]),
        ("Automated Remediation Architecture", ["End-to-end verification pipeline shown below:"]),
        ("Departmental Priorities", ["City Council Agenda Packets", "Annual Financial Budget Reports", "Public Permit Forms & Brochures"]),
        ("Quality Assurance Workflow", ["Human-in-the-loop Review Studio stages:"]),
        ("Next Steps & Q&A", ["Audit top 100 public downloads this month", "Contact digital-a11y@city.gov"]),
    ]

    doc = fitz.open()
    for idx, (title, bullets) in enumerate(slides, start=1):
        page = doc.new_page(width=960, height=540)  # Exact 16:9 (aspect 1.778)
        # Repeated logo in top-right corner on every slide
        page.insert_image(fitz.Rect(830, 18, 938, 64), stream=logo_png)
        page.insert_text((56, 86), title, fontsize=28, color=(15 / 255, 23 / 255, 42 / 255))
        y = 148
        for b in bullets:
            page.insert_text((72, y), f"- {b}", fontsize=18, color=(30 / 255, 41 / 255, 59 / 255))
            y += 42
        if idx in (3, 5):
            page.insert_image(fitz.Rect(140, 230, 820, 450), stream=diag_png)
        page.insert_text((880, 518), f"{idx} / {len(slides)}", fontsize=10, color=(100 / 255, 116 / 255, 139 / 255))

    doc.save(path)
    doc.close()
    return path


def make_20_figure_heavy_20_figs_pdf(path: Path) -> Path:
    """20. Figure-heavy document with 20 distinct deterministic raster figures across 10 pages."""
    doc = fitz.open()
    palette = [
        (29, 78, 216),
        (15, 118, 110),
        (180, 83, 9),
        (124, 58, 237),
        (190, 18, 60),
    ]

    fig_num = 1
    for pno in range(1, 11):
        page = doc.new_page(width=612, height=792)
        page.insert_text((54, 48), f"Annual Performance Visual Compendium — Section {pno}", fontsize=14)
        page.insert_text(
            (54, 72),
            f"This page documents two quarterly metric visualizations (Figures {fig_num} and {fig_num + 1}).",
            fontsize=10.5,
        )

        for slot in range(2):
            img = Image.new("RGB", (640, 280), color=(255, 255, 255))
            draw = ImageDraw.Draw(img)
            draw.rectangle([10, 10, 630, 270], outline=(51, 65, 85), width=2)
            base_color = palette[(fig_num - 1) % len(palette)]
            for bar_i in range(5):
                bar_h = 40 + ((fig_num * 23 + bar_i * 37) % 150)
                x0 = 60 + bar_i * 105
                draw.rectangle([x0, 240 - bar_h, x0 + 68, 240], fill=base_color)
            draw.text((28, 22), f"Figure {fig_num}: District {fig_num} Metric Trend (2026)", fill=(15, 23, 42), font=_pil_font(20))

            top_y = 95 + slot * 330
            page.insert_image(fitz.Rect(54, top_y, 558, top_y + 220), stream=_png_bytes(img))
            page.insert_text(
                (54, top_y + 242),
                f"Figure {fig_num}: Quarterly compliance score across five regional cohorts.",
                fontsize=9.5,
            )
            fig_num += 1

    doc.save(path)
    doc.close()
    return path


# ---------------------------------------------------------------------------
# Aggregate Suite Builder
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class TortureFixtures:
    """Paths to all 20 Layer-1 synthetic torture PDF categories (plus A/B sub-variants)."""

    out_dir: Path
    broken_tounicode: Path
    dirty_invisible_ocr: Path
    canva_vector_text: Path
    xfa_only_form: Path
    pdf_portfolio: Path
    user_encrypted: Path
    owner_copy_locked: Path
    corrupt_truncated: Path
    zero_page: Path
    leading_offset_pdf: Path
    ansi_d_blueprint_xobject: Path
    dense_letter_map_xobject: Path
    rotated_scans: Path
    two_up_spread_scan: Path
    wide_financial_budget_14col: Path
    stem_paper: Path
    broken_latex_and_links: Path
    nested_lists_and_links: Path
    multilingual_6_scripts: Path
    mixed_packet_65p: Path
    oversized_packet_180p: Path
    interactive_acroform: Path
    flat_printable_form: Path
    powerpoint_16_9_deck: Path
    figure_heavy_20_figs: Path

    def all_paths(self) -> dict[str, Path]:
        return {
            "01_broken_tounicode": self.broken_tounicode,
            "02_dirty_invisible_ocr": self.dirty_invisible_ocr,
            "03_canva_vector_text": self.canva_vector_text,
            "04_xfa_only_form": self.xfa_only_form,
            "05_pdf_portfolio": self.pdf_portfolio,
            "06a_user_encrypted": self.user_encrypted,
            "06b_owner_copy_locked": self.owner_copy_locked,
            "07a_corrupt_truncated": self.corrupt_truncated,
            "07b_zero_page": self.zero_page,
            "08_leading_offset_pdf": self.leading_offset_pdf,
            "09_ansi_d_blueprint_xobject": self.ansi_d_blueprint_xobject,
            "09b_dense_letter_map_xobject": self.dense_letter_map_xobject,
            "10_rotated_scans": self.rotated_scans,
            "11_two_up_spread_scan": self.two_up_spread_scan,
            "12_wide_financial_budget_14col": self.wide_financial_budget_14col,
            "13_stem_paper": self.stem_paper,
            "14_broken_latex_and_links": self.broken_latex_and_links,
            "15_nested_lists_and_links": self.nested_lists_and_links,
            "16_multilingual_6_scripts": self.multilingual_6_scripts,
            "17a_mixed_packet_65p": self.mixed_packet_65p,
            "17b_oversized_packet_180p": self.oversized_packet_180p,
            "18a_interactive_acroform": self.interactive_acroform,
            "18b_flat_printable_form": self.flat_printable_form,
            "19_powerpoint_16_9_deck": self.powerpoint_16_9_deck,
            "20_figure_heavy_20_figs": self.figure_heavy_20_figs,
        }


def build_all_torture_fixtures(out_dir: Path) -> TortureFixtures:
    """Generate all 20 Layer-1 synthetic torture PDF categories deterministically into out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    return TortureFixtures(
        out_dir=out_dir,
        broken_tounicode=make_01_broken_tounicode_pdf(out_dir / "01_broken_tounicode.pdf"),
        dirty_invisible_ocr=make_02_dirty_invisible_ocr_pdf(out_dir / "02_dirty_invisible_ocr.pdf"),
        canva_vector_text=make_03_canva_vector_outlined_text_pdf(out_dir / "03_canva_vector_text.pdf"),
        xfa_only_form=make_04_xfa_only_form_pdf(out_dir / "04_xfa_only_form.pdf"),
        pdf_portfolio=make_05_pdf_portfolio_pdf(out_dir / "05_pdf_portfolio.pdf"),
        user_encrypted=make_06a_user_encrypted_pdf(out_dir / "06a_user_encrypted.pdf"),
        owner_copy_locked=make_06b_owner_copy_locked_pdf(out_dir / "06b_owner_copy_locked.pdf"),
        corrupt_truncated=make_07a_corrupt_truncated_pdf(out_dir / "07a_corrupt_truncated.pdf"),
        zero_page=make_07b_zero_page_pdf(out_dir / "07b_zero_page.pdf"),
        leading_offset_pdf=make_08_leading_offset_pdf(out_dir / "08_leading_offset_pdf.pdf"),
        ansi_d_blueprint_xobject=make_09_ansi_d_blueprint_form_xobject_pdf(out_dir / "09_ansi_d_blueprint_xobject.pdf"),
        dense_letter_map_xobject=make_09b_dense_form_xobject_letter_map_pdf(out_dir / "09b_dense_letter_map_xobject.pdf"),
        rotated_scans=make_10_rotated_scans_pdf(out_dir / "10_rotated_scans.pdf"),
        two_up_spread_scan=make_11_two_up_spread_scan_pdf(out_dir / "11_two_up_spread_scan.pdf"),
        wide_financial_budget_14col=make_12_wide_financial_budget_14col_pdf(out_dir / "12_wide_financial_budget_14col.pdf"),
        stem_paper=make_13_stem_paper_pdf(out_dir / "13_stem_paper.pdf"),
        broken_latex_and_links=make_14_broken_latex_and_links_pdf(out_dir / "14_broken_latex_and_links.pdf"),
        nested_lists_and_links=make_15_nested_lists_links_and_fake_list_pdf(out_dir / "15_nested_lists_and_links.pdf"),
        multilingual_6_scripts=make_16_multilingual_pdf(out_dir / "16_multilingual_6_scripts.pdf"),
        mixed_packet_65p=make_17a_mixed_packet_65p_pdf(out_dir / "17a_mixed_packet_65p.pdf"),
        oversized_packet_180p=make_17b_oversized_packet_180p_pdf(out_dir / "17b_oversized_packet_180p.pdf"),
        interactive_acroform=make_18a_interactive_acroform_pdf(out_dir / "18a_interactive_acroform.pdf"),
        flat_printable_form=make_18b_flat_printable_form_pdf(out_dir / "18b_flat_printable_form.pdf"),
        powerpoint_16_9_deck=make_19_powerpoint_16_9_deck_pdf(out_dir / "19_powerpoint_16_9_deck.pdf"),
        figure_heavy_20_figs=make_20_figure_heavy_20_figs_pdf(out_dir / "20_figure_heavy_20_figs.pdf"),
    )


def verify_torture_fixtures(suite: TortureFixtures) -> None:
    """Assert structural invariants of every single generated torture fixture."""
    for name, p in suite.all_paths().items():
        assert p.is_file() and p.stat().st_size > 0, f"Missing or empty fixture: {name}"

    # 1. Broken ToUnicode CMap
    with fitz.open(suite.broken_tounicode) as d:
        t = d[0].get_text()
        assert t.count("\ufffd") >= 20, f"Expected >=20 U+FFFD chars, got {t.count(chr(0xFFFD))}"
        pua = sum(1 for c in t if 0xE000 <= ord(c) <= 0xF8FF)
        assert pua >= 20, f"Expected >=20 PUA chars, got {pua}"

    # 2. Dirty invisible Xerox OCR
    with fitz.open(suite.dirty_invisible_ocr) as d:
        assert b"3 Tr" in d[0].read_contents(), "Expected PDF render_mode=3 ('3 Tr') in content stream"
        assert len(d[0].get_images()) >= 1
        assert len(d[0].get_text().strip()) >= 100

    # 3. Canva vector-outlined text
    with fitz.open(suite.canva_vector_text) as d:
        assert len(d[0].get_text().strip()) == 0
        assert len(d[0].get_images()) == 0
        assert len(d[0].get_drawings()) >= 100

    # 4. XFA-only form
    with pikepdf.open(suite.xfa_only_form) as pdf:
        af = pdf.Root.get("/AcroForm")
        assert af is not None and "/XFA" in af and len(af.get("/Fields", [])) == 0
    with fitz.open(suite.xfa_only_form) as d:
        assert "Please wait..." in d[0].get_text()

    # 5. PDF Portfolio
    with pikepdf.open(suite.pdf_portfolio) as pdf:
        assert "/Collection" in pdf.Root

    # 6a. User-password encrypted & 6b. Owner copy-locked
    with fitz.open(suite.user_encrypted) as d:
        assert d.is_encrypted and d.needs_pass and not d.authenticate("")
    with fitz.open(suite.owner_copy_locked) as d:
        assert not d.needs_pass
        assert bool((d.metadata or {}).get("encryption"))
        assert (d.permissions & fitz.PDF_PERM_ACCESSIBILITY) == 0

    # 7a. Corrupt truncated & 7b. 0-page
    corrupt_failed = False
    try:
        with fitz.open(suite.corrupt_truncated):
            pass
    except Exception:
        corrupt_failed = True
    assert corrupt_failed, "Corrupt truncated fixture should fail fitz.open()"
    with fitz.open(suite.zero_page) as d:
        assert len(d) == 0

    # 8. ISO 32000-1 leading-offset %PDF-
    raw8 = suite.leading_offset_pdf.read_bytes()
    assert b"%PDF-" not in raw8[:512]
    assert raw8[512:520] == b"%PDF-1.7"
    with fitz.open(suite.leading_offset_pdf) as d:
        assert len(d) == 2

    # 9. 24x36 ANSI D blueprint with 15,000 vector paths inside /Form XObject
    with fitz.open(suite.ansi_d_blueprint_xobject) as d:
        r = d[0].rect
        assert abs(r.width - 1728.0) < 1 and abs(r.height - 2592.0) < 1
        xobjs = d[0].get_xobjects()
        assert any(x[1] == "FmBlueprint" for x in xobjs)
    with fitz.open(suite.dense_letter_map_xobject) as d:
        xobjs = d[0].get_xobjects()
        assert xobjs and len(d.xref_stream_raw(xobjs[0][0])) > 1_500_000

    # 10. 90 & 180 pixel-rotated scans (/Rotate 0)
    with fitz.open(suite.rotated_scans) as d:
        assert len(d) == 2
        assert d[0].rotation == 0 and d[1].rotation == 0
        assert len(d[0].get_images()) == 1 and len(d[1].get_images()) == 1

    # 11. 2-up landscape spread
    with fitz.open(suite.two_up_spread_scan) as d:
        assert d[0].rect.width / d[0].rect.height > 1.22
        assert len(d[0].get_images()) == 1 and len(d[0].get_text().strip()) == 0

    # 12. 14-column wide financial budget (4 pages)
    with fitz.open(suite.wide_financial_budget_14col) as d:
        assert len(d) == 4
        assert d[0].rect.width > d[0].rect.height
        assert "FY26 Total" in d[0].get_text()

    # 13. STEM paper
    with fitz.open(suite.stem_paper) as d:
        assert len(d) == 2
        assert "y = mx + b" in d[0].get_text()
        assert len(d[0].get_links()) == 3

    # 14. Forced broken LaTeX + 3 hyperlinks
    with fitz.open(suite.broken_latex_and_links) as d:
        assert len(d[0].get_links()) == 3
        assert r"\unknownmacro{x}" in d[0].get_text()

    # 15. 3-level nested lists + tel: + #anchor + '\n1. Not a list'
    with fitz.open(suite.nested_lists_and_links) as d:
        uris = [lk.get("uri", "") for lk in d[0].get_links()]
        assert any(u.startswith("tel:") for u in uris)
        assert any(lk.get("kind") == fitz.LINK_GOTO for lk in d[0].get_links())
        assert "1. Not a list item" in d[0].get_text()

    # 16. Multilingual 6 scripts
    with fitz.open(suite.multilingual_6_scripts) as d:
        txt = d[0].get_text()
        assert txt.count("\ufffd") == 0, "Multilingual PDF must have 0 U+FFFD chars"
        assert any("\u0600" <= c <= "\u06ff" for c in txt), "Missing Arabic script"
        assert any("\u0590" <= c <= "\u05ff" for c in txt), "Missing Hebrew script"
        assert any("\u4e00" <= c <= "\u9fff" for c in txt), "Missing CJK script"
        assert any("\u3040" <= c <= "\u30ff" for c in txt), "Missing Japanese Kana script"
        assert any("\u0400" <= c <= "\u04ff" for c in txt), "Missing Cyrillic script"
        assert any("\u0900" <= c <= "\u097f" for c in txt), "Missing Devanagari script"

    # 17a. 65-page mixed packet & 17b. 180-page oversized packet
    with fitz.open(suite.mixed_packet_65p) as d:
        assert len(d) == 65
        assert len(d.get_toc()) >= 4
        assert len(d[9].get_text().strip()) == 0 and len(d[9].get_images()) == 0  # p10 blank
        assert "DRAFT" in d[1].get_text()
    with fitz.open(suite.oversized_packet_180p) as d:
        assert len(d) == 180

    # 18a. Interactive AcroForm & 18b. Flat printable form
    with fitz.open(suite.interactive_acroform) as d:
        assert len(list(d[0].widgets())) >= 6
    with fitz.open(suite.flat_printable_form) as d:
        assert len(list(d[0].widgets())) == 0
        ft = d[0].get_text()
        assert "____" in ft and "\u2610" in ft and "Signature" in ft

    # 19. PowerPoint 16:9 slide deck
    with fitz.open(suite.powerpoint_16_9_deck) as d:
        assert len(d) == 6
        assert abs((d[0].rect.width / d[0].rect.height) - (16 / 9)) < 0.02
        assert len(d[2].get_images()) == 2  # logo + SmartArt diagram

    # 20. Figure-heavy doc (20 figures)
    with fitz.open(suite.figure_heavy_20_figs) as d:
        assert len(d) == 10
        total_imgs = sum(len(page.get_images()) for page in d)
        assert total_imgs == 20, f"Expected 20 figures, got {total_imgs}"


if __name__ == "__main__":
    if len(sys.argv) > 1:
        target = Path(sys.argv[1]).resolve()
        suite = build_all_torture_fixtures(target)
        verify_torture_fixtures(suite)
        print(f"OK: Generated and verified all {len(suite.all_paths())} torture fixtures in {target}")
    else:
        with tempfile.TemporaryDirectory(prefix="a11ypdf_torture_") as tmp:
            target = Path(tmp)
            suite = build_all_torture_fixtures(target)
            verify_torture_fixtures(suite)
            total_kb = sum(p.stat().st_size for p in suite.all_paths().values()) / 1024
            print(
                f"OK: Generated and verified all {len(suite.all_paths())} torture fixtures "
                f"({total_kb:.1f} KB total) cleanly."
            )
