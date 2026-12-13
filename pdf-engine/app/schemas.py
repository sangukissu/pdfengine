from __future__ import annotations

from typing import Annotated, Any, Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator


# ==============================================================================
# Strict DocumentAST v2 Schema (Single Source of Truth for Extraction, UI & Compilers)
# ==============================================================================


class TextRun(BaseModel):
    text: str = ""
    bold: bool = False
    italic: bool = False
    code: bool = False
    href: Optional[str] = None
    sup: bool = False
    sub: bool = False
    math_latex: Optional[str] = None
    math_spoken: Optional[str] = None
    footnote_text: Optional[str] = None
    lang: Optional[str] = None
    # Original text colour ("#rrggbb") when the source PDF used colour for emphasis.
    # Only chromatic colours are kept (never black/grey); compilers darken it to meet
    # 4.5:1 contrast and add bold so the emphasis never depends on colour alone.
    color: Optional[str] = None


class HeadingBlock(BaseModel):
    type: Literal["heading"] = "heading"
    id: str
    page: int = 1
    level: int = Field(ge=1, le=6)
    text: str


class ParagraphBlock(BaseModel):
    type: Literal["paragraph"] = "paragraph"
    id: str
    page: int = 1
    runs: list[TextRun] = Field(default_factory=list)


class ListItem(BaseModel):
    indent: int = Field(default=0, ge=0, le=4)
    ordered: Optional[bool] = None
    runs: list[TextRun] = Field(default_factory=list)
    # Explicit item number from the source ("7." -> 7, "c)" -> 3), so a list that
    # continues across a page break keeps its original numbering.
    number: Optional[int] = Field(default=None, ge=0, le=100000)


class ListBlock(BaseModel):
    type: Literal["list"] = "list"
    id: str
    page: int = 1
    ordered: bool = False
    items: list[ListItem] = Field(default_factory=list)
    # Typst-style numbering pattern of the source labels ("[1]", "(1)", "1)", "a.",
    # "1.a." for nested levels). None means the default "1.".
    numbering: Optional[str] = None

    @field_validator("items", mode="before")
    @classmethod
    def _coerce_legacy_list_items(cls, value: Any) -> Any:
        if not isinstance(value, list):
            return value
        coerced: list[Any] = []
        for item in value:
            if isinstance(item, list):
                coerced.append({"indent": 0, "ordered": None, "runs": item})
            else:
                coerced.append(item)
        return coerced


class TableCell(BaseModel):
    text: str = ""
    runs: Optional[list[TextRun]] = None
    colspan: int = Field(default=1, ge=1, le=20)
    rowspan: int = Field(default=1, ge=1, le=20)
    is_header: bool = False
    header_scope: Literal["col", "row", "both", "none"] = "none"


class TableBlock(BaseModel):
    type: Literal["table"] = "table"
    id: str
    page: int = 1
    caption: Optional[str] = None
    summary: Optional[str] = None
    header_rows: int = Field(default=1, ge=0, le=5)
    has_row_headers: bool = False
    force_landscape: Optional[bool] = None
    rows: list[list[TableCell]] = Field(default_factory=list)


FigureKind = Literal[
    "chart",
    "diagram",
    "photo",
    "map",
    "logo",
    "seal_stamp",
    "signature",
    "letterhead",
    "decorative",
]


class FigureBlock(BaseModel):
    type: Literal["figure"] = "figure"
    id: str
    page: int = 1
    r2_key: Optional[str] = None
    image_r2_key: Optional[str] = None  # relative "figures/{id}.png"
    local_path: Optional[str] = None
    image_data_uri: Optional[str] = None
    bbox: Optional[list[float]] = None  # [ymin, xmin, ymax, xmax] normalized 0-1000
    alt_text: str = ""
    caption: Optional[str] = None
    figure_kind: Optional[FigureKind] = None
    is_decorative: bool = False
    needs_human_alt_review: bool = False


class MathBlock(BaseModel):
    type: Literal["math"] = "math"
    id: str
    page: int = 1
    latex: str
    spoken_alt: str
    display: bool = True


class QuoteBlock(BaseModel):
    type: Literal["quote"] = "quote"
    id: str
    page: int = 1
    runs: list[TextRun] = Field(default_factory=list)


class CodeBlock(BaseModel):
    type: Literal["code"] = "code"
    id: str
    page: int = 1
    language: Optional[str] = None
    code: str


class FormFieldBlock(BaseModel):
    type: Literal["form_field"] = "form_field"
    id: str
    page: int = 1
    field_name: str
    label: str
    field_type: Literal[
        "text",
        "textarea",
        "checkbox",
        "radio",
        "select",
        "date",
        "signature",
        "email",
        "tel",
        "number",
    ] = "text"
    required: bool = False
    options: list[str] = Field(default_factory=list)
    section: Optional[str] = None
    help_text: Optional[str] = None
    value: Optional[str] = None
    # Copied from the source PDF's own fillable field (AcroForm). These make the fillable web
    # form complete; the rebuilt PDF and web page draw the fields the reading found instead.
    source_field: bool = False
    # True when `label` was synthesized/inferred for `/TU` + HTML `<label>` accessibility only
    # and does NOT exist as printed text on the original page (never rendered as visible body copy).
    hide_label: bool = False


Block = Annotated[
    Union[
        HeadingBlock,
        ParagraphBlock,
        ListBlock,
        TableBlock,
        FigureBlock,
        MathBlock,
        QuoteBlock,
        CodeBlock,
        FormFieldBlock,
    ],
    Field(discriminator="type"),
]


class BookmarkItem(BaseModel):
    title: str
    level: int = Field(default=1, ge=1, le=6)
    page: int = Field(default=1, ge=1)


class PageMeta(BaseModel):
    page: int
    native_input_count: int | None = None
    is_scanned: bool = False
    text_layer_trust: Optional[str] = None
    word_recall: Optional[float] = None
    numeric_recall: Optional[float] = None
    low_recall_warning: bool = False
    native_word_count: int = 0
    # Numbers in the page's own text layer; with numeric_recall it gives "N of M numbers match".
    native_number_count: int = 0
    extracted_word_count: int = 0
    rotation_applied: int = 0
    was_two_up_split: bool = False
    is_blank: bool = False
    ocr_warnings: list[str] = Field(default_factory=list)
    review_warnings: list[str] = Field(default_factory=list)


class DocumentStyle(BaseModel):
    """The source PDF's look, measured from its text layer, so the rebuilt file reads as the same document."""

    font_family: Literal["serif", "sans"] = "sans"
    body_size_pt: Optional[float] = Field(default=None, ge=6, le=24)
    justify: bool = False
    paper: Optional[Literal["us-letter", "a4", "us-legal"]] = None


class DocumentAST(BaseModel):
    title: str
    lang: str = "en"
    author: Optional[str] = None
    source_filename: Optional[str] = None
    orientation: Literal["portrait", "landscape", "slides_16_9"] = "portrait"
    document_mode: Literal["standard", "slides", "web_form", "wide_table"] = "standard"
    has_toc: bool = False
    bookmarks: list[BookmarkItem] = Field(default_factory=list)
    page_image_paths: list[str] = Field(default_factory=list)
    page_range_start: Optional[int] = None
    page_range_end: Optional[int] = None
    flagged_pages: list[int] = Field(default_factory=list)
    pages_meta: list[PageMeta] = Field(default_factory=list)
    blocks: list[Block] = Field(default_factory=list)
    style: Optional[DocumentStyle] = None


# ==============================================================================
# Audit & Validation Models
# ==============================================================================


class VeraPdfFailedRule(BaseModel):
    specification: str = "ISO 14289-1"
    clause: str
    test_number: int = 1
    description: str
    plain_english: str
    failed_checks: int = 1


class VeraPdfSummary(BaseModel):
    engine: str = "veraPDF"
    profile: str = "PDF/UA-1 (ISO 14289-1)"
    is_compliant: bool
    passed_rules: int = 0
    failed_rules_count: int = 0
    passed_checks: int = 0
    failed_checks: int = 0
    failed_rules: list[VeraPdfFailedRule] = Field(default_factory=list)


class CanvasAllyCheck(BaseModel):
    key: str
    label: str
    passed: bool
    severity: Literal["critical", "major", "minor", "pass"]
    detail: str


class AuditWarning(BaseModel):
    code: str
    severity: Literal["warning", "info", "blocker"]
    title: str
    message: str


class TriageResult(BaseModel):
    tier: Literal["green", "yellow", "red"]
    mode: str
    can_remediate: bool
    requires_owner_ack: bool = False
    recommended_preview_page: int = 1
    max_pages_per_job: int = 50
    headline: str
    explanation: str
    warnings: list[str] = Field(default_factory=list)
    detected_categories: list[str] = Field(default_factory=list)
    detected_scripts: list[str] = Field(default_factory=list)
    has_unsupported_scripts: bool = False
    max_table_cols_estimate: int = 0
    map_page_numbers: list[int] = Field(default_factory=list)
    blank_page_numbers: list[int] = Field(default_factory=list)
    rotated_page_numbers: list[int] = Field(default_factory=list)
    two_up_page_numbers: list[int] = Field(default_factory=list)
    mojibake_page_numbers: list[int] = Field(default_factory=list)
    dirty_ocr_page_numbers: list[int] = Field(default_factory=list)
    vector_text_page_numbers: list[int] = Field(default_factory=list)
    form_field_count_estimate: int = 0
    is_flat_form: bool = False


class AuditReport(BaseModel):
    page_count: int
    file_size_bytes: int
    sha256: str
    is_encrypted: bool = False
    is_scanned: bool = False
    scanned_pages: int = 0
    is_form_pdf: bool = False
    is_tagged: bool = False
    has_title: bool = False
    has_lang: bool = False
    detected_title: Optional[str] = None
    detected_lang: Optional[str] = None
    image_count: int = 0
    score_0_100: int = 0
    verapdf: VeraPdfSummary
    canvas_ally_checks: list[CanvasAllyCheck] = Field(default_factory=list)
    warnings: list[AuditWarning] = Field(default_factory=list)
    page1_thumbnail_data_uri: Optional[str] = None
    triage: Optional[TriageResult] = None
    has_xfa: bool = False
    has_portfolio: bool = False
    has_signatures: bool = False
    is_owner_restricted: bool = False
    verapdf_skipped_reason: Optional[str] = None
    page1_thumbnail_path: Optional[str] = None
    recommended_preview_thumbnail_path: Optional[str] = None
    # Cost meter for this run (app/metering.py): Gemini tokens + container time
    meter: Optional[dict[str, Any]] = None


# ==============================================================================
# HTTP API Request / Response Payloads
# ==============================================================================


class AuditRequest(BaseModel):
    document_id: str
    source_url: str
    filename: str = "document.pdf"
    asset_upload_prefix_url: Optional[str] = None


class JobAcceptedResponse(BaseModel):
    accepted: bool = True
    document_id: str
    job_type: Literal["extract", "compile"]


class PreviewRequest(BaseModel):
    document_id: str
    source_url: str
    filename: str = "document.pdf"
    page: int = Field(default=1, ge=1)
    asset_upload_prefix_url: Optional[str] = None


class PreviewResponse(BaseModel):
    document_id: str
    page: int
    preview_html: str
    preview_r2_key: Optional[str] = None
    preview_verapdf: Optional[VeraPdfSummary] = None
    ast: DocumentAST
    meter: Optional[dict[str, Any]] = None


class ExtractRequest(BaseModel):
    document_id: str
    source_url: str
    filename: str = "document.pdf"
    preview_page_1_only: bool = False
    preview_page: Optional[int] = None
    page_range_start: Optional[int] = None
    page_range_end: Optional[int] = None
    ast_upload_url: Optional[str] = None
    asset_upload_prefix_url: Optional[str] = None
    figure_upload_urls: dict[str, str] = Field(default_factory=dict)
    figure_read_base_url: Optional[str] = None
    callback_url: Optional[str] = None
    callback_secret: Optional[str] = None


class ExtractResponse(BaseModel):
    document_id: str
    status: Literal["review_ready", "preview_ready", "failed"]
    page_count: int
    word_recall_min: Optional[float] = None
    ast: DocumentAST
    preview_html: Optional[str] = None
    preview_verapdf: Optional[VeraPdfSummary] = None
    figures_extracted: int = 0
    error: Optional[str] = None
    meter: Optional[dict[str, Any]] = None


class CompileRequest(BaseModel):
    document_id: str
    source_url: Optional[str] = None
    page_range_start: int = Field(default=1, ge=1)
    page_range_end: Optional[int] = Field(default=None, ge=1)
    ast: Optional[DocumentAST] = None
    ast_read_url: Optional[str] = None
    asset_read_prefix_url: Optional[str] = None
    asset_upload_prefix_url: Optional[str] = None
    output_version: int = 1
    filename: str = "document.pdf"
    source_sha256: Optional[str] = None
    audit_before_failed_checks: Optional[int] = None
    before_failed_checks: Optional[int] = None
    figure_download_urls: dict[str, str] = Field(default_factory=dict)
    output_upload_urls: dict[str, str] = Field(default_factory=dict)
    callback_url: Optional[str] = None
    callback_secret: Optional[str] = None


class DeliveryFinding(BaseModel):
    code: Literal["text", "numbers", "links", "fields", "choices", "tables", "figures", "unreadable"]
    pages: list[int]
    outputs: list[Literal["pdf", "html", "form", "canvas"]]


class DeliveryAudit(BaseModel):
    pages_compared: int
    pages_blank: int
    findings: list[DeliveryFinding] = Field(default_factory=list)


class CompileResponse(BaseModel):
    document_id: str
    delivery_audit: Optional[DeliveryAudit] = None
    verified_zero_errors: bool
    repair_pass_used: bool = False
    verapdf_after: VeraPdfSummary
    canvas_ally_passed: int = 0
    canvas_ally_total: int = 8
    output_version: int = 1
    output_keys: dict[str, str] = Field(default_factory=dict)
    pdf_sha256: Optional[str] = None
    pdf_size_bytes: int = 0
    html_size_bytes: int = 0
    canvas_html_size_bytes: int = 0
    webform_size_bytes: int = 0
    certificate_size_bytes: int = 0
    zip_size_bytes: int = 0
    error: Optional[str] = None
    meter: Optional[dict[str, Any]] = None
