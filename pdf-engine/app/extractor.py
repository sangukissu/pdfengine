from __future__ import annotations

import asyncio
import re
from collections import Counter
from pathlib import Path
from typing import Any

import httpx
import pymupdf as fitz
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.auditor import _with_subkey
from app.column_layout import (
    COLUMN_INVERSION_THRESHOLD,
    ColumnLayout,
    compute_column_inversion_rate,
    detect_native_column_zones,
    sort_page_dict_blocks_by_columns,
)
from app.config import settings
from app.math_speech import canonicalize_latex, ensure_clear_math_speech
from app.normalizer import (
    UNICODE_WORD_RE,
    _convert_form_prompt_tables,
    compute_numeric_hallucinations,
    compute_numeric_recall,
    compute_word_recall,
    extract_plain_text_from_blocks,
    normalize_ast,
    sanitize_lang,
)
from app.preprocess import (
    FIGURE_CROP_MAX_EDGE_PX,
    GIANT_FIGURE_AREA_GUARD,
    VISION_MAX_EDGE_PX,
    apply_rotation_cw,
    crop_figures_from_image,
    deduplicate_repeated_logos_and_stamps,
    detect_and_split_two_up,
    detect_sideways_rotation_cw,
    encode_review_webp,
    encode_vision_png,
    is_giant_figure_bbox,
    mark_non_informational_figures_decorative,
    render_page_image,
    split_image_horizontally_clean,
)
from app.schemas import (
    Block,
    BookmarkItem,
    CodeBlock,
    DocumentAST,
    FigureBlock,
    FigureKind,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    MathBlock,
    PageMeta,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)
from app.metering import record_gemini_failure, record_gemini_usage
from app.fidelity import NUMERIC_RECALL_THRESHOLD, flag_flattened_grids, flag_math_pages, recount_fidelity
from app.form_coverage import flag_field_gaps, printed_prompts, qualify_symbol_fields, recover_printed_fields
from app.passage_fidelity import check_passages
from app.handouts import check_panels, numbered_panels
from app.ruled_tables import restore_tables
from app.printed_rows import printed_rows
from app.math_layout import extract_math_page_blocks
from app.source_layout import add_plot_crops, check_layout, recover_vector_plot_figures
from app.native_inputs import recover_native_inputs
from app.boxed_prompts import recover_boxed_prompts
from app.printed_choices import recover_printed_choices
from app.scan_readback import ScanReadback
from app.retry_quality import confirmed_prefix, retains_structure
from app.source_layer import (
    _to_block,
    add_source_fields,
    drop_stripped_page_artifacts,
    enrich_extracted_fields_from_widgets,
    native_form_fields,
    prepare_page_widgets_in_memory,
    reconcile_page_links,
    restore_form_number,
    restore_list_labels,
)
from app.stitching import stitch_cross_page_blocks as _stitch_cross_page_blocks
from app.style_transfer import apply_native_styles, detect_document_style, native_word_styles
from app.text_quality import (
    analyze_page_text_quality,
    strip_repeated_headers_footers_and_watermarks,
)
from app.triage import _count_flat_form_fields, _estimate_page_table_columns

STREAM_BATCH_SIZE = 5
GEMINI_TIMEOUT_SECONDS = 60.0
GEMINI_MAX_OUTPUT_TOKENS = 16384
# Halves -> quarters -> eighths. Shorter strips give Gemini less verbatim text to "recite".
RECITATION_MAX_DEPTH = 3
_CONTENTS_HEADING_RE = re.compile(r"^(?:table\s+of\s+)?contents$", re.IGNORECASE)

_FLAT_FIELD_LINE_RE = re.compile(
    r"^\s*([A-Za-z][A-Za-z0-9 /\-#()]{1,60}?)\s*[:.]?\s*(?:_{4,}|\[ ?\]|[☐□])\s*(.*)$"
)


# ==============================================================================
# Flat Gemini Structured Output Schema (v2: inline math, footnotes, nested lists, forms, rotation)
# ==============================================================================


class RawTextRun(BaseModel):
    text: str = ""
    bold: bool = False
    italic: bool = False
    code: bool = False
    href: str | None = None
    sup: bool = False
    sub: bool = False
    math_latex: str | None = None
    math_spoken: str | None = None
    footnote_text: str | None = None
    lang: str | None = None


class RawListItem(BaseModel):
    indent: int = 0
    ordered: bool | None = None
    runs: list[RawTextRun] = Field(default_factory=list)


class RawTableCell(BaseModel):
    text: str = ""
    colspan: int = 1
    rowspan: int = 1
    is_header: bool = False
    header_scope: str = "none"


class RawPageBlock(BaseModel):
    type: str  # heading | paragraph | list | table | figure | math | quote | code | form_field
    level: int | None = None
    text: str | None = None
    runs: list[RawTextRun] = Field(default_factory=list)
    ordered: bool = False
    items: list[RawListItem] = Field(default_factory=list)
    legacy_items: list[list[RawTextRun]] = Field(default_factory=list)
    caption: str | None = None
    summary: str | None = None
    header_rows: int = 1
    has_row_headers: bool = False
    rows: list[list[RawTableCell]] = Field(default_factory=list)
    bbox: list[float] | None = None  # [ymin, xmin, ymax, xmax] in 0..1000
    alt_text: str | None = None
    figure_kind: str | None = None  # chart | diagram | photo | map | logo | seal_stamp | signature | letterhead | decorative
    is_decorative: bool = False
    latex: str | None = None
    spoken_alt: str | None = None
    language: str | None = None
    code: str | None = None
    # Form field properties
    field_name: str | None = None
    label: str | None = None
    field_type: str | None = None
    required: bool = False
    options: list[str] = Field(default_factory=list)
    section: str | None = None
    help_text: str | None = None


class RawPageExtraction(BaseModel):
    detected_title: str | None = None
    detected_lang: str | None = None
    detected_rotation: int = 0  # 0, 90, 180, or 270 clockwise correction needed
    blocks: list[RawPageBlock] = Field(default_factory=list)


EXTRACTION_SYSTEM_PROMPT = """You are an expert PDF/UA-1 & WCAG 2.1 AA document accessibility extraction engine.
Convert the given PDF page image (and native text/links when provided) into a strictly structured JSON representation preserving 100% of content in true human reading order (e.g., left column top-to-bottom, then right column top-to-bottom).

CRITICAL RULES:
1. NEVER drop or summarize ANY paragraph, bullet, footnote, table cell, number, currency value, or sentence. Preserve every word and number verbatim.
2. When native PDF text & hyperlinks are supplied, match exact spellings, numbers, emails, phone numbers, and URLs from native text while using the image for layout, columns, heading levels, tables, figures, and math.
3. Ignore purely decorative running headers/footers, page numbers, Bates stamps, diagonal watermarks, decorative ASCII divider lines (e.g. `********`), scanner border lines, and recurring corner publisher/archive watermarks or stamps (e.g. ERIC, JSTOR, ProQuest, library stamps in top/bottom corners).
4. Headings: use `type: "heading"` with `level` 1..6 matching logical hierarchy. Never place footnotes inside headings.
5. Tables: use `type: "table"` with accurate `header_rows`, `has_row_headers`, optional `summary`, and `rows` of cells. Use compact JSON for each ordinary cell, e.g. {"text":"42"} or {"text":""}. Omit all default properties. Include colspan and rowspan only for spans greater than 1. For header cells include is_header=true and header_scope ("col"|"row"|"both"). `header_rows` counts only the top rows whose cells are column titles, labels naming the values below them ("Name", "Amount", or years over figures). When the first row holds data like the rows under it (a person and their organisation, a label and its value), set `header_rows: 0` and mark none of its cells `is_header`: never promote a data row to titles. A table with `header_rows: 0` gets `has_row_headers: true` when its first column names what each row is about (a label, term, person, item or date), e.g. key-value sheets like TITLE / INSTITUTION / PUB DATE / ABSTRACT. Preserve every row, column, and numeric value.
6. Figures / Charts / Diagrams / Photos: use `type: "figure"`, ALWAYS set `figure_kind` to one of `"chart"`, `"diagram"`, `"photo"`, `"map"`, `"logo"`, `"seal_stamp"`, `"signature"`, `"letterhead"`, or `"decorative"`, return a STRICTLY tight normalized `bbox: [ymin, xmin, ymax, xmax]` (0-1000 scale) tightly framing ONLY the artwork/chart without slicing into surrounding paragraphs or printed names, and write concise informative `alt_text` describing actual data/visuals (never start with "Image of"). Only `"chart"`, `"diagram"`, `"photo"`, and `"map"` are informational figures (`is_decorative: false`). University/company/agency logos and emblems (`figure_kind: "logo"`), circular or rubber seals/crests/stamps (`figure_kind: "seal_stamp"`), handwritten/wet ink signatures (`figure_kind: "signature"`), letterhead banners (`figure_kind: "letterhead"`), and flourishes/rules/scanner borders (`figure_kind: "decorative"`) MUST have `is_decorative: true` (or simply be omitted while transcribing any text near them). CRITICAL: ALWAYS transcribe 100% of letterhead text (institution name, department, address, phone, fax, gram, email, reference numbers, and dates) and printed signatory names/titles as real text blocks (`heading` / `paragraph`) — NEVER leave letterhead contact details inside a `figure` block and NEVER wrap a scanned document, letter, certificate, notice, form, table, or screenshot containing readable text inside a `figure` block (WCAG 1.4.5 Images of Text violation).
7. Math Equations: use `type: "math"` for display equations (with `latex` AND natural spoken `spoken_alt`), or `math_latex` + `math_spoken` on a `TextRun` for inline equations.
8. Footnotes: attach `footnote_text` to the exact `TextRun` where the footnote reference appears.
9. Lists: use `type: "list"` with `ordered: true/false` and `items` of `{ indent: 0..4, ordered: true/false/null, runs: [...] }`.
10. Forms: keep inline fill-in-the-blank underscores (`______`) that sit mid-sentence inside their paragraph text (e.g. `for the ______ District of ______`, `My fees are $ ______ for travel and $ ______ for services, for a total of $ ______.`, `I received this subpoena for (name of individual and title, if any) ______ on (date) ______.`, `representing (name of party) ______, who issues`). NEVER chop a sentence containing `$ ______` or mid-sentence blanks into separate `form_field` blocks, and NEVER invent synthetic field labels (such as `travel fees`, `amount`, `continued`) that are not printed verbatim on the page! For standalone form lines, boxes, checkboxes (`☐`/`□`), or signature lines, emit `type: "form_field"` using ONLY the verbatim printed prompt as `label`; when a checkbox statement has blank lines directly underneath it, emit the checkbox `form_field` followed by ONE `textarea` `form_field` (never split consecutive blank lines under one prompt into two fields). Never emit `form_field` blocks for viewer action buttons (Print, Save As, Reset, Attach, Clear).
11. Links: preserve `http://`, `https://`, `mailto:`, `tel:`, and `#anchor` links as `href` ONLY on the exact link/email/URL `TextRun` (split into its own run; never wrap a surrounding paragraph or address block in `href`). Only emit an `href` when it appears in `NATIVE HYPERLINKS ON PAGE` or the exact URL/email/phone is visibly written in the text; never guess or invent URLs for underlined or colored phrases that have no listed hyperlink.
12. Set `detected_rotation` to `0` if upright, or `90`/`180`/`270` if the page image itself is rotated and needs clockwise rotation to be upright.
13. Populate `detected_title` and BCP-47 `detected_lang` (e.g., "en", "es", "fr", "zh", "ar", "he", "ja", "hi").
14. Line breaks: inside a paragraph, list item, quote or table cell, put `\\n` in the text only where the source starts a new line on purpose: postal addresses, signature and contact blocks, poem or song lines, a letter's date and recipient lines. Where a line simply wrapped at the edge of its column, join it to the next with a space.
15. Language of Parts (WCAG 3.1.2): whenever a phrase, quote, or passage is written in a different language than the document's primary `detected_lang` (e.g., Spanish, French, German, Latin, Arabic, Chinese inside an English document), put it in its own `TextRun` with its BCP-47 `lang` code set (e.g. `"es"`, `"fr"`, `"la"`, `"ar"`, `"zh"`).
"""


_VALID_FIGURE_KINDS: frozenset[str] = frozenset(
    {"chart", "diagram", "photo", "map", "logo", "seal_stamp", "signature", "letterhead", "decorative"}
)
_FIGURE_KIND_ALIASES: dict[str, FigureKind] = {
    "graph": "chart",
    "plot": "chart",
    "bar_chart": "chart",
    "line_chart": "chart",
    "pie_chart": "chart",
    "illustration": "diagram",
    "schematic": "diagram",
    "flowchart": "diagram",
    "figure": "diagram",
    "photograph": "photo",
    "picture": "photo",
    "emblem": "logo",
    "crest": "seal_stamp",
    "insignia": "seal_stamp",
    "seal": "seal_stamp",
    "stamp": "seal_stamp",
    "autograph": "signature",
    "wet_signature": "signature",
    "handwritten_signature": "signature",
    "header": "letterhead",
    "banner": "letterhead",
    "letterhead_banner": "letterhead",
}
_INFORMATIONAL_ALT_HINTS_RE = re.compile(
    r"\b(?:chart|graph|plot|histogram|diagram|flowchart|schematic|circuit|architecture|workflow|map|photograph\s+of|photo\s+of)\b",
    re.IGNORECASE,
)
_SIGNATURE_ALT_RE = re.compile(
    r"\b(?:handwritten\s+signature|wet\s+signature|signature\s+of\b|autograph\s+of\b|signed\s+by\b)",
    re.IGNORECASE,
)
_LETTERHEAD_ALT_RE = re.compile(
    r"\b(?:letterhead|contact\s+header|header\s+banner)\b",
    re.IGNORECASE,
)
_SEAL_ALT_RE = re.compile(
    r"\b(?:official\s+seal|university\s+seal|college\s+seal|circular\s+seal|rubber\s+stamp|embossed\s+seal|seal\s+of\b|stamp\s+of\b|crest|emblem|insignia)\b",
    re.IGNORECASE,
)
_SCANNED_LOGO_ALT_RE = re.compile(
    r"\b(?:official\s+logo|university\s+logo|college\s+logo|institution\s+logo|logo\s+depicting|logo\s+and\s+contact|\blogo$)",
    re.IGNORECASE,
)


def _normalize_figure_kind(raw_kind: str | None) -> FigureKind | None:
    if not raw_kind:
        return None
    k = re.sub(r"[\s\-]+", "_", raw_kind.strip().lower())
    if k in _VALID_FIGURE_KINDS:
        return k  # type: ignore[return-value]
    return _FIGURE_KIND_ALIASES.get(k)


def _backfill_scanned_correspondence_figure_kinds(blocks: list[Block], *, is_scanned_page: bool) -> None:
    """
    Post-OCR safeguard (called ONLY after `_has_giant_unocred_figure` has completed):
    if Gemini omitted `figure_kind` (or mis-set it) on an unmistakable normal-sized (<35% page area)
    handwritten signature, letterhead header, circular seal/emblem, or institutional logo on a scanned page,
    assigns the deterministic `figure_kind` so `mark_non_informational_figures_decorative` filters it cleanly.
    """
    for blk in blocks:
        if not isinstance(blk, FigureBlock):
            continue
        if is_giant_figure_bbox(blk.bbox, GIANT_FIGURE_AREA_GUARD):
            continue
        desc = f"{blk.alt_text or ''} {blk.caption or ''}".strip()
        if not desc or _INFORMATIONAL_ALT_HINTS_RE.search(desc):
            continue
        if blk.figure_kind in (None, "photo", "diagram"):
            if _SIGNATURE_ALT_RE.search(desc):
                blk.figure_kind = "signature"
            elif _LETTERHEAD_ALT_RE.search(desc):
                blk.figure_kind = "letterhead"
            elif is_scanned_page and _SEAL_ALT_RE.search(desc):
                blk.figure_kind = "seal_stamp"
            elif is_scanned_page and _SCANNED_LOGO_ALT_RE.search(desc):
                blk.figure_kind = "logo"


def _convert_raw_runs(raw_runs: list[RawTextRun]) -> list[TextRun]:
    out: list[TextRun] = []
    for r in raw_runs:
        if not r.text and not r.math_latex and not r.footnote_text:
            continue
        math_latex = canonicalize_latex(r.math_latex or "") or None
        math_spoken = ensure_clear_math_speech(math_latex, r.math_spoken) if math_latex else r.math_spoken
        out.append(
            TextRun(
                text=r.text or "",
                bold=r.bold,
                italic=r.italic,
                code=r.code,
                href=r.href,
                sup=r.sup,
                sub=r.sub,
                math_latex=math_latex,
                math_spoken=math_spoken,
                footnote_text=r.footnote_text,
                lang=r.lang,
            )
        )
    return out


def _convert_raw_blocks(
    page_num: int, raw_blocks: list[RawPageBlock], id_prefix: str = "", *,
    native_text: str | None = None, incomplete_reads: dict[int, int] | None = None,
) -> list[Block]:
    out: list[Block] = []
    fields = [b for b in raw_blocks if b.type.strip().lower() == "form_field"]
    # Some readings put the printed label in help_text. Never promote model advice.
    captions = printed_prompts(native_text, [
        " ".join((b.label or b.text or "".join(r.text or "" for r in b.runs) or b.help_text or "").split())
        for b in fields
    ])
    valid_scopes = {"col", "row", "both", "none"}
    valid_field_types = {
        "text", "textarea", "checkbox", "radio", "select",
        "date", "signature", "email", "tel", "number",
    }

    _type_aliases = {
        "text": "paragraph",
        "body": "paragraph",
        "p": "paragraph",
        "bullet_list": "list",
        "unordered_list": "list",
        "ordered_list": "list",
        "title": "heading",
        "subtitle": "heading",
        "header": "heading",
        "image": "figure",
        "diagram": "figure",
        "chart": "figure",
        "illustration": "figure",
        "formula": "math",
        "equation": "math",
        "blockquote": "quote",
    }

    for idx, rb in enumerate(raw_blocks):
        bid = f"p{page_num}-{id_prefix}b{idx + 1}"
        raw_btype = (rb.type or "").strip().lower()
        btype = _type_aliases.get(raw_btype, raw_btype)

        if btype == "heading":
            txt = (rb.text or "").strip() or "".join(r.text for r in rb.runs).strip()
            if txt:
                lvl = max(1, min(6, rb.level or 2))
                out.append(HeadingBlock(id=bid, page=page_num, level=lvl, text=txt))

        elif btype == "paragraph":
            runs = _convert_raw_runs(rb.runs)
            if not runs and rb.text:
                runs = [TextRun(text=rb.text)]
            if runs:
                out.append(ParagraphBlock(id=bid, page=page_num, runs=runs))

        elif btype == "list":
            items: list[ListItem] = []
            for raw_item in rb.items:
                runs = _convert_raw_runs(raw_item.runs)
                if runs:
                    items.append(
                        ListItem(
                            indent=max(0, min(4, raw_item.indent)),
                            ordered=raw_item.ordered,
                            runs=runs,
                        )
                    )
            if not items and rb.legacy_items:
                for leg in rb.legacy_items:
                    runs = _convert_raw_runs(leg)
                    if runs:
                        items.append(ListItem(indent=0, ordered=None, runs=runs))
            if items:
                out.append(ListBlock(id=bid, page=page_num, ordered=rb.ordered, items=items))

        elif btype == "table":
            rows = [
                [
                    TableCell(
                        text=c.text or "",
                        colspan=max(1, min(20, c.colspan or 1)),
                        rowspan=max(1, min(20, c.rowspan or 1)),
                        is_header=bool(c.is_header),
                        header_scope=c.header_scope if c.header_scope in valid_scopes else "none",  # type: ignore[arg-type]
                    )
                    for c in row
                ]
                for row in rb.rows
                if row
            ]
            if rows:
                out.append(
                    TableBlock(
                        id=bid,
                        page=page_num,
                        caption=rb.caption,
                        summary=rb.summary,
                        header_rows=max(0, min(5, rb.header_rows)),
                        has_row_headers=rb.has_row_headers,
                        rows=rows,
                    )
                )

        elif btype == "figure":
            out.append(
                FigureBlock(
                    id=bid,
                    page=page_num,
                    bbox=rb.bbox if rb.bbox and len(rb.bbox) == 4 else None,
                    alt_text=(rb.alt_text or "").strip(),
                    caption=rb.caption,
                    figure_kind=_normalize_figure_kind(rb.figure_kind),
                    is_decorative=rb.is_decorative,
                )
            )

        elif btype == "math":
            latex = canonicalize_latex(rb.latex or rb.text or "")
            spoken = ensure_clear_math_speech(latex, rb.spoken_alt) if latex else (rb.spoken_alt or "").strip()
            if latex or spoken:
                out.append(
                    MathBlock(
                        id=bid,
                        page=page_num,
                        latex=latex or spoken,
                        spoken_alt=spoken,
                        display=True,
                    )
                )

        elif btype == "quote":
            runs = _convert_raw_runs(rb.runs)
            if not runs and rb.text:
                runs = [TextRun(text=rb.text)]
            if runs:
                out.append(QuoteBlock(id=bid, page=page_num, runs=runs))

        elif btype == "code":
            code_txt = rb.code or rb.text or ""
            if code_txt.strip():
                out.append(CodeBlock(id=bid, page=page_num, language=rb.language, code=code_txt))

        elif btype == "form_field":
            runs_txt = "".join((r.text or "") for r in rb.runs).strip()
            opts_clean = [o.strip() for o in rb.options if o and o.strip()]
            label = (
                rb.label
                or rb.text
                or runs_txt
                or (opts_clean[0] if len(opts_clean) == 1 else "")
                or rb.field_name
                or ""
            ).strip()
            hint = " ".join((rb.help_text or "").split())
            from_hint = not label and hint in captions
            if from_hint:
                label = hint
            if not label and incomplete_reads is not None:
                # A retry can cover the same inputs. Count once and check after reconciliation.
                incomplete_reads[page_num] = max(incomplete_reads.get(page_num, 0), len(fields))
            if label:
                ft = (rb.field_type or "text").strip().lower()
                if ft not in valid_field_types:
                    ft = "text"
                fname = (rb.field_name or re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")) or bid
                out.append(
                    FormFieldBlock(
                        id=bid,
                        page=page_num,
                        field_name=bid if from_hint else fname,
                        label=label,
                        field_type=ft,  # type: ignore[arg-type]
                        required=rb.required,
                        options=opts_clean,
                        section=rb.section,
                        help_text=None if from_hint else rb.help_text,
                    )
                )

    return out


def _extract_native_form_fields(page: fitz.Page, page_num: int, start_idx: int) -> list[FormFieldBlock]:
    """The page's own AcroForm fields as blocks to draw (see `app.source_layer`)."""
    try:
        return native_form_fields(page, page_num, start_idx)
    except Exception as exc:  # a broken widget never costs the page
        print(f"[extractor] native form fields skipped on page {page_num}: {exc}")
        return []


def _restore_from_text_layer(
    blocks: list[Block],
    native_text: str,
    pnum: int,
    first_page: bool,
    stripped_artifacts: list[str] | None = None,
) -> None:
    """Margin artifacts stripped, typed list labels and the form number copied back from a trusted text layer."""
    try:
        if stripped_artifacts:
            blocks[:] = drop_stripped_page_artifacts(blocks, stripped_artifacts, is_first_page=first_page)
        restore_list_labels(blocks, native_text)
        if first_page:
            restore_form_number(blocks, native_text, pnum)
    except Exception as exc:  # never a reason to lose the page
        print(f"[extractor] text-layer restore skipped on page {pnum}: {exc}")


def _extract_flat_form_fields_from_text(text: str, page_num: int, start_idx: int) -> list[FormFieldBlock]:
    """Heuristic extractor for printable flat forms (`____`, `[ ]`, `☐`, `Signature:`) in offline mode."""
    hits, has_sig = _count_flat_form_fields(text)
    if hits < 4 and not (hits >= 3 and has_sig):
        return []
    fields: list[FormFieldBlock] = []
    idx = start_idx
    seen_names: set[str] = set()
    for line in text.splitlines():
        m = _FLAT_FIELD_LINE_RE.match(line)
        if not m:
            continue
        label = m.group(1).strip()
        if not label or len(label) < 2:
            continue
        lower = label.lower()
        if "signature" in lower:
            ftype = "signature"
        elif "date" in lower:
            ftype = "date"
        elif "email" in lower:
            ftype = "email"
        elif "phone" in lower or "tel" in lower:
            ftype = "tel"
        elif "[ ]" in line or "☐" in line or "□" in line:
            ftype = "checkbox"
        else:
            ftype = "text"
        fname = re.sub(r"[^a-z0-9]+", "_", lower).strip("_") or f"field_{idx + 1}"
        if fname in seen_names:
            fname = f"{fname}_{idx + 1}"
        seen_names.add(fname)
        idx += 1
        fields.append(
            FormFieldBlock(
                id=f"p{page_num}-ff{idx}",
                page=page_num,
                field_name=fname,
                label=label,
                field_type=ftype,  # type: ignore[arg-type]
            )
        )
    return fields


def _extract_page_links(page: fitz.Page) -> list[tuple[str, str]]:
    """Extracts external URI links AND internal page-destination links (`#page-N`)."""
    native_links: list[tuple[str, str]] = []
    for lnk in page.get_links() or []:
        uri = lnk.get("uri")
        dest_page = lnk.get("page")
        rect = lnk.get("from")
        href: str | None = None
        if uri:
            href = str(uri).strip()
        elif isinstance(dest_page, int) and dest_page >= 0:
            href = f"#page-{dest_page + 1}"
        if href and rect:
            label = (page.get_textbox(fitz.Rect(rect)) or "").strip() or href
            native_links.append((label[:120], href))
    return native_links


def _extract_page_heuristic_offline(
    page: fitz.Page,
    page_num: int,
    figures_dir: Path,
    *,
    oriented_crop_img: Any | None = None,
    clip_rect: fitz.Rect | None = None,
    include_images: bool = True,
    id_prefix: str = "",
) -> tuple[list[Block], str | None]:
    """
    Deterministic PyMuPDF-only extractor used for offline unit tests, GEMINI_API_KEY unset,
    or surgical strip fallback when Gemini Vision hits FinishReason.RECITATION.
    Preserves headings (by font size), paragraphs, external+internal links, AcroForm/flat form fields,
    and cropped figures (using pixel-capped rendering).
    """
    blocks: list[Block] = []
    detected_title: str | None = None
    b_idx = 0

    link_rects: list[tuple[fitz.Rect, str]] = []
    for lnk in page.get_links() or []:
        uri = lnk.get("uri")
        dest_page = lnk.get("page")
        rect = lnk.get("from")
        href = str(uri).strip() if uri else (f"#page-{dest_page + 1}" if isinstance(dest_page, int) and dest_page >= 0 else None)
        if href and rect:
            link_rects.append((fitz.Rect(rect), href))

    page_dict = (page.get_text("dict", clip=clip_rect) if clip_rect is not None else page.get_text("dict")) or {}
    dict_blocks = list(page_dict.get("blocks", []))
    if clip_rect is None and not numbered_panels(page.get_text()):
        col_layout = detect_native_column_zones(page)
        if col_layout is not None:
            dict_blocks = sort_page_dict_blocks_by_columns(dict_blocks, page.rect, col_layout)
    font_sizes: list[float] = []
    for b in dict_blocks:
        if b.get("type") == 0:
            for line in b.get("lines", []):
                for span in line.get("spans", []):
                    if (span.get("text") or "").strip():
                        font_sizes.append(float(span.get("size", 11.0)))
    median_size = sorted(font_sizes)[len(font_sizes) // 2] if font_sizes else 11.0

    rows = None
    if clip_rect is None:
        try:
            if include_images and oriented_crop_img is not None:
                add_plot_crops(page, dict_blocks)
            if "___" in page.get_text():
                rows = printed_rows(page, page_num, dict_blocks)
                if rows:
                    dict_blocks = rows
        except Exception as exc:
            print(f"[extractor] optional layout recovery skipped on page {page_num}: {type(exc).__name__}")
    math_recovered = None
    if clip_rect is None and not rows:
        try:
            math_recovered = extract_math_page_blocks(
                page,
                page_num,
                dict_blocks,
                median_size=median_size,
                include_images=include_images,
                id_prefix=id_prefix,
            )
        except Exception as exc:
            print(f"[extractor] optional math layout recovery skipped on page {page_num}: {type(exc).__name__}")
    if math_recovered is not None:
        blocks, detected_title = math_recovered
        b_idx = len(blocks)
        dict_blocks = []
    for b in dict_blocks:
        if not isinstance(b, dict):
            blocks.append(b)
            continue
        b_rect = fitz.Rect(b["bbox"])

        if b.get("type") == 1:
            if not include_images:
                continue
            b_idx += 1
            pw, ph = float(page.rect.width) or 1.0, float(page.rect.height) or 1.0
            bbox = [
                round((b_rect.y0 / ph) * 1000, 1),
                round((b_rect.x0 / pw) * 1000, 1),
                round((b_rect.y1 / ph) * 1000, 1),
                round((b_rect.x1 / pw) * 1000, 1),
            ]
            blocks.append(
                FigureBlock(
                    id=f"p{page_num}-{id_prefix}b{b_idx}",
                    page=page_num,
                    bbox=bbox,
                    alt_text=(
                        b.get("alt_text")
                        or (f"Graph on page {page_num}, description needed" if b.get("plot")
                            else f"Embedded figure on page {page_num}")
                    ),
                    figure_kind="chart" if b.get("plot") else None,
                    caption=b.get("caption") if b.get("plot") else None,
                    needs_human_alt_review=bool(b.get("needs_human_alt_review", True)),
                )
            )
            continue

        if b.get("type") != 0:
            continue

        runs: list[TextRun] = []
        max_sz = 0.0
        full_text_parts: list[str] = []
        for line in b.get("lines", []):
            for span in line.get("spans", []):
                txt = span.get("text", "")
                if not txt:
                    continue
                sz = float(span.get("size", median_size))
                max_sz = max(max_sz, sz)
                flags = int(span.get("flags", 0))
                is_bold = bool(flags & 16)
                is_italic = bool(flags & 2)
                s_rect = fitz.Rect(span["bbox"])
                href = None
                for lr, uri in link_rects:
                    if s_rect.intersects(lr):
                        href = uri
                        break
                raised = bool(flags & fitz.TEXT_FONT_SUPERSCRIPT and re.fullmatch(r"[+\-−\d]+", txt.strip()))
                runs.append(TextRun(text=txt, bold=is_bold, italic=is_italic, href=href, sup=raised))
                full_text_parts.append(txt)
            full_text_parts.append(" ")
            runs.append(TextRun(text=" "))

        joined = re.sub(r"\s+", " ", "".join(full_text_parts)).strip()
        if not joined:
            continue

        b_idx += 1
        if max_sz >= median_size * 1.25 and len(joined) <= 140:
            lvl = 1 if max_sz >= median_size * 1.55 else 2
            if page_num == 1 and detected_title is None and lvl == 1:
                detected_title = joined
            blocks.append(HeadingBlock(id=f"p{page_num}-{id_prefix}b{b_idx}", page=page_num, level=lvl, text=joined))
        else:
            blocks.append(ParagraphBlock(id=f"p{page_num}-{id_prefix}b{b_idx}", page=page_num, runs=runs))

    if clip_rect is None:
        # Extract native AcroForm widgets or flat form fields
        native_fields = _extract_native_form_fields(page, page_num, b_idx)
        if native_fields:
            blocks.extend(native_fields)
        elif not rows:
            flat_fields = _extract_flat_form_fields_from_text(page.get_text("text") or "", page_num, b_idx)
            blocks.extend(flat_fields)

    if include_images:
        crop_img = oriented_crop_img or render_page_image(page, target_dpi=220, max_edge=FIGURE_CROP_MAX_EDGE_PX)
        crop_figures_from_image(crop_img, blocks, figures_dir)
    return blocks, detected_title


class GeminiOutputLimitError(RuntimeError):
    """A truncated response cannot be parsed or trusted, even if the JSON happens to close."""


class GeminiRecitationError(RuntimeError):
    """Raised when Gemini halts output with FinishReason.RECITATION on published text."""


async def _extract_page_with_gemini(
    client: genai.Client,
    model: str,
    page_num: int,
    png_bytes: bytes,
    native_text: str | None,
    native_links: list[tuple[str, str]],
    native_widgets: list[dict] | None = None,
    missing_words_hint: list[str] | None = None,
    missing_numbers_hint: list[str] | None = None,
    hallucinated_numbers_hint: list[str] | None = None,
    expected_table_cols: int = 0,
    num_text_columns: int = 1,
    completeness_retry: bool = False,
    hybrid_scan_hint: bool = False,
    force_ocr_embedded_image: bool = False,
) -> RawPageExtraction:
    prompt_parts: list[Any] = [
        types.Part.from_bytes(data=png_bytes, mime_type="image/png"),
    ]
    user_text = f"Extract page {page_num} into structured accessible JSON blocks."
    if force_ocr_embedded_image:
        user_text += (
            "\n\nCRITICAL WCAG 1.4.5 OCR RETRY: The previous extraction wrapped a large portion of this page inside a "
            "`figure` block instead of transcribing its text. Read EVERY line of text visible inside the embedded scan, "
            "letter, certificate, notice, or table verbatim into structured headings, paragraphs, lists, and tables. "
            "Do NOT emit the scanned document itself as a `figure` block."
        )
    elif completeness_retry:
        user_text += (
            "\n\nCRITICAL COMPLETENESS RETRY: The previous extraction returned empty or incomplete text for this page. "
            "Read the entire page image carefully from top to bottom and extract EVERY heading, paragraph, bullet item, "
            "bibliography entry, and table cell visible on the page. Do NOT skip or summarize any content."
        )
    if native_text and native_text.strip():
        user_text += f"\n\n--- NATIVE PDF TEXT LAYER (preserve exact spelling & numbers) ---\n{native_text[:14000]}"
    if hybrid_scan_hint:
        user_text += (
            "\n\nHYBRID SCANNED PAGE ALERT: The native PDF text layer above contains only sparse page captions/labels, "
            "while a large embedded raster image covers much of this page. Inspect the embedded image carefully: if it "
            "is a scanned letter, certificate, form, receipt, notice, table, or document containing readable text, you "
            "MUST transcribe 100% of its text verbatim into real headings, paragraphs, lists, and tables — NEVER wrap "
            "the scanned page inside a `figure` block. Only emit `figure` for genuine non-text photos, charts, or diagrams."
        )
    if native_links:
        links_str = "\n".join(f"- [{label}] -> {uri}" for label, uri in native_links[:60])
        user_text += f"\n\n--- NATIVE HYPERLINKS ON PAGE ---\n{links_str}"
    if native_widgets:
        field_counts = Counter(w["type"] for w in native_widgets)
        user_text += (
            "\n\nNative form controls counted by type: "
            + ", ".join(f"{count} {kind}" for kind, count in sorted(field_counts.items()))
            + ". Account for each control once. Captions may be below a field. Keep side-by-side inputs separate. "
            "Preserve inline blanks. Do not invent visible labels."
        )
    if expected_table_cols >= 6:
        user_text += (
            f"\n\nNOTE: This page contains a wide table with approximately {expected_table_cols} columns. "
            "Preserve ALL columns and numeric values accurately without dropping or merging distinct columns."
        )
    if num_text_columns >= 2:
        user_text += (
            f"\n\nCRITICAL READING ORDER: This page uses a {num_text_columns}-column prose layout. "
            "Read each full-width top/bottom header band separately, and read Column 1 completely from top to bottom "
            "before starting Column 2 from top to bottom. Start on the right for right-to-left prose. "
            "NEVER interleave left and right column lines row-by-row."
        )
    if missing_words_hint:
        user_text += (
            "\n\nIMPORTANT: A previous pass missed these words from the page. "
            f"Include every paragraph/table containing them verbatim: {', '.join(missing_words_hint[:25])}"
        )
    if missing_numbers_hint:
        user_text += (
            "\n\nCRITICAL: A previous pass missed these numeric/currency values. "
            f"Ensure 100% numeric accuracy including: {', '.join(missing_numbers_hint[:20])}"
        )
    if hallucinated_numbers_hint:
        user_text += (
            "\n\nCRITICAL: A previous pass emitted numeric values NOT present on the source page: "
            f"{', '.join(hallucinated_numbers_hint[:15])}. Verify every digit against the native text and image verbatim."
        )
    prompt_parts.append(user_text)

    def _call() -> RawPageExtraction:
        resp = client.models.generate_content(
            model=model,
            contents=prompt_parts,
            config=types.GenerateContentConfig(
                system_instruction=EXTRACTION_SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=RawPageExtraction,
                temperature=0.0,
                max_output_tokens=GEMINI_MAX_OUTPUT_TOKENS,
            ),
        )
        # Bill the tokens before parsing: a response that fails to parse still costs.
        record_gemini_usage(model, resp)
        candidates = getattr(resp, "candidates", None) or []
        if candidates and "MAX_TOKENS" in str(getattr(candidates[0], "finish_reason", "")):
            raise GeminiOutputLimitError(f"Page {page_num} exceeded the extraction output limit.")
        if resp.parsed is not None:
            return resp.parsed  # type: ignore[return-value]
        raw_text = (resp.text or "").strip()
        if not raw_text:
            finish_reason = None
            try:
                cands = getattr(resp, "candidates", None) or []
                if cands:
                    finish_reason = getattr(cands[0], "finish_reason", None)
            except Exception:
                pass
            if finish_reason is not None and "RECITATION" in str(finish_reason).upper():
                raise GeminiRecitationError(
                    f"Gemini hit RECITATION filter on page {page_num} (finish_reason={finish_reason})"
                )
            raise RuntimeError(
                f"Gemini returned empty response on page {page_num} (finish_reason={finish_reason})"
            )
        return RawPageExtraction.model_validate_json(raw_text)

    last_exc: Exception | None = None
    for attempt in range(3):
        try:
            return await asyncio.wait_for(asyncio.to_thread(_call), timeout=GEMINI_TIMEOUT_SECONDS)
        except (GeminiRecitationError, GeminiOutputLimitError):
            record_gemini_failure(model)
            raise
        except Exception as exc:
            last_exc = exc
            record_gemini_failure(model)
            msg = str(exc).lower()
            is_retryable = (
                isinstance(exc, (asyncio.TimeoutError, TimeoutError))
                or any(
                    code in msg
                    for code in (
                        "429",
                        "500",
                        "503",
                        "resource_exhausted",
                        "unavailable",
                        "deadline",
                        "empty response",
                        "json",
                    )
                )
            )
            if not is_retryable or attempt == 2:
                raise
            await asyncio.sleep(1.0 * (2 ** attempt))

    assert last_exc is not None
    raise last_exc


async def _upload_asset(prefix_url: str, subkey: str, data: bytes, content_type: str) -> bool:
    url = _with_subkey(prefix_url, subkey)
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.put(url, content=data, headers={"Content-Type": content_type})
            resp.raise_for_status()
            return True
    except Exception:
        return False


async def _extract_subimage_resilient(
    gemini_client: genai.Client,
    model: str,
    pnum: int,
    sub_img: Any,
    sub_png: bytes,
    native_text: str | None,
    native_links: list[tuple[str, str]],
    figures_dir: Path,
    *,
    native_widgets: list[dict] | None = None,
    incomplete_reads: dict[int, int] | None = None,
    is_scanned_like: bool,
    hybrid_scan_hint: bool = False,
    est_cols: int,
    num_text_columns: int = 1,
    id_prefix: str,
    fallback_page: fitz.Page | None = None,
    x_offset: float = 0.0,
    x_scale: float = 1.0,
    y_offset: float = 0.0,
    y_scale: float = 1.0,
    depth: int = 0,
) -> tuple[list[Block], str | None, str | None, int, int, bool]:
    """
    Extracts a page (or horizontal strip) via Gemini Vision with automatic recovery when
    Google's `FinishReason.RECITATION` filter fires on published books/ERIC/government text:
      - Splits cleanly along an inter-line whitespace gap (`split_image_horizontally_clean`)
        in parallel up to RECITATION_MAX_DEPTH (halves -> quarters -> eighths), remapping
        figure `bbox` coordinates.
      - If an eighth strip STILL hits RECITATION, tries it once on the fallback model, whose
        wording differs, before falling back to deterministic PyMuPDF text extraction for ONLY
        that exact strip bbox (`clip_rect`) when the page has trusted text. Refuse the
        conversion if the strip cannot be recovered.
    """
    try:
        raw = await _extract_page_with_gemini(
            gemini_client,
            model,
            pnum,
            sub_png,
            native_text if depth == 0 else None,
            native_links if depth == 0 else [],
            native_widgets=native_widgets if depth == 0 else None,
            expected_table_cols=est_cols if depth == 0 else 0,
            num_text_columns=num_text_columns if depth == 0 else 1,
            hybrid_scan_hint=hybrid_scan_hint if depth == 0 else False,
        )
        gem_rot = raw.detected_rotation if (depth == 0 and raw.detected_rotation in (90, 180, 270)) else 0
        active_img = sub_img
        if gem_rot and is_scanned_like:
            active_img = apply_rotation_cw(sub_img, gem_rot)
            re_png = encode_vision_png(active_img, max_edge=VISION_MAX_EDGE_PX)
            raw = await _extract_page_with_gemini(
                gemini_client,
                model,
                pnum,
                re_png,
                None,
                [],
            )
        sub_blocks = _convert_raw_blocks(
            pnum, raw.blocks, id_prefix=id_prefix, native_text=native_text if depth == 0 else None,
            incomplete_reads=incomplete_reads,
        )
        # IMPORTANT: Do NOT mark `figure_kind` blocks decorative yet so `_has_giant_unocred_figure`
        # always inspects raw extraction output first.
        cropped = crop_figures_from_image(
            active_img, sub_blocks, figures_dir, mark_decorative_kinds=False
        )
        # Remap strip/column-relative figure bbox coords back to full-page [0..1000]
        if depth > 0 or x_offset != 0.0 or x_scale != 1.0 or y_offset != 0.0 or y_scale != 1.0:
            for blk in sub_blocks:
                if isinstance(blk, FigureBlock) and blk.bbox and len(blk.bbox) == 4:
                    ymin, xmin, ymax, xmax = blk.bbox
                    blk.bbox = [
                        round(y_offset * 1000.0 + ymin * y_scale, 1),
                        round(x_offset * 1000.0 + xmin * x_scale, 1),
                        round(y_offset * 1000.0 + ymax * y_scale, 1),
                        round(x_offset * 1000.0 + xmax * x_scale, 1),
                    ]
        return sub_blocks, raw.detected_title, raw.detected_lang, cropped, gem_rot, False
    except (GeminiRecitationError, GeminiOutputLimitError) as error:
        # Never submit an identical oversized request three times. Bound fan-out
        # for dense layouts, where further cuts also destroy table context.
        if isinstance(error, GeminiOutputLimitError) and depth >= 1:
            raise ValueError(f"Page {pnum} is too dense to extract reliably. Split the page and retry.") from error
        if depth >= RECITATION_MAX_DEPTH:
            alt_model = settings.GEMINI_FALLBACK_MODEL
            if alt_model and alt_model != model:
                try:
                    return await _extract_subimage_resilient(
                        gemini_client,
                        alt_model,
                        pnum,
                        sub_img,
                        sub_png,
                        None,
                        [],
                        figures_dir,
                        is_scanned_like=is_scanned_like,
                        est_cols=0,
                        id_prefix=f"{id_prefix}m-",
                        fallback_page=fallback_page,
                        x_offset=x_offset,
                        x_scale=x_scale,
                        y_offset=y_offset,
                        y_scale=y_scale,
                        depth=depth,
                    )
                except Exception as alt_exc:
                    print(f"[extractor] page {pnum} strip fallback model failed: {alt_exc}")
            if fallback_page is not None:
                pw = float(fallback_page.rect.width)
                ph = float(fallback_page.rect.height)
                clip = fitz.Rect(
                    x_offset * pw,
                    y_offset * ph,
                    min(pw, (x_offset + x_scale) * pw),
                    min(ph, (y_offset + y_scale) * ph),
                )
                fb_blocks, fb_title = _extract_page_heuristic_offline(
                    fallback_page,
                    pnum,
                    figures_dir,
                    clip_rect=clip,
                    include_images=False,
                    id_prefix=f"{id_prefix}fb-",
                )
                # A split through a wide margin can produce a blank strip.
                if not fb_blocks and sub_img.convert("L").getextrema()[0] < 250:
                    raise ValueError(
                        f"Could not recover part of page {pnum} from the original text layer."
                    ) from error
                print(
                    f"[extractor] page {pnum} strip y={y_offset:.2f}..{y_offset + y_scale:.2f} "
                    f"recovered {len(fb_blocks)} block(s) via deterministic clip fallback."
                )
                return fb_blocks, fb_title, None, 0, 0, True
            raise ValueError(
                f"Could not recover part of page {pnum} after retries. "
                "The original has no reliable text layer for that section."
            ) from error

        print(
            f"[extractor] page {pnum} hit {type(error).__name__} (depth={depth}); "
            "splitting cleanly at horizontal whitespace gap and retrying in parallel..."
        )
        top_img, bot_img, split_frac = split_image_horizontally_clean(sub_img)
        top_png = encode_vision_png(top_img, max_edge=VISION_MAX_EDGE_PX)
        bot_png = encode_vision_png(bot_img, max_edge=VISION_MAX_EDGE_PX)

        (t_blocks, t_title, t_lang, t_crop, _, t_rec), (b_blocks, b_title, b_lang, b_crop, _, b_rec) = (
            await asyncio.gather(
                _extract_subimage_resilient(
                    gemini_client,
                    model,
                    pnum,
                    top_img,
                    top_png,
                    None,
                    [],
                    figures_dir,
                    is_scanned_like=is_scanned_like,
                    est_cols=0,
                    id_prefix=f"{id_prefix}t{depth}-",
                    fallback_page=fallback_page,
                    x_offset=x_offset,
                    x_scale=x_scale,
                    y_offset=y_offset,
                    y_scale=y_scale * split_frac,
                    depth=depth + 1,
                ),
                _extract_subimage_resilient(
                    gemini_client,
                    model,
                    pnum,
                    bot_img,
                    bot_png,
                    None,
                    [],
                    figures_dir,
                    is_scanned_like=is_scanned_like,
                    est_cols=0,
                    id_prefix=f"{id_prefix}b{depth}-",
                    fallback_page=fallback_page,
                    x_offset=x_offset,
                    x_scale=x_scale,
                    y_offset=y_offset + y_scale * split_frac,
                    y_scale=y_scale * (1.0 - split_frac),
                    depth=depth + 1,
                ),
            )
        )
        return (
            t_blocks + b_blocks,
            t_title or b_title,
            t_lang or b_lang,
            t_crop + b_crop,
            0,
            bool(t_rec or b_rec or isinstance(error, GeminiOutputLimitError)),
        )


def _has_giant_unocred_figure(page_blocks: list[Block], ext_word_count: int, pq: Any) -> bool:
    """
    WCAG 1.4.5 Images-of-Text guard: detects when Gemini wrapped a large embedded scan image
    (>= 25% of page area) inside a `FigureBlock` while leaving the page with sparse extracted
    prose (< 35 words), so the extractor automatically retries with full OCR transcription.
    """
    if ext_word_count >= 35:
        return False
    raster_cov = float(getattr(pq, "raster_coverage", 0.0) or 0.0)
    if not (getattr(pq, "is_scanned_like", False) or getattr(pq, "has_embedded_scan_candidate", False) or raster_cov >= 0.30):
        return False
    for blk in page_blocks:
        if isinstance(blk, FigureBlock) and blk.bbox and len(blk.bbox) == 4:
            if blk.is_decorative and not is_giant_figure_bbox(blk.bbox, GIANT_FIGURE_AREA_GUARD):
                continue
            ymin, xmin, ymax, xmax = blk.bbox
            area_frac = max(0.0, ymax - ymin) * max(0.0, xmax - xmin) / 1_000_000.0
            if area_frac >= 0.25:
                return True
    return False


async def extract_pdf_to_ast(
    pdf_path: Path,
    work_dir: Path,
    filename: str = "document.pdf",
    preview_page_1_only: bool = False,
    preview_page: int | None = None,
    page_range_start: int | None = None,
    page_range_end: int | None = None,
    asset_upload_prefix_url: str | None = None,
    progress_callback: Any | None = None,
) -> tuple[DocumentAST, float | None, int]:
    """
    V2 Streaming Batched PyMuPDF + Gemini Vision Extractor:
    - Explicit `page_range_start..end` (max 50 pages; raises ValueError if >50 — zero silent truncation!)
    - Streaming batch size 5 (discards PNGs immediately after each batch)
    - Pixel-capped rendering (`<=2200px` vision, `<=2600px` figure crop, `<=1100px` Review WebPs)
    - Skips blank pages; omits native_text when `text_layer_trust != "high"`
    - Auto-rotates sideways/upside-down scans & splits 2-up landscape spreads L->R
    - Unicode multiset word recall + >=98% numeric/currency fidelity gate
    - Cross-page paragraph & 3+ page table stitching, bookmarks, form fields, slide logo dedup
    """
    figures_dir = work_dir / "figures"
    doc = fitz.open(str(pdf_path), filetype="pdf")
    try:
        total_pages = len(doc)
        if total_pages == 0:
            raise ValueError("PDF contains 0 pages.")

        # Determine exact 1-based page list (ZERO silent truncation!)
        if preview_page is not None:
            if preview_page < 1 or preview_page > total_pages:
                raise ValueError(f"Requested preview page {preview_page} is out of range 1..{total_pages}.")
            selected_pages = [preview_page]
            range_start, range_end = preview_page, preview_page
        elif preview_page_1_only:
            selected_pages = [1]
            range_start, range_end = 1, 1
        elif page_range_start is not None or page_range_end is not None:
            r_start = page_range_start if page_range_start is not None else 1
            r_end = page_range_end if page_range_end is not None else total_pages
            if r_start < 1 or r_end > total_pages or r_start > r_end:
                raise ValueError(f"Invalid page range {r_start}..{r_end} for {total_pages}-page document.")
            count = r_end - r_start + 1
            if count > settings.MAX_PAGES_V1:
                raise ValueError(
                    f"Requested range ({count} pages) exceeds maximum {settings.MAX_PAGES_V1} pages per job."
                )
            selected_pages = list(range(r_start, r_end + 1))
            range_start, range_end = r_start, r_end
        else:
            if total_pages > settings.MAX_PAGES_V1:
                raise ValueError(
                    f"Document has {total_pages} pages, exceeding the {settings.MAX_PAGES_V1}-page per-job limit. "
                    "Pass explicit page_range_start and page_range_end (max 50 pages)."
                )
            selected_pages = list(range(1, total_pages + 1))
            range_start, range_end = 1, total_pages

        selected_indices = [p - 1 for p in selected_pages]

        # Extract PDF bookmarks (TOC)
        bookmarks: list[BookmarkItem] = []
        try:
            for lvl, b_title, b_page in doc.get_toc() or []:
                t_clean = str(b_title or "").strip()
                if t_clean:
                    bookmarks.append(
                        BookmarkItem(
                            title=t_clean[:200],
                            level=max(1, min(6, int(lvl))),
                            page=max(1, int(b_page or 1)),
                        )
                    )
        except Exception:
            pass

        # Snapshot fillable AcroForm widgets & strip viewer pushbuttons / calculated 0.00 APs in memory
        widget_fields_by_page = prepare_page_widgets_in_memory(doc, selected_pages)
        prompt_widgets_by_page: dict[int, list[dict]] = {}
        incomplete_reads: dict[int, int] = {}
        notation_pages: set[int] = set()
        seen_prompt_widget_names: set[str] = set()
        for pnum in selected_pages:
            unique_specs: list[dict] = []
            ordered_pairs = sorted(
                widget_fields_by_page.get(pnum, []),
                key=lambda pair: (round(pair[0] / 8.0), float(pair[1]["rect"].x0)),
            )
            for _, sp in ordered_pairs:
                nm = sp.get("name") or ""
                if nm and nm in seen_prompt_widget_names:
                    continue
                if nm:
                    seen_prompt_widget_names.add(nm)
                unique_specs.append(sp)
            prompt_widgets_by_page[pnum] = unique_specs

        # Pre-strip repeated headers, footers, Bates stamps & diagonal watermarks across selected pages
        cleaned_text_by_page, stripped_by_page = strip_repeated_headers_footers_and_watermarks(doc, selected_indices)

        use_gemini = bool(settings.GEMINI_API_KEY)
        if not use_gemini and settings.ENVIRONMENT.lower() == "production":
            raise RuntimeError("Document extraction is temporarily unavailable. Please retry later.")
        gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY) if use_gemini else None

        sem = asyncio.Semaphore(5)
        all_blocks: list[Block] = []
        prior_grid = None
        scan_readback = ScanReadback()
        source_field_names: set[str] = set()
        all_meta: list[PageMeta] = []
        page_image_paths: list[str] = []
        flagged_pages: list[int] = []
        figures_cropped = 0
        title_votes: list[str] = []
        lang_votes: Counter[str] = Counter()
        completed_count = 0
        slide_aspect_count = 0
        max_table_cols_seen = 0
        # Pages whose own text layer is trustworthy: the source's look (typeface, size,
        # justification, paper, coloured words) is measured from these.
        native_style_pages: list[int] = []
        document_style = None

        # Process pages in streaming batches of STREAM_BATCH_SIZE (5) so RAM stays bounded
        for batch_start in range(0, len(selected_pages), STREAM_BATCH_SIZE):
            batch_pages = selected_pages[batch_start : batch_start + STREAM_BATCH_SIZE]
            batch_items: list[dict[str, Any]] = []

            # Synchronously inspect & render only this small batch (fitz is not thread-safe)
            for pnum in batch_pages:
                page = doc[pnum - 1]
                pw, ph = float(page.rect.width), float(page.rect.height)
                if ph > 0 and 1.25 <= (pw / ph) <= 1.85:
                    slide_aspect_count += 1

                pq = analyze_page_text_quality(doc, page, pnum)
                if pq.trust == "blank":
                    batch_items.append({"page_num": pnum, "pq": pq, "is_blank": True})
                    continue

                is_high_trust = pq.trust == "high"
                if is_high_trust and not pq.is_scanned_like:
                    native_style_pages.append(pnum)
                raw_page_text = (page.get_text("text") or "").strip()
                raw_page_words = len(UNICODE_WORD_RE.findall(raw_page_text))
                native_text = (
                    cleaned_text_by_page.get(pnum) or raw_page_text
                    if is_high_trust
                    else None
                )
                est_cols = _estimate_page_table_columns(page) if is_high_trust else 0
                if est_cols > max_table_cols_seen:
                    max_table_cols_seen = est_cols

                native_links = _extract_page_links(page) if is_high_trust else []
                page_w_fields = widget_fields_by_page.get(pnum, [])
                native_form_fields = [
                    _to_block(sp, pnum, f"p{pnum}-ff{idx + 1}", source_field=False)
                    for idx, (_, sp) in enumerate(page_w_fields)
                ]
                prompt_widgets = prompt_widgets_by_page.get(pnum, [])
                col_layout = (
                    detect_native_column_zones(page)
                    if (is_high_trust and not pq.is_scanned_like and not numbered_panels(raw_page_text))
                    else None
                )
                col_zone_texts: list[str | None] = []
                if col_layout is not None:
                    for z in col_layout.zones:
                        z_rect = fitz.Rect(z.xmin * pw, z.ymin * ph, z.xmax * pw, z.ymax * ph)
                        zt = (page.get_text("text", clip=z_rect) or "").strip()
                        col_zone_texts.append(zt or None)

                dpi = 200 if (pq.is_scanned_like or pq.has_embedded_scan_candidate) else 150
                vision_img = render_page_image(page, target_dpi=dpi, max_edge=VISION_MAX_EDGE_PX)

                # Scanned page orientation fix (projection variance) + 2-up spread split
                rotation_applied = 0
                was_two_up = False
                sub_images = [vision_img]
                if pq.is_scanned_like:
                    rot_cw = detect_sideways_rotation_cw(vision_img)
                    if rot_cw:
                        vision_img = apply_rotation_cw(vision_img, rot_cw)
                        rotation_applied = rot_cw
                    was_two_up, sub_images = detect_and_split_two_up(vision_img)

                review_webp_bytes = encode_review_webp(vision_img) if asset_upload_prefix_url else None
                sub_pngs = [encode_vision_png(si, max_edge=VISION_MAX_EDGE_PX) for si in sub_images] if use_gemini else []

                batch_items.append(
                    {
                        "page_num": pnum,
                        "pq": pq,
                        "is_blank": False,
                        "raw_page_words": raw_page_words,
                        "native_text": native_text,
                        "stripped_artifacts": stripped_by_page.get(pnum, []) if is_high_trust else [],
                        "native_links": native_links,
                        "native_form_fields": native_form_fields,
                        "prompt_widgets": prompt_widgets,
                        "est_cols": est_cols,
                        "col_layout": col_layout,
                        "col_zone_texts": col_zone_texts,
                        "rotation_applied": rotation_applied,
                        "was_two_up": was_two_up,
                        "vision_img": vision_img,
                        "sub_images": sub_images,
                        "sub_pngs": sub_pngs,
                        "review_webp_bytes": review_webp_bytes,
                    }
                )

            batch_results: dict[int, tuple[list[Block], PageMeta, str | None, str | None, int]] = {}

            async def _process_item(item: dict[str, Any]) -> None:
                nonlocal completed_count
                pnum = item["page_num"]
                pq = item["pq"]

                if item["is_blank"]:
                    meta = PageMeta(
                        page=pnum,
                        is_scanned=False,
                        text_layer_trust="blank",
                        is_blank=True,
                    )
                    batch_results[pnum] = ([], meta, None, None, 0)
                else:
                    # Upload Review Studio WebP if prefix URL supplied
                    if asset_upload_prefix_url and item["review_webp_bytes"]:
                        subkey = f"pages/p{pnum:03d}.webp"
                        if await _upload_asset(asset_upload_prefix_url, subkey, item["review_webp_bytes"], "image/webp"):
                            page_image_paths.append(subkey)

                    native_text: str | None = item["native_text"]
                    rot_applied: int = item["rotation_applied"]
                    was_two_up: bool = item["was_two_up"]

                    if not use_gemini or gemini_client is None:
                        blocks, d_title = _extract_page_heuristic_offline(
                            doc[pnum - 1],
                            pnum,
                            figures_dir,
                            oriented_crop_img=item["vision_img"],
                        )
                        d_lang = None
                        recall, nw, ew, _ = (
                            compute_word_recall(native_text, blocks) if native_text else (None, 0, 0, [])
                        )
                        num_recall, nn, _, _ = (
                            compute_numeric_recall(native_text, blocks) if native_text else (None, 0, 0, [])
                        )
                        low_warn = bool(
                            (recall is not None and recall < settings.WORD_RECALL_THRESHOLD)
                            or (num_recall is not None and num_recall < NUMERIC_RECALL_THRESHOLD)
                        )
                        cropped_here = sum(1 for b in blocks if isinstance(b, FigureBlock) and b.local_path)
                        meta = PageMeta(
                            page=pnum,
                            is_scanned=pq.is_scanned_like,
                            text_layer_trust=pq.trust,
                            word_recall=recall,
                            numeric_recall=num_recall,
                            low_recall_warning=low_warn,
                            native_word_count=nw,
                            native_number_count=nn,
                            extracted_word_count=ew,
                            rotation_applied=rot_applied,
                            was_two_up_split=was_two_up,
                        )
                        batch_results[pnum] = (blocks, meta, d_title, d_lang, cropped_here)
                    else:
                        async with sem:
                            page_blocks: list[Block] = []
                            d_title: str | None = None
                            d_lang: str | None = None
                            cropped_here = 0
                            needs_strip_review = False

                            for sub_idx, (sub_img, sub_png) in enumerate(zip(item["sub_images"], item["sub_pngs"])):
                                id_pfx = f"s{sub_idx + 1}-" if was_two_up else ""
                                sub_blocks, sub_title, sub_lang, sub_crop, gem_rot, sub_rec = (
                                    await _extract_subimage_resilient(
                                        gemini_client,
                                        settings.GEMINI_PRIMARY_MODEL,
                                        pnum,
                                        sub_img,
                                        sub_png,
                                        native_text if not was_two_up else None,
                                        item["native_links"] if not was_two_up else [],
                                        figures_dir,
                                        native_widgets=(item.get("prompt_widgets") if not was_two_up else None),
                                        incomplete_reads=incomplete_reads if not was_two_up else None,
                                        is_scanned_like=pq.is_scanned_like,
                                        hybrid_scan_hint=(pq.has_embedded_scan_candidate and not was_two_up),
                                        est_cols=item["est_cols"],
                                        num_text_columns=(
                                            item["col_layout"].num_columns
                                            if (item.get("col_layout") is not None and not was_two_up)
                                            else 1
                                        ),
                                        id_prefix=id_pfx,
                                        fallback_page=(doc[pnum - 1] if native_text and not was_two_up else None),
                                    )
                                )
                                if gem_rot:
                                    rot_applied = (rot_applied + gem_rot) % 360
                                if not d_title and sub_title:
                                    d_title = sub_title
                                if not d_lang and sub_lang:
                                    d_lang = sub_lang
                                cropped_here += sub_crop
                                needs_strip_review = needs_strip_review or sub_rec
                                page_blocks.extend(sub_blocks)

                            # Recover empty widget-only pages. Partial form readings are reconciled
                            # with printed captions after retries and style transfer.
                            page_blocks = _convert_form_prompt_tables(page_blocks)
                            if not page_blocks and not native_text:
                                page_blocks.extend(item["native_form_fields"])

                            # ZERO-MISSING-PAGES & IMAGES-OF-TEXT COMPLETENESS GUARD
                            raw_page_words = int(item.get("raw_page_words", 0) or 0)
                            ext_word_count = len(
                                UNICODE_WORD_RE.findall(extract_plain_text_from_blocks(page_blocks))
                            )
                            min_expected_words = max(15, int(raw_page_words * 0.40)) if raw_page_words >= 35 else 0
                            giant_figure_unocred = _has_giant_unocred_figure(page_blocks, ext_word_count, pq)
                            page_incomplete = (
                                (len(page_blocks) == 0)
                                or (min_expected_words > 0 and ext_word_count < min_expected_words)
                                or giant_figure_unocred
                            )
                            if page_incomplete and item["sub_pngs"] and not needs_strip_review:
                                print(
                                    f"[extractor] page {pnum} incomplete "
                                    f"(blocks={len(page_blocks)}, words={ext_word_count}, raw_words={raw_page_words}, "
                                    f"giant_fig={giant_figure_unocred}); retrying with completeness prompt..."
                                )
                                retry_models = [settings.GEMINI_PRIMARY_MODEL]
                                if (
                                    settings.GEMINI_FALLBACK_MODEL
                                    and settings.GEMINI_FALLBACK_MODEL != settings.GEMINI_PRIMARY_MODEL
                                ):
                                    retry_models.append(settings.GEMINI_FALLBACK_MODEL)
                                else:
                                    retry_models.append(settings.GEMINI_PRIMARY_MODEL)

                                for r_model in retry_models:
                                    try:
                                        retry_blocks_all: list[Block] = []
                                        retry_cropped = 0
                                        for sub_idx, (sub_img, sub_png) in enumerate(
                                            zip(item["sub_images"], item["sub_pngs"])
                                        ):
                                            id_pfx = f"s{sub_idx + 1}-" if was_two_up else ""
                                            raw_c = await _extract_page_with_gemini(
                                                gemini_client,
                                                r_model,
                                                pnum,
                                                sub_png,
                                                native_text if not was_two_up else None,
                                                item["native_links"] if not was_two_up else [],
                                                native_widgets=(item.get("prompt_widgets") if not was_two_up else None),
                                                expected_table_cols=item["est_cols"],
                                                completeness_retry=True,
                                                hybrid_scan_hint=(
                                                    (pq.has_embedded_scan_candidate or giant_figure_unocred)
                                                    and not was_two_up
                                                ),
                                                force_ocr_embedded_image=giant_figure_unocred,
                                            )
                                            sb = _convert_raw_blocks(
                                                pnum, raw_c.blocks, id_prefix=id_pfx,
                                                native_text=native_text if not was_two_up else None,
                                                incomplete_reads=incomplete_reads if not was_two_up else None,
                                            )
                                            retry_cropped += crop_figures_from_image(
                                                sub_img, sb, figures_dir, mark_decorative_kinds=False
                                            )
                                            retry_blocks_all.extend(sb)
                                        retry_words = len(
                                            UNICODE_WORD_RE.findall(extract_plain_text_from_blocks(retry_blocks_all))
                                        )
                                        if retry_words > ext_word_count or (
                                            len(page_blocks) == 0 and len(retry_blocks_all) > 0
                                        ):
                                            page_blocks = retry_blocks_all
                                            cropped_here = retry_cropped
                                            ext_word_count = retry_words
                                        giant_figure_unocred = _has_giant_unocred_figure(
                                            page_blocks, ext_word_count, pq
                                        )
                                        if (
                                            len(page_blocks) > 0
                                            and not giant_figure_unocred
                                            and (min_expected_words == 0 or ext_word_count >= min_expected_words)
                                        ):
                                            break
                                    except Exception as retry_exc:
                                        print(f"[extractor] page {pnum} completeness retry error: {retry_exc}")

                            # Hard safety net: never silently drop a non-blank page that has text
                            still_incomplete = (
                                (len(page_blocks) == 0)
                                or (min_expected_words > 0 and ext_word_count < min_expected_words)
                                or giant_figure_unocred
                            )
                            if not page_blocks and native_text:
                                print(
                                    f"[extractor] page {pnum} returned 0 Gemini blocks after retries; "
                                    "falling back to deterministic PyMuPDF blocks to prevent page loss."
                                )
                                fb_blocks, fb_title = _extract_page_heuristic_offline(
                                    doc[pnum - 1],
                                    pnum,
                                    figures_dir,
                                    oriented_crop_img=item["vision_img"],
                                )
                                page_blocks = fb_blocks
                                if not d_title and fb_title:
                                    d_title = fb_title
                                ext_word_count = len(
                                    UNICODE_WORD_RE.findall(extract_plain_text_from_blocks(page_blocks))
                                )

                            # Apply deterministic `figure_kind` filtering AFTER `_has_giant_unocred_figure`
                            # and completeness retries have finished so giant un-OCR'd scans are never masked.
                            _backfill_scanned_correspondence_figure_kinds(
                                page_blocks,
                                is_scanned_page=bool(pq.is_scanned_like or pq.has_embedded_scan_candidate),
                            )
                            mark_non_informational_figures_decorative(page_blocks)
                            cropped_here = sum(
                                1 for b in page_blocks if isinstance(b, FigureBlock) and not b.is_decorative and b.local_path
                            )

                            if native_text and not was_two_up:
                                _restore_from_text_layer(
                                    page_blocks,
                                    native_text,
                                    pnum,
                                    pnum == selected_pages[0],
                                    stripped_artifacts=item["stripped_artifacts"],
                                )

                            # MULTI-COLUMN READING-ORDER GATE:
                            # If Gemini scrambled a multi-column page across the gutter (cross-column
                            # inversion rate > 8%), crop each column zone cleanly and re-extract in
                            # the page's detected column order.
                            col_layout: ColumnLayout | None = item.get("col_layout")
                            if (
                                col_layout is not None
                                and not was_two_up
                                and page_blocks
                                and not needs_strip_review
                            ):
                                inv_rate = compute_column_inversion_rate(col_layout, page_blocks)
                                if inv_rate > COLUMN_INVERSION_THRESHOLD:
                                    print(
                                        f"[extractor] page {pnum} column reading-order inversion={inv_rate:.2f} "
                                        f"(>{COLUMN_INVERSION_THRESHOLD}); re-extracting {len(col_layout.zones)} cropped zones..."
                                    )
                                    try:
                                        v_img = item["vision_img"]
                                        vw, vh = v_img.size
                                        zone_texts: list[str | None] = item.get("col_zone_texts") or []
                                        zone_tasks = []
                                        for z_idx, zone in enumerate(col_layout.zones):
                                            cx0 = max(0, int(round(zone.xmin * vw)))
                                            cy0 = max(0, int(round(zone.ymin * vh)))
                                            cx1 = min(vw, int(round(zone.xmax * vw)))
                                            cy1 = min(vh, int(round(zone.ymax * vh)))
                                            if (cx1 - cx0) < 20 or (cy1 - cy0) < 20:
                                                continue
                                            z_img = v_img.crop((cx0, cy0, cx1, cy1))
                                            z_png = encode_vision_png(z_img, max_edge=VISION_MAX_EDGE_PX)
                                            z_txt = zone_texts[z_idx] if z_idx < len(zone_texts) else None
                                            zone_tasks.append(
                                                _extract_subimage_resilient(
                                                    gemini_client,
                                                    settings.GEMINI_PRIMARY_MODEL,
                                                    pnum,
                                                    z_img,
                                                    z_png,
                                                    z_txt,
                                                    item["native_links"],
                                                    figures_dir,
                                                    is_scanned_like=False,
                                                    est_cols=0,
                                                    num_text_columns=1,
                                                    id_prefix=f"c{z_idx + 1}-",
                                                    fallback_page=doc[pnum - 1],
                                                    x_offset=cx0 / max(1.0, float(vw)),
                                                    x_scale=(cx1 - cx0) / max(1.0, float(vw)),
                                                    y_offset=cy0 / max(1.0, float(vh)),
                                                    y_scale=(cy1 - cy0) / max(1.0, float(vh)),
                                                )
                                            )
                                        if zone_tasks:
                                            zone_results = await asyncio.gather(*zone_tasks)
                                            reordered_blocks: list[Block] = []
                                            reordered_crops = 0
                                            for zb, zt, zl, zc, _, _ in zone_results:
                                                reordered_blocks.extend(zb)
                                                reordered_crops += zc
                                                if not d_title and zt:
                                                    d_title = zt
                                                if not d_lang and zl:
                                                    d_lang = zl
                                            if native_text:
                                                _restore_from_text_layer(
                                                    reordered_blocks,
                                                    native_text,
                                                    pnum,
                                                    pnum == selected_pages[0],
                                                    stripped_artifacts=item["stripped_artifacts"],
                                                )
                                            new_inv = compute_column_inversion_rate(col_layout, reordered_blocks)
                                            old_rec = compute_word_recall(native_text, page_blocks)[0] if native_text else 1.0
                                            new_rec = compute_word_recall(native_text, reordered_blocks)[0] if native_text else 1.0
                                            if reordered_blocks and new_inv < inv_rate and new_rec >= old_rec - 0.03:
                                                print(
                                                    f"[extractor] page {pnum} column-zone recovery accepted "
                                                    f"(inversion {inv_rate:.2f} -> {new_inv:.2f}, recall {old_rec:.3f} -> {new_rec:.3f})."
                                                )
                                                page_blocks = reordered_blocks
                                                cropped_here = reordered_crops
                                    except Exception as col_exc:
                                        print(f"[extractor] page {pnum} column-zone recovery failed: {col_exc}")

                            recall: float | None = None
                            num_recall: float | None = None
                            hallucinated_nums: list[str] = []
                            nw = raw_page_words
                            ew = ext_word_count
                            nn = 0
                            # Apply deterministic `figure_kind` filtering AFTER `_has_giant_unocred_figure`
                            # and completeness retries have finished so giant un-OCR'd scans are never masked.
                            _backfill_scanned_correspondence_figure_kinds(
                                page_blocks,
                                is_scanned_page=bool(pq.is_scanned_like or pq.has_embedded_scan_candidate),
                            )
                            mark_non_informational_figures_decorative(page_blocks)
                            cropped_here = sum(
                                1 for b in page_blocks if isinstance(b, FigureBlock) and not b.is_decorative and b.local_path
                            )

                            if native_text and not was_two_up:
                                recall, nw, ew, missing_w = compute_word_recall(native_text, page_blocks)
                                num_recall, nn, _, missing_n = compute_numeric_recall(native_text, page_blocks)
                                hallucinated_nums = compute_numeric_hallucinations(native_text, page_blocks)
                                needs_retry = (
                                    recall < settings.WORD_RECALL_THRESHOLD
                                    or num_recall < NUMERIC_RECALL_THRESHOLD
                                    or len(hallucinated_nums) > 0
                                )
                                if needs_retry and settings.GEMINI_FALLBACK_MODEL:
                                    try:
                                        raw_retry = await _extract_page_with_gemini(
                                            gemini_client,
                                            settings.GEMINI_FALLBACK_MODEL,
                                            pnum,
                                            item["sub_pngs"][0],
                                            native_text,
                                            item["native_links"],
                                            native_widgets=item.get("prompt_widgets"),
                                            missing_words_hint=missing_w if recall < settings.WORD_RECALL_THRESHOLD else None,
                                            missing_numbers_hint=missing_n if num_recall < NUMERIC_RECALL_THRESHOLD else None,
                                            hallucinated_numbers_hint=hallucinated_nums or None,
                                            expected_table_cols=item["est_cols"],
                                        )
                                        retry_blocks = _convert_raw_blocks(
                                            pnum, raw_retry.blocks, native_text=native_text, incomplete_reads=incomplete_reads,
                                        )
                                        _restore_from_text_layer(
                                            retry_blocks,
                                            native_text,
                                            pnum,
                                            pnum == selected_pages[0],
                                            stripped_artifacts=item["stripped_artifacts"],
                                        )
                                        r_rec, r_nw, r_ew, _ = compute_word_recall(native_text, retry_blocks)
                                        r_num, r_nn, _, _ = compute_numeric_recall(native_text, retry_blocks)
                                        r_hal = compute_numeric_hallucinations(native_text, retry_blocks)
                                        cur_score = recall + num_recall - 0.05 * len(hallucinated_nums)
                                        new_score = r_rec + r_num - 0.05 * len(r_hal)
                                        # Recovering a few dates must not replace a readable page with
                                        # a fragment. Preserve the established word and column quality.
                                        if (
                                            new_score >= cur_score
                                            and r_rec >= min(recall, settings.WORD_RECALL_THRESHOLD)
                                            and r_num >= num_recall
                                            and retains_structure(page_blocks, retry_blocks, col_layout)
                                        ):
                                            cropped_here = crop_figures_from_image(
                                                item["sub_images"][0], retry_blocks, figures_dir
                                            )
                                            mark_non_informational_figures_decorative(retry_blocks)
                                            cropped_here = sum(
                                                1
                                                for b in retry_blocks
                                                if isinstance(b, FigureBlock) and not b.is_decorative and b.local_path
                                            )
                                            page_blocks = retry_blocks
                                            recall, nw, ew, num_recall, nn, hallucinated_nums = (
                                                r_rec,
                                                r_nw,
                                                r_ew,
                                                r_num,
                                                r_nn,
                                                r_hal,
                                            )
                                            d_title = raw_retry.detected_title or d_title
                                            d_lang = raw_retry.detected_lang or d_lang
                                        elif missing_n and (prefix := confirmed_prefix(native_text, page_blocks, retry_blocks)):
                                            page_blocks.insert(0, prefix)
                                            recall, nw, ew, _ = compute_word_recall(native_text, page_blocks)
                                            num_recall, nn, _, _ = compute_numeric_recall(native_text, page_blocks)
                                            hallucinated_nums = compute_numeric_hallucinations(native_text, page_blocks)
                                    except Exception:
                                        pass

                            low_warn = bool(
                                still_incomplete
                                or needs_strip_review
                                or len(hallucinated_nums) > 0
                                or (recall is not None and recall < settings.WORD_RECALL_THRESHOLD)
                                or (num_recall is not None and num_recall < NUMERIC_RECALL_THRESHOLD)
                                or pq.trust in ("untrusted_mojibake", "untrusted_dirty_ocr", "none_vector_text")
                            )
                            effective_is_scanned = bool(
                                pq.is_scanned_like
                                or (
                                    pq.has_embedded_scan_candidate
                                    and ext_word_count >= max(25, raw_page_words * 3)
                                )
                            )
                            meta = PageMeta(
                                page=pnum,
                                is_scanned=effective_is_scanned,
                                text_layer_trust=pq.trust,
                                word_recall=recall,
                                numeric_recall=num_recall,
                                low_recall_warning=low_warn,
                                native_word_count=nw,
                                native_number_count=nn,
                                extracted_word_count=ew,
                                rotation_applied=rot_applied,
                                was_two_up_split=was_two_up,
                            )
                            batch_results[pnum] = (page_blocks, meta, d_title, d_lang, cropped_here)

                completed_count += 1
                if progress_callback is not None:
                    try:
                        await progress_callback(completed_count, len(selected_pages))
                    except Exception:
                        pass

            await asyncio.gather(*[_process_item(it) for it in batch_items])

            # Collect ordered results for this batch & upload cropped figures immediately
            batch_item_by_page = {it["page_num"]: it for it in batch_items}
            for pnum in batch_pages:
                p_blocks, p_meta, p_title, p_lang, p_cropped = batch_results[pnum]
                b_item = batch_item_by_page.get(pnum, {})
                scan_readback.check(doc[pnum - 1], p_blocks, p_meta)
                try:
                    prior_grid = restore_tables(doc[pnum - 1], p_blocks, p_meta, prior_grid)
                except Exception as exc:
                    prior_grid = None
                    print(f"[extractor] table geometry unavailable on page {pnum}: {type(exc).__name__}")
                if use_gemini:
                    check_passages(p_blocks, p_meta, b_item.get("native_text"))
                if b_item["pq"].has_math_notation:
                    notation_pages.add(pnum)
                if not b_item.get("was_two_up") and not p_meta.is_scanned and b_item.get("sub_images"):
                    try:
                        p_cropped += recover_vector_plot_figures(
                            doc[pnum - 1], p_blocks, b_item["sub_images"][0], figures_dir
                        )
                    except Exception as exc:
                        print(f"[extractor] vector plot figure recovery skipped on page {pnum}: {type(exc).__name__}")
                figures_cropped += p_cropped
                if p_meta.low_recall_warning or p_meta.is_scanned:
                    flagged_pages.append(pnum)
                if len(title_votes) < 3 and p_title and p_title.strip():
                    title_votes.append(p_title.strip())
                if len(all_meta) < 3 and p_lang and p_lang.strip():
                    lang_votes[sanitize_lang(p_lang)] += 1

                # Upload cropped figures to R2 via prefix URL immediately (zero base64 in ast.json!)
                if asset_upload_prefix_url:
                    for blk in p_blocks:
                        if isinstance(blk, FigureBlock) and blk.local_path:
                            lp = Path(blk.local_path)
                            if lp.exists():
                                subkey = f"figures/{blk.id}.png"
                                if not await _upload_asset(asset_upload_prefix_url, subkey, lp.read_bytes(), "image/png"):
                                    raise RuntimeError(f"Could not save an image from page {pnum}. Please retry.")
                                blk.image_r2_key = subkey
                                blk.image_data_uri = None

                # Ground & narrow links BEFORE style transfer so unlinked spans recover source bold/colour/quotes
                try:
                    page_native_links = [] if b_item.get("was_two_up") else (b_item.get("native_links") or [])
                    reconcile_page_links(p_blocks, page_native_links)
                    if b_item.get("native_text") and not b_item.get("was_two_up"):
                        check_panels(doc[pnum - 1].get_text(), p_blocks, page_native_links, p_meta)
                except Exception as exc:
                    print(f"[extractor] link reconciliation skipped on page {pnum}: {exc}")

                if pnum in native_style_pages and not p_meta.is_scanned:
                    try:
                        apply_native_styles(p_blocks, native_word_styles(doc[pnum - 1]))
                    except Exception as exc:  # the look is a bonus, never a reason to fail
                        print(f"[extractor] style transfer skipped on page {pnum}: {exc}")

                try:
                    p_widget_pairs = widget_fields_by_page.get(pnum, [])
                    p_words = (
                        (doc[pnum - 1].get_text("words") or [])
                        if (not b_item.get("was_two_up") and not p_meta.is_scanned)
                        else None
                    )
                    enrich_extracted_fields_from_widgets(
                        p_blocks,
                        [sp for _, sp in p_widget_pairs],
                        page_text=b_item.get("native_text") if not b_item.get("was_two_up") else None,
                        page_words=p_words,
                    )
                    if use_gemini and p_widget_pairs and p_words:
                        recover_printed_fields(
                            p_blocks, [sp for _, sp in p_widget_pairs], p_words, b_item.get("native_text") or ""
                        )
                    # Do NOT inject duplicate `source_field=True` shadow blocks (they bloat ast.json and
                    # desync web-form.html from Review Studio edits). Only fall back to native widget
                    # blocks when an AcroForm page extracted zero FormFieldBlocks and zero `___` blanks.
                    if p_widget_pairs:
                        page_has_extracted_controls = any(
                            isinstance(b, FormFieldBlock)
                            or (
                                isinstance(b, ParagraphBlock)
                                and "___" in "".join(r.text or "" for r in b.runs if not r.math_latex)
                            )
                            for b in p_blocks
                        )
                        if not page_has_extracted_controls:
                            unseen = [
                                (y, sp)
                                for y, sp in p_widget_pairs
                                if not sp["name"] or sp["name"] not in source_field_names
                            ]
                            source_field_names.update(sp["name"] for _, sp in unseen if sp["name"])
                            for w_i, (_, sp) in enumerate(unseen, start=1):
                                p_blocks.append(
                                    _to_block(sp, pnum, f"p{pnum}-ff{w_i}", source_field=False)
                                )
                except Exception as exc:  # the web form falls back to the fields the reading found
                    print(f"[extractor] source form fields skipped on page {pnum}: {exc}")

                try:
                    if p_widget_pairs:
                        recover_native_inputs(doc[pnum - 1], p_blocks, p_meta)
                    else:
                        if use_gemini:
                            recover_boxed_prompts(doc[pnum - 1], p_blocks, p_meta)
                        recover_printed_choices(doc[pnum - 1], p_blocks, p_meta, b_item.get("native_text"))
                        qualify_symbol_fields(p_blocks, b_item.get("native_text"))
                except Exception as exc:
                    print(f"[extractor] form geometry unavailable on page {pnum}: {type(exc).__name__}")
                    p_meta.review_warnings.append("Check the form labels and fields against the original page.")
                try:
                    check_layout(doc[pnum - 1], p_blocks, p_meta, b_item.get("native_text"))
                except Exception as exc:
                    print(f"[extractor] source layout unavailable on page {pnum}: {type(exc).__name__}")
                    p_meta.review_warnings.append("Compare tables and graphics with the original page.")
                if not p_meta.is_blank and not p_blocks:
                    raise ValueError(
                        f"Could not extract content from page {pnum} after retries. "
                        "Check the original page or try a clearer copy."
                    )
                all_blocks.extend(p_blocks)
                all_meta.append(p_meta)

            # Explicitly drop batch image buffers before moving to the next 5-page batch
            batch_items.clear()

        doc_title = title_votes[0] if title_votes else ((doc.metadata or {}).get("title") or None)
        doc_lang = lang_votes.most_common(1)[0][0] if lang_votes else "en"
        try:
            document_style = detect_document_style(doc, native_style_pages)
        except Exception as exc:
            print(f"[extractor] style detection skipped: {exc}")
    finally:
        doc.close()

    # Globally filter recurring corner watermarks/stamps (e.g. ERIC/JSTOR), repeated logos,
    # and thin scanner border artifacts across ALL document types (not just slide decks).
    deduplicate_repeated_logos_and_stamps(all_blocks, total_pages=len(selected_pages))

    # Determine document orientation & mode
    is_slides = (
        len(selected_pages) >= 2
        and (slide_aspect_count / max(1, len(selected_pages))) >= 0.70
        and max_table_cols_seen < 6
    )
    has_form_fields = any(isinstance(b, FormFieldBlock) for b in all_blocks) or any(
        bool(v) for v in widget_fields_by_page.values()
    )
    if is_slides:
        orientation = "slides_16_9"
        document_mode = "slides"
    elif has_form_fields:
        orientation = "portrait"
        document_mode = "web_form"
    elif max_table_cols_seen >= 6:
        orientation = "portrait"
        document_mode = "wide_table"
    else:
        orientation = "portrait"
        document_mode = "standard"

    stitched_blocks = _stitch_cross_page_blocks(all_blocks)
    has_inline_contents = any(
        isinstance(b, HeadingBlock) and _CONTENTS_HEADING_RE.match((b.text or "").strip())
        for b in stitched_blocks
    )

    raw_ast = DocumentAST(
        title=(
            doc_title
            or re.sub(r"\.pdf$", "", filename, flags=re.I).replace("_", " ").strip()
            or "Accessible Document"
        ),
        lang=doc_lang,
        source_filename=filename,
        orientation=orientation,  # type: ignore[arg-type]
        document_mode=document_mode,  # type: ignore[arg-type]
        has_toc=(len(bookmarks) >= 3 and not has_inline_contents),
        bookmarks=bookmarks,
        page_image_paths=sorted(page_image_paths),
        page_range_start=range_start,
        page_range_end=range_end,
        flagged_pages=sorted(set(flagged_pages)),
        pages_meta=all_meta,
        blocks=stitched_blocks,
        style=document_style,
    )
    normalized = normalize_ast(raw_ast, repair_mode=False, keep_decorative_figures=True)
    if not any(b.id != "p-empty-fallback" and not getattr(b, "is_decorative", False) for b in normalized.blocks):
        raise ValueError("No readable content was recovered. Check the selected pages and try a clearer copy.")
    recount_fidelity(
        normalized.pages_meta,
        normalized.blocks,
        cleaned_text_by_page,
        normalized.title,
        selected_pages[0],
    )

    flag_field_gaps(normalized, prompt_widgets_by_page, incomplete_reads)
    flag_flattened_grids(normalized.pages_meta, normalized.blocks)
    flag_math_pages(normalized.pages_meta, normalized.blocks, notation_pages)
    normalized.flagged_pages = sorted(
        set(normalized.flagged_pages) | {m.page for m in normalized.pages_meta if m.low_recall_warning or m.review_warnings}
    )
    recalls = [m.word_recall for m in normalized.pages_meta if m.word_recall is not None]
    min_recall = min(recalls) if recalls else None

    return normalized, min_recall, figures_cropped
