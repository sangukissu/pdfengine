from __future__ import annotations

import base64
import hashlib
import io
from pathlib import Path
from urllib.parse import quote

import httpx
import pikepdf
import pymupdf as fitz
from PIL import Image

from app.schemas import AuditReport, AuditWarning, CanvasAllyCheck, VeraPdfSummary
from app.triage import TriageContext, triage_pdf_with_context
from app.verapdf_client import validate_pdf_ua1

_HEADING_STANDARD_TAGS = frozenset({"/H", "/H1", "/H2", "/H3", "/H4", "/H5", "/H6"})
_MAX_STRUCT_NODES_INSPECT = 15_000


def _with_subkey(prefix_url: str, subkey: str) -> str:
    """Appends `&subkey=<url_encoded_subkey>` (or `?subkey=...`) to a prefix-scoped R2 upload URL."""
    sep = "&" if "?" in prefix_url else "?"
    return f"{prefix_url}{sep}subkey={quote(subkey, safe='')}"


def _stream_file_sha256_and_size(pdf_path: Path) -> tuple[str, int]:
    """Stream-hashes a file in 64 KB chunks so 50 MB PDFs never double-allocate in RAM."""
    hasher = hashlib.sha256()
    total = 0
    with pdf_path.open("rb") as fh:
        while True:
            chunk = fh.read(65_536)
            if not chunk:
                break
            hasher.update(chunk)
            total += len(chunk)
    return hasher.hexdigest(), total


def _render_page_webp_bytes(
    doc: fitz.Document,
    page_num: int,
    *,
    max_edge: int = 900,
    quality: int = 80,
) -> bytes | None:
    if page_num < 1 or page_num > len(doc):
        return None
    try:
        page = doc[page_num - 1]
        pw, ph = float(page.rect.width), float(page.rect.height)
        if pw <= 0 or ph <= 0:
            return None
        scale = min(1.5, max_edge / max(pw, ph))
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        if max(img.size) > max_edge:
            img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="WEBP", quality=quality, method=4)
        return buf.getvalue()
    except Exception:
        return None


def _render_page1_thumbnail_data_uri(doc: fitz.Document, max_edge: int = 900) -> str | None:
    if len(doc) == 0:
        return None
    try:
        page = doc[0]
        pw, ph = float(page.rect.width), float(page.rect.height)
        if pw <= 0 or ph <= 0:
            return None
        scale = min(96.0 / 72.0, max_edge / max(pw, ph))
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        png_bytes = pix.tobytes("png")
        b64 = base64.b64encode(png_bytes).decode("ascii")
        return f"data:image/png;base64,{b64}"
    except Exception:
        return None


async def _upload_thumbnail_bytes(url: str, data: bytes, content_type: str = "image/webp") -> bool:
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.put(
                url,
                content=data,
                headers={"Content-Type": content_type},
            )
            resp.raise_for_status()
            return True
    except Exception:
        return False


def _struct_tree_has_heading(root: pikepdf.Dictionary) -> bool:
    """
    Bounded iterative DFS over `/StructTreeRoot` (respecting `/RoleMap`) to verify whether
    at least one heading tag (`/H`, `/H1`..`/H6`) exists in the structure tree.
    """
    struct_root = root.get("/StructTreeRoot")
    if struct_root is None or not isinstance(struct_root, pikepdf.Dictionary):
        return False

    role_map: dict[str, str] = {}
    raw_rm = struct_root.get("/RoleMap")
    if isinstance(raw_rm, pikepdf.Dictionary):
        for k, v in raw_rm.items():
            try:
                role_map[str(k)] = str(v)
            except Exception:
                continue

    stack: list[object] = []
    initial_k = struct_root.get("/K")
    if initial_k is not None:
        stack.append(initial_k)

    visited: set[tuple[int, int]] = set()
    inspected = 0

    while stack and inspected < _MAX_STRUCT_NODES_INSPECT:
        node = stack.pop()
        if isinstance(node, pikepdf.Array):
            for item in node:
                stack.append(item)
            continue
        if not isinstance(node, pikepdf.Dictionary):
            continue

        objgen = getattr(node, "objgen", (0, 0))
        if objgen != (0, 0):
            if objgen in visited:
                continue
            visited.add(objgen)

        inspected += 1
        s_tag = node.get("/S")
        if s_tag is not None:
            tag_str = str(s_tag)
            mapped = role_map.get(tag_str, tag_str)
            if tag_str in _HEADING_STANDARD_TAGS or mapped in _HEADING_STANDARD_TAGS:
                return True

        children = node.get("/K")
        if children is not None:
            stack.append(children)

    return False


def _inspect_pdf_catalog(
    pdf_path: Path,
) -> tuple[bool, bool, str | None, str | None, bool, bool]:
    """
    Returns `(is_tagged, has_display_doc_title, detected_lang, detected_title, is_form_pdf, has_heading_tag)`.
    """
    is_tagged = False
    has_display_title = False
    detected_lang: str | None = None
    detected_title: str | None = None
    is_form_pdf = False
    has_heading_tag = False

    try:
        with pikepdf.open(pdf_path) as pdf:
            root = pdf.Root
            mark_info = root.get("/MarkInfo")
            if mark_info is not None and bool(mark_info.get("/Marked", False)):
                if "/StructTreeRoot" in root:
                    is_tagged = True
                    has_heading_tag = _struct_tree_has_heading(root)
            vp = root.get("/ViewerPreferences")
            if vp is not None and bool(vp.get("/DisplayDocTitle", False)):
                has_display_title = True
            lang_obj = root.get("/Lang")
            if lang_obj is not None:
                detected_lang = str(lang_obj).strip() or None
            if "/AcroForm" in root:
                acro = root.get("/AcroForm")
                if acro is not None:
                    if "/XFA" in acro:
                        is_form_pdf = True
                    fields = acro.get("/Fields")
                    if fields is not None and len(fields) > 0:
                        is_form_pdf = True
            with pdf.open_metadata() as meta:
                t = meta.get("dc:title")
                if t:
                    detected_title = str(t).strip() or None
            if not detected_title and pdf.docinfo and "/Title" in pdf.docinfo:
                detected_title = str(pdf.docinfo["/Title"]).strip() or None
    except Exception:
        pass

    return is_tagged, has_display_title, detected_lang, detected_title, is_form_pdf, has_heading_tag


def _has_clause_failure(vp: VeraPdfSummary, prefixes: tuple[str, ...]) -> bool:
    for r in vp.failed_rules:
        for p in prefixes:
            if r.clause == p or r.clause.startswith(f"{p}."):
                return True
    return False


def _build_skipped_verapdf_warnings(ctx: TriageContext) -> list[AuditWarning]:
    mode = ctx.triage.mode
    if mode == "user_encrypted_unsupported":
        return [
            AuditWarning(
                code="ENCRYPTED_PDF",
                severity="blocker",
                title="Password-Protected PDF",
                message=(
                    "This PDF is protected by an open password. Unlock it in your PDF viewer "
                    "before auditing or remediating."
                ),
            )
        ]
    if mode == "corrupt_pdf":
        return [
            AuditWarning(
                code="CORRUPT_PDF",
                severity="blocker",
                title="Corrupt or Unreadable PDF",
                message=ctx.triage.explanation,
            )
        ]
    if mode == "empty_pdf":
        return [
            AuditWarning(
                code="EMPTY_PDF",
                severity="blocker",
                title="Empty PDF (0 Pages)",
                message=ctx.triage.explanation,
            )
        ]
    if mode == "page_limit_exceeded":
        return [
            AuditWarning(
                code="PAGE_LIMIT_EXCEEDED",
                severity="blocker",
                title=ctx.triage.headline,
                message=ctx.triage.explanation,
            )
        ]
    if mode == "map_blueprint_unsupported":
        return [
            AuditWarning(
                code="MAP_BLUEPRINT_UNSUPPORTED",
                severity="blocker",
                title=ctx.triage.headline,
                message=ctx.triage.explanation,
            )
        ]
    return [
        AuditWarning(
            code="BLOCKED_PDF",
            severity="blocker",
            title=ctx.triage.headline,
            message=ctx.triage.explanation,
        )
    ]


async def audit_pdf_file(
    pdf_path: Path,
    *,
    asset_upload_prefix_url: str | None = None,
) -> AuditReport:
    sha256, file_size = _stream_file_sha256_and_size(pdf_path)

    # 1. Zero-LLM Pre-Spend Triage Router (runs O(1) guards BEFORE veraPDF or heavy ops)
    ctx = triage_pdf_with_context(pdf_path)
    triage = ctx.triage

    # 2. Fast return for Red-Blocked PDFs where veraPDF must be skipped (corrupt/0p/>150p/encrypted/map)
    if ctx.skip_verapdf_reason is not None:
        vp = VeraPdfSummary(
            is_compliant=False,
            failed_rules_count=1,
            failed_checks=1,
            failed_rules=[],
        )
        return AuditReport(
            page_count=ctx.page_count,
            file_size_bytes=file_size,
            sha256=sha256,
            is_encrypted=ctx.is_encrypted,
            is_scanned=ctx.is_scanned,
            scanned_pages=ctx.scanned_pages,
            is_form_pdf=ctx.is_form_pdf,
            verapdf=vp,
            score_0_100=0,
            warnings=_build_skipped_verapdf_warnings(ctx),
            triage=triage,
            has_xfa=ctx.has_xfa,
            has_portfolio=ctx.has_portfolio,
            has_signatures=ctx.has_signatures,
            is_owner_restricted=ctx.is_owner_restricted,
            verapdf_skipped_reason=ctx.skip_verapdf_reason,
        )

    # 3. Inspect PDF catalog & StructTree headings
    (
        is_tagged,
        has_display_title,
        detected_lang,
        catalog_title,
        is_form_pike,
        has_heading_tag,
    ) = _inspect_pdf_catalog(pdf_path)
    detected_title = catalog_title or (ctx.fitz_title.strip() if ctx.fitz_title else None)
    is_form_pdf = ctx.is_form_pdf or is_form_pike

    # 4. Generate thumbnails (upload WebPs to R2 when asset_upload_prefix_url is supplied)
    thumb_data_uri: str | None = None
    page1_thumb_path: str | None = None
    rec_thumb_path: str | None = None
    recommended_page = max(1, min(ctx.page_count, triage.recommended_preview_page))

    if ctx.page_count > 0:
        try:
            doc = fitz.open(str(pdf_path), filetype="pdf")
            try:
                if asset_upload_prefix_url:
                    p1_bytes = _render_page_webp_bytes(doc, 1, max_edge=900)
                    if p1_bytes:
                        subkey_p1 = "pages/p001.webp"
                        if await _upload_thumbnail_bytes(
                            _with_subkey(asset_upload_prefix_url, subkey_p1), p1_bytes
                        ):
                            page1_thumb_path = subkey_p1
                    if recommended_page != 1:
                        rec_bytes = _render_page_webp_bytes(doc, recommended_page, max_edge=900)
                        if rec_bytes:
                            subkey_rec = f"pages/p{recommended_page:03d}.webp"
                            if await _upload_thumbnail_bytes(
                                _with_subkey(asset_upload_prefix_url, subkey_rec), rec_bytes
                            ):
                                rec_thumb_path = subkey_rec
                    else:
                        rec_thumb_path = page1_thumb_path
                    thumb_data_uri = None
                else:
                    thumb_data_uri = _render_page1_thumbnail_data_uri(doc, max_edge=900)
            finally:
                doc.close()
        except Exception:
            pass

    # 5. Run real veraPDF ISO 14289-1 validation
    verapdf_skipped_reason: str | None = None
    try:
        vp = await validate_pdf_ua1(pdf_path)
    except Exception as exc:
        if triage.tier == "red":
            # Red-blocked edge files (e.g. exotic Portfolio/XFA) must never crash HTTP 500
            verapdf_skipped_reason = f"verapdf_error: {str(exc)[:120]}"
            vp = VeraPdfSummary(
                is_compliant=False,
                failed_rules_count=1,
                failed_checks=1,
                failed_rules=[],
            )
        else:
            raise

    # 6. 8-Point Canvas Ally / WCAG 2.1 AA Readiness Matrix (V2 tightened checks)
    unreadable_pages = set()
    for pq in ctx.page_qualities:
        if pq.trust in ("none_scanned", "untrusted_dirty_ocr", "untrusted_mojibake", "none_vector_text"):
            unreadable_pages.add(pq.page)
    unreadable_count = len(unreadable_pages)

    c_not_scanned = unreadable_count == 0
    c_tagged = is_tagged and not _has_clause_failure(vp, ("7.1",))
    c_lang = bool(detected_lang) and not _has_clause_failure(vp, ("7.2",))
    c_title = bool(detected_title) and has_display_title and not _has_clause_failure(vp, ("6.7",))
    c_headings = (
        is_tagged
        and not _has_clause_failure(vp, ("7.4",))
        and (ctx.page_count < 3 or has_heading_tag)
    )
    c_alt_text = not _has_clause_failure(vp, ("7.3",)) and (is_tagged or ctx.image_count == 0)
    c_tables = is_tagged and not _has_clause_failure(vp, ("7.5",))
    c_fonts_and_links = (
        not _has_clause_failure(vp, ("7.18", "7.21"))
        and len(triage.mojibake_page_numbers) == 0
    )

    if c_not_scanned:
        not_scanned_detail = "All pages contain clean machine-readable text."
    else:
        parts: list[str] = []
        if ctx.scanned_pages > 0:
            parts.append(f"{ctx.scanned_pages} scanned/dirty-OCR page(s)")
        if triage.mojibake_page_numbers:
            parts.append(f"{len(triage.mojibake_page_numbers)} broken-Unicode mojibake page(s)")
        if triage.vector_text_page_numbers:
            parts.append(f"{len(triage.vector_text_page_numbers)} vector-outlined text page(s)")
        not_scanned_detail = (
            f"{unreadable_count} of {ctx.page_count} page(s) lack clean selectable text "
            f"({', '.join(parts) or 'unreadable text layer'})."
        )

    if c_title:
        title_detail = f"Document title set with DisplayDocTitle enabled: {detected_title}"
    elif detected_title and not has_display_title:
        title_detail = (
            f"Document title ({detected_title}) is present, but ViewerPreferences /DisplayDocTitle is not enabled."
        )
    else:
        title_detail = "Missing accessible document title metadata or DisplayDocTitle catalog flag."

    if c_headings:
        headings_detail = "Heading hierarchy passes structural checks."
    elif is_tagged and ctx.page_count >= 3 and not has_heading_tag:
        headings_detail = (
            f"Tagged {ctx.page_count}-page document contains no structural heading tags (H1–H6) in its StructTreeRoot."
        )
    else:
        headings_detail = "Missing structural headings or skipped heading levels (ISO 14289-1 7.4)."

    ally_checks = [
        CanvasAllyCheck(
            key="not_scanned",
            label="Selectable Text (Not Scanned Image)",
            passed=c_not_scanned,
            severity="pass" if c_not_scanned else "critical",
            detail=not_scanned_detail,
        ),
        CanvasAllyCheck(
            key="tagged",
            label="Tagged PDF Structure Tree",
            passed=c_tagged,
            severity="pass" if c_tagged else "critical",
            detail=(
                "Document contains a valid PDF/UA structure tree."
                if c_tagged
                else "Document is untagged or has untagged content outside Artifact markers (ISO 14289-1 7.1)."
            ),
        ),
        CanvasAllyCheck(
            key="language",
            label="Document Language Declared (/Lang)",
            passed=c_lang,
            severity="pass" if c_lang else "major",
            detail=(
                f"Primary language declared ({detected_lang})."
                if c_lang
                else "Missing or invalid document language metadata (/Lang) needed for screen-reader pronunciation."
            ),
        ),
        CanvasAllyCheck(
            key="title",
            label="Document Title & DisplayDocTitle",
            passed=c_title,
            severity="pass" if c_title else "major",
            detail=title_detail,
        ),
        CanvasAllyCheck(
            key="headings",
            label="Logical Heading Hierarchy (H1–H6)",
            passed=c_headings,
            severity="pass" if c_headings else "major",
            detail=headings_detail,
        ),
        CanvasAllyCheck(
            key="alt_text",
            label="Alternative Text for Images & Figures",
            passed=c_alt_text,
            severity="pass" if c_alt_text else "critical",
            detail=(
                "All figures include alternative text or are marked decorative."
                if c_alt_text
                else f"Detected {ctx.image_count} image(s) lacking valid PDF/UA alternative text or untagged graphics (ISO 14289-1 7.3)."
            ),
        ),
        CanvasAllyCheck(
            key="tables",
            label="Table Headers (<TH>) & Regular Grid",
            passed=c_tables,
            severity="pass" if c_tables else "major",
            detail=(
                "Table structures conform to PDF/UA-1."
                if c_tables
                else "Tables lack semantic header cells (<TH>) or valid row/column structure (ISO 14289-1 7.5)."
            ),
        ),
        CanvasAllyCheck(
            key="fonts_links",
            label="Unicode Font Embedding & Link Tab Order",
            passed=c_fonts_and_links,
            severity="pass" if c_fonts_and_links else "major",
            detail=(
                "Fonts embed Unicode mappings and link annotations conform."
                if c_fonts_and_links
                else "Missing or broken Unicode font mappings (7.21) or invalid link/annotation tab order (7.18)."
            ),
        ),
    ]

    passed_count = sum(1 for c in ally_checks if c.passed)
    if vp.is_compliant and vp.failed_checks == 0 and passed_count == 8:
        score = 100
        if triage.tier != "red":
            triage = triage.model_copy(
                update={
                    "tier": "green",
                    "mode": "already_compliant",
                    "headline": "Already PDF/UA-1 & WCAG 2.1 AA Compliant",
                    "explanation": (
                        "This PDF passed ISO 14289-1 (PDF/UA-1) with 0 errors and all 8 accessibility checks. "
                        "No remediation is needed, though you can still convert it to WCAG 2.1 AA HTML if desired."
                    ),
                }
            )
    else:
        ally_pct = (passed_count / 8.0) * 60.0
        total_vp = vp.passed_checks + vp.failed_checks
        vp_pct = ((vp.passed_checks / total_vp) * 40.0) if total_vp > 0 else 0.0
        score = min(98, max(0, int(round(ally_pct + vp_pct))))
        if not is_tagged:
            score = min(score, 35)
        if ctx.is_scanned or triage.tier == "red":
            score = min(score, 15)

    # 7. Structured Warnings (preserving existing V1 codes + adding V2 real-world warnings)
    warnings: list[AuditWarning] = []
    if ctx.has_xfa and triage.tier == "red":
        warnings.append(
            AuditWarning(
                code="XFA_FORM",
                severity="blocker",
                title="Dynamic XFA Form Not Supported",
                message=triage.explanation,
            )
        )
    elif ctx.has_xfa:
        warnings.append(
            AuditWarning(
                code="HYBRID_XFA_FORM",
                severity="warning",
                title="Hybrid XFA + AcroForm Detected",
                message=(
                    "This form contains static XFA metadata alongside standard AcroForm fields. "
                    "Remediation strips XFA and rebuilds a reflowed, keyboard-fillable PDF/UA-1 form "
                    "plus an accessible script-free HTML5 web form."
                ),
            )
        )
    if ctx.has_portfolio:
        warnings.append(
            AuditWarning(
                code="PORTFOLIO_PDF",
                severity="blocker",
                title="PDF Portfolio Package Not Supported",
                message=triage.explanation,
            )
        )
    if is_form_pdf and triage.tier != "red":
        warnings.append(
            AuditWarning(
                code="INTERACTIVE_FORM",
                severity="warning",
                title="Interactive Fillable Form Detected",
                message=(
                    "This PDF contains fillable AcroForm fields. Remediation rebuilds a reflowed, "
                    "keyboard-fillable PDF/UA-1 form with tagged <Form> controls plus a script-free "
                    "WCAG 2.1 AA HTML5 web form (do not use reflowed copies where statutory filing rules lock exact form geometry)."
                ),
            )
        )
    elif triage.is_flat_form:
        warnings.append(
            AuditWarning(
                code="FLAT_FORM",
                severity="warning",
                title="Flat Printable Form Detected",
                message=(
                    f"Detected approximately {triage.form_field_count_estimate} fill-in-the-blank/checkbox fields. "
                    "Remediation rebuilds a reflowed, keyboard-fillable PDF/UA-1 form plus an accessible HTML5 web form."
                ),
            )
        )
    if ctx.scanned_pages >= 1:
        warnings.append(
            AuditWarning(
                code="SCANNED_PDF",
                severity="info" if ctx.is_scanned else "warning",
                title=(
                    "Scanned / Image-Only PDF Detected"
                    if ctx.is_scanned
                    else "Scanned Pages Detected in Mixed Document"
                ),
                message=(
                    f"{ctx.scanned_pages} of {ctx.page_count} page(s) have no trustworthy text layer. "
                    "Vision OCR extracts text, tables, math, and informational diagrams to rebuild a clean, "
                    "high-contrast PDF/UA-1 document and WCAG 2.1 AA web page (excluding decorative letterheads, "
                    "stamps, and wet signatures). Keep your original scan archived if wet signatures or visual "
                    "stamps are required for official or legal filing."
                ),
            )
        )
    if triage.mojibake_page_numbers:
        warnings.append(
            AuditWarning(
                code="MOJIBAKE_TEXT",
                severity="warning",
                title="Broken Unicode Font Mapping (Mojibake) Detected",
                message=(
                    f"{len(triage.mojibake_page_numbers)} page(s) extract garbled Unicode/PUA characters. "
                    "The corrupted text layer will be discarded and re-read via Vision OCR."
                ),
            )
        )
    if triage.vector_text_page_numbers:
        warnings.append(
            AuditWarning(
                code="VECTOR_OUTLINED_TEXT",
                severity="warning",
                title="Vector-Outlined Text / Graphic Layout Detected",
                message=(
                    f"{len(triage.vector_text_page_numbers)} page(s) draw text as vector paths rather than selectable text. "
                    "Remediation produces a clean reflowable accessible layout."
                ),
            )
        )
    if ctx.is_owner_restricted:
        warnings.append(
            AuditWarning(
                code="OWNER_RESTRICTED",
                severity="warning",
                title="Owner Copy/Accessibility Restriction",
                message=(
                    "This PDF restricts text extraction or accessibility access via an owner password. "
                    "You must confirm authorization to remediate before proceeding."
                ),
            )
        )
    if ctx.has_signatures:
        warnings.append(
            AuditWarning(
                code="SIGNED_PDF",
                severity="warning",
                title="Digital Signature(s) Detected",
                message=(
                    "Cryptographic digital signatures cannot be preserved across an accessible PDF/UA-1 rebuild."
                ),
            )
        )
    if ctx.page_count > triage.max_pages_per_job:
        warnings.append(
            AuditWarning(
                code="LARGE_PACKET",
                severity="warning",
                title=f"Large {ctx.page_count}-Page Packet",
                message=(
                    f"Select a page range of up to {triage.max_pages_per_job} pages per job or split into parts."
                ),
            )
        )
    if triage.max_table_cols_estimate >= 6:
        warnings.append(
            AuditWarning(
                code="WIDE_TABLE",
                severity="info",
                title=f"Wide Table (~{triage.max_table_cols_estimate} Columns) Detected",
                message=(
                    "Wide tables will automatically render in landscape orientation in PDF/UA-1 and as responsive HTML tables."
                ),
            )
        )

    return AuditReport(
        page_count=ctx.page_count,
        file_size_bytes=file_size,
        sha256=sha256,
        is_encrypted=False,
        is_scanned=ctx.is_scanned,
        scanned_pages=ctx.scanned_pages,
        is_form_pdf=is_form_pdf,
        is_tagged=is_tagged,
        has_title=bool(detected_title),
        has_lang=bool(detected_lang),
        detected_title=detected_title,
        detected_lang=detected_lang,
        image_count=ctx.image_count,
        score_0_100=score,
        verapdf=vp,
        canvas_ally_checks=ally_checks,
        warnings=warnings,
        page1_thumbnail_data_uri=thumb_data_uri,
        triage=triage,
        has_xfa=ctx.has_xfa,
        has_portfolio=ctx.has_portfolio,
        has_signatures=ctx.has_signatures,
        is_owner_restricted=ctx.is_owner_restricted,
        verapdf_skipped_reason=verapdf_skipped_reason,
        page1_thumbnail_path=page1_thumb_path,
        recommended_preview_thumbnail_path=rec_thumb_path,
    )
