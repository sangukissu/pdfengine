"""
What the source PDF itself knows and the reading of the page can lose.

The model reads a picture of each page. A born-digital PDF also carries its own text and, for
fillable forms, its own field list. These helpers copy three things back from there, all
without another model call:

* the fillable fields (AcroForm), so the web form has every field the original has;
* the typed labels of legal lists ("(1)", "(A)", "(ii)") that the model dropped;
* a form's identifier ("AO 88 (Rev. 02/14)") when the model left the page header out;
* page-edge artifact cleanup for margin headers/footers/page numbers already stripped by text quality;
* hyperlink grounding and narrowing against the page's real link annotations and printed URLs/emails.
"""

from __future__ import annotations

import re

import fitz

from app.schemas import (
    Block,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TextRun,
)
from app.text_quality import is_bates_or_page_number

# --------------------------------------------------------------------------------------------
# Fillable fields
# --------------------------------------------------------------------------------------------

_FORMAT_HINT_RE = re.compile(r"(?i)\b(?:format|mm\s*/\s*dd|dd\s*/\s*mm|yyyy|hh?:mm)\b")
_TIME_HINT_RE = re.compile(r"(?i)\bh{1,2}\s*:\s*mm\b")
_SIG_RE = re.compile(r"(?i)(?:^|[\s_.\-])sig(?:nature)?(?:$|[\s_.\-])|signature")
_STEM_RE = re.compile(r"[\s_.\-]*\d+$")

_FF_MULTILINE = 1 << 12
_FF_REQUIRED = 1 << 1
_FF_READONLY = 1 << 0
_CALC_ZERO_RE = re.compile(r"^\$?\s*0+(?:\.0+)?\s*$")


def _clean(text: str | None) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def _balance_parens(text: str) -> str:
    """Drop brackets that close nothing or never close: "Name) of Plaintiff" -> "Name of Plaintiff"."""
    out: list[str] = []
    open_at: list[int] = []
    for ch in text:
        if ch == "(":
            open_at.append(len(out))
            out.append(ch)
        elif ch == ")":
            if open_at:
                open_at.pop()
                out.append(ch)
        else:
            out.append(ch)
    for i in reversed(open_at):
        out.pop(i)
    return re.sub(r"\s{2,}", " ", "".join(out)).strip()


def _humanize_name(name: str) -> str:
    """ "Testimony_DateTime" -> "Testimony date time"; "Server.Name" -> "Server name"."""
    text = re.sub(r"([a-z])([A-Z])", r"\1 \2", name or "")
    text = _STEM_RE.sub("", re.sub(r"[_.\-]+", " ", text)).strip()
    words = text.split()
    if not words:
        return ""
    return " ".join([words[0][:1].upper() + words[0][1:].lower()] + [w.lower() for w in words[1:]])


def _words_right_of(
    words: list[tuple],
    rect: fitz.Rect,
    max_words: int = 14,
    *,
    stop_at_colon: bool = True,
) -> str:
    """The text printed just right of a box on its line: a checkbox's own caption."""
    mid = (rect.y0 + rect.y1) / 2
    # The widget is often wider than the printed box: the caption can start inside it, right
    # after the box glyph (which extracts as a stray symbol). Start at the first real word.
    line = sorted(
        (w for w in words if abs((w[1] + w[3]) / 2 - mid) < 6 and w[0] >= rect.x0 - 1),
        key=lambda w: w[0],
    )
    while line and not re.search(r"\w", line[0][4]):
        line.pop(0)
    picked: list[str] = []
    last_x = max(rect.x1, line[0][0]) if line else rect.x1
    for w in line:
        if w[0] - last_x > 14 or len(picked) >= max_words:
            break
        picked.append(w[4])
        last_x = max(last_x, w[2])
        if stop_at_colon and w[4].endswith(":"):
            break
    return _clean(" ".join(picked)).rstrip(":").strip()


def _caption_left_of(words: list[tuple], rect: fitz.Rect) -> str | None:
    """A short printed caption ending in ":" just left of the box ("Date:"), if there is one."""
    mid = (rect.y0 + rect.y1) / 2
    line = sorted(
        (w for w in words if abs((w[1] + w[3]) / 2 - mid) < 6 and w[2] <= rect.x0 + 2),
        key=lambda w: -w[2],
    )
    picked: list[str] = []
    edge = rect.x0
    for w in line:
        max_gap = 64 if not picked else 14
        if edge - w[2] > max_gap or len(picked) >= 7:
            break
        picked.insert(0, w[4])
        edge = w[0]
    text = _clean(" ".join(picked))
    if text.endswith(":") and 1 <= len(text.split()) <= 6 and re.search(r"[A-Za-z]{2}", text):
        return text.rstrip(":").strip()
    return None


def _widget_spec(w: fitz.Widget, words: list[tuple]) -> dict | None:
    """One widget as a plain field description, or None for widgets nobody fills in (buttons)."""
    if w.field_type == fitz.PDF_WIDGET_TYPE_BUTTON:
        return None  # Print / Save / Reset push buttons
    name = _clean(w.field_name)
    tooltip = _balance_parens(_clean(w.field_label))
    flags = int(getattr(w, "field_flags", 0) or 0)

    hint = tooltip if tooltip and _FORMAT_HINT_RE.search(tooltip) else None
    if hint or not tooltip or len(tooltip) > 80:
        label = _caption_left_of(words, fitz.Rect(w.rect)) or _humanize_name(name) or tooltip
        help_text = hint or (tooltip if tooltip and tooltip != label else None)
    else:
        label, help_text = tooltip, None

    if w.field_type == fitz.PDF_WIDGET_TYPE_SIGNATURE:
        ftype = "signature"
    elif w.field_type == fitz.PDF_WIDGET_TYPE_CHECKBOX:
        ftype = "checkbox"
    elif w.field_type == fitz.PDF_WIDGET_TYPE_RADIOBUTTON:
        ftype = "radio"
    elif w.field_type in (fitz.PDF_WIDGET_TYPE_COMBOBOX, fitz.PDF_WIDGET_TYPE_LISTBOX):
        ftype = "select"
    elif _SIG_RE.search(name) or _SIG_RE.search(tooltip):
        ftype = "signature"
    elif hint and not _TIME_HINT_RE.search(hint) and re.search(r"(?i)yyyy", hint):
        ftype, help_text = "date", None  # the browser's date picker replaces the typed format
    elif flags & _FF_MULTILINE:
        ftype = "textarea"
    else:
        ftype = "text"

    options: list[str] = []
    try:
        for ch in getattr(w, "choice_values", None) or []:
            val = ch[-1] if isinstance(ch, (list, tuple)) and ch else ch
            if val and str(val).strip():
                options.append(str(val).strip())
    except Exception:
        pass

    value = getattr(w, "field_value", None)
    value = _clean(str(value)) if value not in (None, "", False, "Off") else None
    on_state = None
    if ftype in ("checkbox", "radio"):
        try:
            on_state = w.on_state()
        except Exception:
            on_state = None
        on_state = None if on_state in (None, True, False, "Off") else str(on_state)
        if value in ("True", "Yes", "On") or (on_state and value == on_state):
            value = on_state or "yes"
        else:
            value = None

    return {
        "name": name,
        "tooltip": tooltip,
        "label": label or "Field",
        "help": help_text,
        "type": ftype,
        "required": bool(flags & _FF_REQUIRED),
        "readonly": bool(flags & _FF_READONLY),
        "options": options,
        "value": value,
        "on_state": on_state,
        "rect": fitz.Rect(w.rect),
    }


def _merge_specs(specs: list[dict], words: list[tuple]) -> list[dict]:
    """
    Fold the pieces a PDF splits one answer into:
    - same-named checkboxes / radio buttons are one choice, their captions its options;
    - consecutive one-line boxes with one tooltip and one name stem ("Place_Served_1", "_2",
      "_3") are the lines of one answer box.
    """
    out: list[dict] = []
    by_name: dict[str, dict] = {}
    for sp in specs:
        if sp["type"] in ("checkbox", "radio") and sp["name"]:
            caption = _words_right_of(words, sp["rect"]) or _humanize_name(sp["on_state"] or "")
            clause_prefix = _words_right_of(words, sp["rect"], max_words=12, stop_at_colon=False)
            prev = by_name.get(sp["name"])
            if prev is not None:
                if caption and caption not in prev["options"]:
                    prev["options"].append(caption)
                    prev["type"] = "radio"
                    prev.pop("clause_prefix", None)
                if sp["value"] and not prev["value"]:
                    prev["value"] = caption
                continue
            sp = dict(
                sp,
                options=[caption] if caption else [],
                clause_prefix=clause_prefix,
            )
            if sp["value"]:
                sp["value"] = caption or sp["value"]
            by_name[sp["name"]] = sp
            out.append(sp)
            continue
        prev = out[-1] if out else None
        if (
            prev is not None
            and sp["type"] in ("text", "textarea")
            and prev["type"] in ("text", "textarea")
            and sp["tooltip"]
            and sp["tooltip"] == prev["tooltip"]
            and _STEM_RE.sub("", sp["name"]) == _STEM_RE.sub("", prev["name"])
        ):
            prev["type"] = "textarea"
            if sp["value"]:
                prev["value"] = _clean(f"{prev['value'] or ''} {sp['value']}")
            continue
        out.append(sp)
    # A lone checkbox whose caption is its question reads better as the label itself.
    for sp in out:
        if sp["type"] == "checkbox" and len(sp["options"]) == 1:
            caption = sp["options"][0]
            tip_tok = _norm_match_token(sp["tooltip"])
            cap_tok = _norm_match_token(caption)
            name_tok = _norm_match_token(_humanize_name(sp["name"]))
            if (
                not tip_tok
                or tip_tok == name_tok
                or tip_tok == cap_tok
                or (cap_tok and cap_tok.startswith(tip_tok))
            ):
                sp["label"] = caption
                sp["options"] = []
    return out


def widget_fields(page: fitz.Page) -> list[tuple[float, dict]]:
    """The page's fillable fields in widget order, each with its top edge (y) in points."""
    try:
        widgets = list(page.widgets() or [])
    except Exception:
        return []
    try:
        words = page.get_text("words") or []
    except Exception:
        words = []
    specs = [sp for sp in (_widget_spec(w, words) for w in widgets) if sp is not None]
    if not specs:
        return []
    return [(sp["rect"].y0, sp) for sp in _merge_specs(specs, words)]


def _to_block(sp: dict, page_num: int, block_id: str, *, source_field: bool) -> FormFieldBlock:
    return FormFieldBlock(
        id=block_id,
        page=page_num,
        field_name=sp["name"] or block_id,
        label=sp["label"],
        field_type=sp["type"],  # type: ignore[arg-type]
        required=sp["required"],
        options=sp["options"],
        help_text=sp["help"],
        value=sp["value"],
        source_field=source_field,
    )


def native_form_fields(page: fitz.Page, page_num: int, start_idx: int = 0) -> list[FormFieldBlock]:
    """The page's own fillable fields as blocks to draw (used when the reading found none)."""
    return [
        _to_block(sp, page_num, f"p{page_num}-ff{start_idx + i + 1}", source_field=False)
        for i, (_, sp) in enumerate(widget_fields(page))
    ]


def prepare_page_widgets_in_memory(
    doc: fitz.Document, selected_pages: list[int]
) -> dict[int, list[tuple[float, dict]]]:
    """
    Snapshots real fillable AcroForm widgets on each selected page, then cleans non-content
    widget appearance artifacts from the in-memory `doc` BEFORE text extraction and vision rendering:
      1. Deletes pushbutton widgets (`Print`, `Save As...`, `Add Attachment`, `Reset`) so viewer UI
         buttons never pollute `native_text`, word-recall counts, or Gemini Vision page images.
      2. On unfilled form templates (where no input widget holds user-entered non-zero text),
         clears ReadOnly calculated zero placeholders (`0`, `0.00` in JS auto-sum boxes) so
         hardcoded `$0.00` defaults do not overwrite blank fillable fields.
    Never saves `doc` back to disk.
    """
    raw_by_page: dict[int, list[tuple[float, dict]]] = {}
    has_user_fill = False
    for pnum in selected_pages:
        page = doc[pnum - 1]
        fields = widget_fields(page)
        raw_by_page[pnum] = fields
        for _, sp in fields:
            val = sp.get("value")
            if val and not (sp.get("readonly") and _CALC_ZERO_RE.match(val)):
                has_user_fill = True

    for pnum in selected_pages:
        fields = raw_by_page.get(pnum, [])
        if not has_user_fill:
            for _, sp in fields:
                if sp.get("readonly") and sp.get("value") and _CALC_ZERO_RE.match(sp["value"]):
                    sp["value"] = None
        page = doc[pnum - 1]
        try:
            widgets = list(page.widgets() or [])
        except Exception:
            widgets = []
        for w in widgets:
            try:
                is_btn = w.field_type == fitz.PDF_WIDGET_TYPE_BUTTON
                w_flags = int(getattr(w, "field_flags", 0) or 0)
                w_val = _clean(str(getattr(w, "field_value", "") or ""))
                is_calc_zero = (
                    not has_user_fill
                    and bool(w_flags & _FF_READONLY)
                    and bool(w_val)
                    and bool(_CALC_ZERO_RE.match(w_val))
                )
                if is_btn or is_calc_zero:
                    page.delete_widget(w)
            except Exception:
                pass

    return raw_by_page


def _norm_match_token(text: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def _is_on_date_block(blk: Block) -> bool:
    if isinstance(blk, FormFieldBlock) and not blk.source_field:
        return _norm_match_token(blk.label) == "on date"
    if isinstance(blk, ParagraphBlock):
        txt = _clean("".join(r.text or "" for r in blk.runs))
        scrub = re.sub(r"[_.;:,\s]+", " ", txt).strip().lower()
        return scrub in {"on (date)", "on (date) or", "on date", "on date or"}
    return False


def _block_has_on_date(blk: Block) -> bool:
    if isinstance(blk, ParagraphBlock):
        return "on date" in _norm_match_token("".join(r.text or "" for r in blk.runs))
    if isinstance(blk, FormFieldBlock) and not blk.source_field:
        return "on date" in _norm_match_token(blk.label)
    return False


def _anchor_duplicate_inline_date_fields(
    page_blocks: list[Block],
    widget_specs: list[dict],
    page_text: str | None,
) -> None:
    """
    Uses source vertical `y0` widget anchors (and printed `page_text` order) to keep duplicate
    `on (date)` prompts on Proof-of-Service pages attached to their owning clauses (`I received...`
    and `I served...`) and never orphaned below `I returned the subpoena unexecuted because`.
    """
    if not page_blocks:
        return

    def _spec_y0(sp: dict) -> float | None:
        r = sp.get("rect")
        return float(r.y0) if r is not None and hasattr(r, "y0") else None

    choice_y0s = [
        y
        for sp in widget_specs
        if sp.get("type") in ("checkbox", "radio")
        for y in [_spec_y0(sp)]
        if y is not None
    ]
    first_choice_y0 = min(choice_y0s) if choice_y0s else None

    date_y0s = sorted(
        y
        for sp in widget_specs
        if sp.get("type") == "date" or "date" in _norm_match_token(f"{sp.get('name', '')} {sp.get('label', '')}")
        for y in [_spec_y0(sp)]
        if y is not None
    )
    unexec_y0s = [
        y
        for sp in widget_specs
        if "unexecuted" in _norm_match_token(f"{sp.get('name', '')} {sp.get('label', '')} {sp.get('tooltip', '')}")
        for y in [_spec_y0(sp)]
        if y is not None
    ]
    unexec_y0 = min(unexec_y0s) if unexec_y0s else None

    has_received_date_widget = bool(
        first_choice_y0 is not None and any(y < first_choice_y0 - 4.0 for y in date_y0s)
    )
    has_unexec_date_widget = bool(
        unexec_y0 is not None and any(-4.0 <= (y - unexec_y0) <= 70.0 for y in date_y0s)
    )
    if page_text:
        has_received_on_date_text = bool(
            re.search(
                r"I\s+received\s+this\s+subpoena\s+for\b[^’❏☐\n]{0,120}\s+on\s*\(date\)",
                re.sub(r"\s+", " ", page_text),
                re.IGNORECASE,
            )
        )
    else:
        has_received_on_date_text = False

    # 1. Locate key anchor blocks in `page_blocks`
    recv_idx: int | None = None
    served_end_idx: int | None = None
    unexec_end_idx: int | None = None
    for i, blk in enumerate(page_blocks):
        if isinstance(blk, FormFieldBlock) and blk.source_field:
            continue
        txt_tok = _norm_match_token(
            blk.label if isinstance(blk, FormFieldBlock) else _block_text(blk)
        )
        if recv_idx is None and txt_tok.startswith("i received this subpoena for"):
            recv_idx = i
        elif txt_tok.startswith("i served the subpoena"):
            served_end_idx = i
            if (
                i + 1 < len(page_blocks)
                and isinstance(page_blocks[i + 1], FormFieldBlock)
                and not page_blocks[i + 1].source_field
                and page_blocks[i + 1].hide_label
            ):
                served_end_idx = i + 1
        elif txt_tok.startswith("i returned the subpoena unexecuted"):
            unexec_end_idx = i
            if (
                i + 1 < len(page_blocks)
                and isinstance(page_blocks[i + 1], FormFieldBlock)
                and not page_blocks[i + 1].source_field
                and page_blocks[i + 1].hide_label
            ):
                unexec_end_idx = i + 1

    # 2. Pop any misplaced `on (date)` block sitting directly below `I returned the subpoena unexecuted...`
    popped_on_date: Block | None = None
    if unexec_end_idx is not None and not has_unexec_date_widget:
        cand_idx = unexec_end_idx + 1
        if cand_idx < len(page_blocks) and _is_on_date_block(page_blocks[cand_idx]):
            popped_on_date = page_blocks.pop(cand_idx)

    # 3. Ensure `I received this subpoena...` carries its `on (date)` blank when grounded by widgets/text or popped
    if recv_idx is not None:
        recv_blk = page_blocks[recv_idx]
        nxt_after_recv = page_blocks[recv_idx + 1] if recv_idx + 1 < len(page_blocks) else None
        recv_has_date = _block_has_on_date(recv_blk) or (
            nxt_after_recv is not None and _is_on_date_block(nxt_after_recv)
        )
        if not recv_has_date and (
            has_received_date_widget or has_received_on_date_text or popped_on_date is not None
        ):
            if isinstance(recv_blk, ParagraphBlock):
                raw_recv = "".join(r.text or "" for r in recv_blk.runs).rstrip(" .")
                has_name_blank = "___" in raw_recv
                suffix = " on (date) ______ ." if has_name_blank else " ______ on (date) ______ ."
                recv_blk.runs = list(recv_blk.runs)
                if recv_blk.runs and (recv_blk.runs[-1].text or "").rstrip().endswith("."):
                    recv_blk.runs[-1] = recv_blk.runs[-1].model_copy(
                        update={"text": (recv_blk.runs[-1].text or "").rstrip().rstrip(".")}
                    )
                recv_blk.runs.append(TextRun(text=suffix))
                popped_on_date = None
            elif isinstance(recv_blk, FormFieldBlock):
                ins_blk = (
                    popped_on_date
                    if isinstance(popped_on_date, FormFieldBlock)
                    else FormFieldBlock(
                        id=f"{recv_blk.id}-ondate",
                        page=recv_blk.page,
                        field_name="date_received",
                        label="on (date)",
                        field_type="date",
                    )
                )
                page_blocks.insert(recv_idx + 1, ins_blk)
                if served_end_idx is not None and served_end_idx > recv_idx:
                    served_end_idx += 1
                popped_on_date = None

    # 4. If `popped_on_date` was not consumed by `I received...`, attach it to `I served...` (before `I returned...`)
    if popped_on_date is not None and served_end_idx is not None:
        nxt_after_served = (
            page_blocks[served_end_idx + 1] if served_end_idx + 1 < len(page_blocks) else None
        )
        if nxt_after_served is None or not _is_on_date_block(nxt_after_served):
            if isinstance(popped_on_date, ParagraphBlock):
                ptxt = _clean("".join(r.text or "" for r in popped_on_date.runs))
                if "___" not in ptxt:
                    ptxt = "on (date) ______ ; or" if "or" in ptxt.lower() else "on (date) ______"
                    popped_on_date = popped_on_date.model_copy(update={"runs": [TextRun(text=ptxt)]})
            page_blocks.insert(served_end_idx + 1, popped_on_date)


_META_COLON_PREFIXES = frozenset(
    {
        "note",
        "notes",
        "notice",
        "warning",
        "caution",
        "important",
        "attention",
        "example",
        "examples",
        "format",
        "instruction",
        "instructions",
        "rule",
        "section",
        "part",
        "article",
        "chapter",
        "subject",
        "re",
        "dear",
        "step",
        "tip",
        "summary",
        "definition",
        "answer",
        "question",
        "reason",
        "status",
    }
)

_CLAUSE_STOPWORDS = frozenset(
    {
        "is",
        "are",
        "was",
        "were",
        "be",
        "been",
        "being",
        "have",
        "has",
        "had",
        "do",
        "does",
        "did",
        "will",
        "would",
        "shall",
        "should",
        "must",
        "may",
        "might",
        "can",
        "could",
        "you",
        "your",
        "we",
        "our",
        "they",
        "their",
        "he",
        "she",
        "it",
        "this",
        "that",
        "these",
        "those",
        "who",
        "whom",
        "which",
        "what",
        "when",
        "where",
        "why",
        "how",
        "please",
        "see",
        "refer",
        "commanded",
        "ordered",
        "hereby",
        "attached",
        "below",
        "above",
        "within",
        "without",
        "because",
        "unless",
        "until",
        "while",
        "during",
        "before",
        "after",
        "between",
        "through",
    }
)

_FORM_PROMPT_NOUNS = frozenset(
    {
        "name",
        "names",
        "printed",
        "title",
        "signature",
        "sign",
        "date",
        "time",
        "datetime",
        "place",
        "location",
        "address",
        "street",
        "city",
        "state",
        "province",
        "county",
        "country",
        "zip",
        "postal",
        "phone",
        "telephone",
        "tel",
        "mobile",
        "cell",
        "fax",
        "email",
        "mail",
        "room",
        "courtroom",
        "suite",
        "apt",
        "unit",
        "floor",
        "building",
        "department",
        "dept",
        "division",
        "office",
        "organization",
        "company",
        "employer",
        "agency",
        "institution",
        "school",
        "number",
        "no",
        "id",
        "identifier",
        "ssn",
        "ein",
        "tin",
        "case",
        "action",
        "docket",
        "account",
        "policy",
        "permit",
        "license",
        "badge",
        "age",
        "dob",
        "birth",
        "gender",
        "sex",
        "occupation",
        "position",
        "role",
        "rank",
        "grade",
        "amount",
        "fee",
        "total",
        "cost",
        "salary",
        "wage",
        "rate",
        "hours",
        "days",
        "applicant",
        "employee",
        "claimant",
        "patient",
        "student",
        "parent",
        "guardian",
        "witness",
        "server",
        "officer",
        "clerk",
        "attorney",
        "judge",
        "plaintiff",
        "defendant",
        "petitioner",
        "respondent",
        "recipient",
        "sender",
        "owner",
        "tenant",
        "vendor",
        "contractor",
        "supervisor",
        "manager",
        "director",
        "inspector",
        "reviewer",
        "preparer",
        "taxpayer",
        "spouse",
    }
)

_PROMPT_ABBR_DOT_RE = re.compile(
    r"\b(?:no|tel|ext|dept|apt|ste|id|ph|rm|st|ave|dr|mr|ms|mrs|jr|sr)\.",
    re.IGNORECASE,
)


def parse_colon_joined_form_prompts(raw_text: str | None) -> list[str] | None:
    """
    Detects 2..6 short noun-phrase form prompts joined by colons into a single line or field label
    (with or without a trailing colon, e.g. `"Place: \\tDate and Time:"`,
    `"Server's signature: Printed name and title: Server's address"`,
    `"Applicant Name: Department: Date"`), while rejecting notices, format hints, and prose clauses.
    """
    if not raw_text:
        return None
    clean = re.sub(r"_{2,}", " ", raw_text)
    clean = re.sub(r"\s+", " ", clean).strip()
    if ":" not in clean or len(clean) > 160:
        return None
    has_trailing_colon = clean.endswith(":")
    body = clean.rstrip(":").strip()
    if ":" not in body:
        return None
    segs = [re.sub(r"\s+", " ", s).strip(" |\t") for s in re.split(r":\s+", body)]
    if not (2 <= len(segs) <= 6):
        return None
    # Two prompts on one row require 2 colons (`A: B:`); without a trailing colon require >= 3 prompts (`A: B: C`)
    if len(segs) == 2 and not has_trailing_colon:
        return None

    first_toks = [
        re.sub(r"['’]s$", "", w.lower())
        for w in re.findall(r"[A-Za-z0-9]+(?:['’][A-Za-z]+)?", segs[0])
    ]
    if not first_toks or first_toks[0] in _META_COLON_PREFIXES:
        return None

    noun_hits = 0
    for seg in segs:
        if not (2 <= len(seg) <= 44 and re.match(r"^[A-Za-z]", seg)):
            return None
        if not (1 <= len(seg.split()) <= 5):
            return None
        scrubbed = _PROMPT_ABBR_DOT_RE.sub("", seg)
        if re.search(r"[.?!;\"“”:]", scrubbed):
            return None
        toks = [
            re.sub(r"['’]s$", "", w.lower())
            for w in re.findall(r"[A-Za-z0-9]+(?:['’][A-Za-z]+)?", seg)
        ]
        if not toks or toks[-1] in {"or", "and"} or any(t in _CLAUSE_STOPWORDS for t in toks):
            return None
        if any(t in _FORM_PROMPT_NOUNS for t in toks) or "e-mail" in seg.lower():
            noun_hits += 1

    if noun_hits < max(2, len(segs) - 1):
        return None
    return segs


def _infer_split_prompt_type(seg: str) -> str:
    low = seg.lower().strip()
    if _SIG_RE.search(low):
        return "signature"
    if low in {"date", "on (date)", "birth date", "date of birth", "dob"} or (
        re.search(r"\bdate\b", low) and not re.search(r"\btime\b", low)
    ):
        return "date"
    if re.search(r"\be-?mail\b", low) and not re.search(r"\b(?:phone|tel|address\s+and)\b", low):
        return "email"
    if re.search(r"\b(?:phone|telephone|tel\.?|mobile|fax)\b", low) and not re.search(
        r"\b(?:name|address|e-?mail)\b", low
    ):
        return "tel"
    return "text"


def _split_colon_joined_form_prompts(page_blocks: list[Block]) -> None:
    """
    Splits colon-joined multi-prompt rows or merged `FormFieldBlock` labels (e.g.
    `'Place: \\tDate and Time:'` or `'Server\\'s signature: Printed name and title: Server\\'s address'`)
    into standalone `FormFieldBlock`s before widget pairing so each field gets its own box and metadata.
    """
    idx = 0
    while idx < len(page_blocks):
        blk = page_blocks[idx]
        raw_txt: str | None = None
        is_req = False
        if isinstance(blk, ParagraphBlock) and not any(
            r.math_latex or r.footnote_text or r.href or r.code for r in blk.runs
        ):
            raw_txt = "".join(r.text or "" for r in blk.runs)
        elif (
            isinstance(blk, FormFieldBlock)
            and not blk.source_field
            and not blk.hide_label
            and blk.field_type not in ("checkbox", "radio", "select")
            and not blk.options
        ):
            raw_txt = blk.label
            is_req = bool(blk.required)

        segs = parse_colon_joined_form_prompts(raw_txt)
        if segs:
            repl: list[Block] = []
            for k, seg in enumerate(segs, start=1):
                ftype = _infer_split_prompt_type(seg)
                slug = re.sub(r"[^a-z0-9]+", "_", seg.lower()).strip("_")[:32] or f"field_{k}"
                repl.append(
                    FormFieldBlock(
                        id=f"{blk.id}-mp{k}",
                        page=blk.page,
                        field_name=slug,
                        label=seg,
                        field_type=ftype,  # type: ignore[arg-type]
                        required=is_req,
                        source_field=False,
                    )
                )
            page_blocks[idx : idx + 1] = repl
            idx += len(repl)
            continue
        idx += 1


def _caption_under_widget(
    words: list[tuple],
    rect: fitz.Rect,
    clip_x0: float,
    clip_x1: float,
) -> str | None:
    """Short verbatim printed caption directly beneath a widget box on its first under-line."""
    cands = [
        w
        for w in words
        if len(w) >= 5
        and (rect.y1 - 3.0) <= float(w[1]) <= (rect.y1 + 20.0)
        and clip_x0 <= 0.5 * (float(w[0]) + float(w[2])) <= clip_x1
    ]
    if not cands:
        return None
    min_y = min(float(w[1]) for w in cands)
    line = sorted((w for w in cands if float(w[1]) <= min_y + 6.0), key=lambda w: float(w[0]))
    txt = _clean(" ".join(str(w[4]) for w in line)).rstrip(":").strip()
    if 2 <= len(txt) <= 65 and re.search(r"[A-Za-z]{2}", txt):
        return txt
    return None


def _split_merged_horizontal_row_fields(
    page_blocks: list[Block],
    widget_specs: list[dict],
    page_words: list[tuple] | None,
) -> None:
    """
    When two or more native AcroForm widgets sit side-by-side on the same horizontal row
    (e.g. `Signature of Clerk or Deputy Clerk` | `Attorney's signature`, `First Name` | `Last Name`,
    `Printed name of party` | `Printed name`) and Vision concatenated their printed captions into
    one `FormFieldBlock`, splits that block into the individual fields using verbatim printed
    captions and each widget's native type.
    """
    if not page_words or not widget_specs:
        return
    row_widgets = [
        sp
        for sp in widget_specs
        if sp.get("type") not in ("checkbox", "radio")
        and sp.get("rect") is not None
        and hasattr(sp["rect"], "y0")
    ]
    if len(row_widgets) < 2:
        return

    # Group widgets into horizontal visual rows (same y0 within 14pt), sorted left-to-right by x0
    row_widgets.sort(key=lambda sp: (float(sp["rect"].y0), float(sp["rect"].x0)))
    rows: list[list[dict]] = []
    for sp in row_widgets:
        y0 = float(sp["rect"].y0)
        if rows and abs(y0 - float(rows[-1][0]["rect"].y0)) <= 14.0:
            rows[-1].append(sp)
        else:
            rows.append([sp])
    multi_rows = [sorted(r, key=lambda sp: float(sp["rect"].x0)) for r in rows if len(r) >= 2]
    if not multi_rows:
        return

    # Precompute verbatim printed caption for each widget on every multi-widget row
    row_captions: list[list[tuple[dict, str, list[str]]]] = []
    for row in multi_rows:
        entries: list[tuple[dict, str, list[str]]] = []
        for k, sp in enumerate(row):
            r = sp["rect"]
            clip_x0 = 0.5 * (float(row[k - 1]["rect"].x1) + float(r.x0)) if k > 0 else float(r.x0) - 12.0
            clip_x1 = (
                0.5 * (float(r.x1) + float(row[k + 1]["rect"].x0))
                if k + 1 < len(row)
                else float(r.x1) + 12.0
            )
            cap = _caption_under_widget(page_words, r, clip_x0, clip_x1) or _caption_left_of(page_words, r)
            toks = _norm_match_token(cap).split() if cap else []
            if cap and toks:
                entries.append((sp, cap, toks))
        if len(entries) >= 2:
            row_captions.append(entries)
    if not row_captions:
        return

    idx = 0
    while idx < len(page_blocks):
        blk = page_blocks[idx]
        if (
            not isinstance(blk, FormFieldBlock)
            or blk.source_field
            or blk.hide_label
            or blk.field_type in ("checkbox", "radio", "select")
            or blk.options
        ):
            idx += 1
            continue
        blk_toks = _norm_match_token(blk.label).split()
        if len(blk_toks) < 2:
            idx += 1
            continue

        matched_entries: list[tuple[dict, str, list[str]]] | None = None
        for entries in row_captions:
            n_ent = len(entries)
            for start in range(n_ent - 1):
                pos = 0
                picked: list[tuple[dict, str, list[str]]] = []
                for j in range(start, n_ent):
                    sp_j, cap_j, cap_toks = entries[j]
                    if picked and pos < len(blk_toks) and blk_toks[pos] == "or":
                        pos += 1
                    end_pos = pos + len(cap_toks)
                    if end_pos <= len(blk_toks) and blk_toks[pos:end_pos] == cap_toks:
                        picked.append((sp_j, cap_j, cap_toks))
                        pos = end_pos
                        if pos == len(blk_toks) and len(picked) >= 2:
                            matched_entries = picked
                            break
                    else:
                        break
                if matched_entries is not None:
                    break
            if matched_entries is not None:
                break

        if matched_entries is not None:
            repl: list[Block] = []
            for k, (sp_j, cap_j, _) in enumerate(matched_entries, start=1):
                sp_type = str(sp_j.get("type") or "text")
                ftype = sp_type if sp_type != "text" else _infer_split_prompt_type(cap_j)
                slug = re.sub(r"[^a-z0-9]+", "_", cap_j.lower()).strip("_")[:32] or f"field_{k}"
                repl.append(
                    FormFieldBlock(
                        id=f"{blk.id}-hr{k}",
                        page=blk.page,
                        field_name=slug,
                        label=cap_j,
                        field_type=ftype,  # type: ignore[arg-type]
                        required=bool(blk.required or sp_j.get("required")),
                        source_field=False,
                    )
                )
            page_blocks[idx : idx + 1] = repl
            idx += len(repl)
            continue
        idx += 1


def _map_blocks_to_source_y0(
    page_blocks: list[Block],
    page_words: list[tuple] | None,
) -> dict[int, float]:
    """
    Maps distinctive multi-word blocks (`>= 3` tokens) monotonically to their top `y0` coordinate
    on the source page using `page.get_text("words")`. Short 1-2 word duplicate prompts (`Date`,
    `Place`, `on (date)`) are deliberately left unanchored here so their vertical interval is
    bounded strictly by their surrounding section headings and clauses.
    """
    if not page_words or not page_blocks:
        return {}
    norm_words: list[tuple[str, float]] = []
    for w in page_words:
        if len(w) < 5:
            continue
        wt = _norm_match_token(str(w[4]))
        if not wt:
            continue
        wy = float(w[1])
        for sub_t in wt.split():
            norm_words.append((sub_t, wy))
    if not norm_words:
        return {}

    anchors: dict[int, float] = {}
    y_floor = 0.0
    n_words = len(norm_words)

    for idx, blk in enumerate(page_blocks):
        if isinstance(blk, FormFieldBlock) and (blk.source_field or blk.hide_label):
            continue
        b_txt = blk.label if isinstance(blk, FormFieldBlock) else _block_text(blk)
        toks = _norm_match_token(b_txt).split()
        if len(toks) < 3:
            continue

        matched_y: float | None = None
        for prefix_len in (min(6, len(toks)), min(4, len(toks)), 3):
            needle = toks[:prefix_len]
            best_y: float | None = None
            for wi in range(0, n_words - prefix_len + 1):
                wy0 = norm_words[wi][1]
                if wy0 < y_floor - 4.0:
                    continue
                if norm_words[wi][0] != needle[0]:
                    continue
                if abs(norm_words[wi + prefix_len - 1][1] - wy0) > 28.0:
                    continue
                if all(norm_words[wi + off][0] == needle[off] for off in range(1, prefix_len)):
                    if best_y is None or wy0 < best_y:
                        best_y = wy0
            if best_y is not None:
                matched_y = best_y
                break
        if matched_y is not None:
            anchors[idx] = matched_y
            y_floor = max(y_floor, matched_y)
    return anchors


def _widget_matches_short_prompt(sp: dict, b_lbl: str, b_name: str) -> bool:
    s_lbl = _norm_match_token(sp.get("label") or "")
    s_tip = _norm_match_token(sp.get("tooltip") or "")
    s_name = _norm_match_token(_STEM_RE.sub("", sp.get("name") or ""))
    if b_lbl and (b_lbl == s_lbl or b_lbl == s_tip):
        return True
    if b_name and s_name and b_name == s_name:
        return True
    if b_lbl in {"on date", "date"} and (
        sp.get("type") == "date"
        or s_lbl in {"on date", "date"}
        or "date" in s_name.split()
    ):
        return True
    return False


def _reconcile_short_duplicate_fields_by_y0(
    page_blocks: list[Block],
    widget_specs: list[dict],
    page_words: list[tuple] | None,
) -> dict[int, float]:
    """
    Uses monotonic source `y0` intervals to:
      1. Relocate any short 1-3 word `FormFieldBlock` (e.g. `Date`, `on (date)`, `Location`) that
         landed in a section interval `[lo_y0, hi_y0]` containing ZERO matching native widgets back
         to the anchored section interval that owns an unclaimed matching widget.
      2. Return estimated `y0` coordinates per block index so duplicate-label widgets (`Place` #1 vs
         `Place` #2, `Date` #1 vs `Date` #2) pair by vertical proximity rather than greedy first-hit.
    """
    if not page_words or not widget_specs:
        return {}
    rects_present = [
        sp for sp in widget_specs if sp.get("rect") is not None and hasattr(sp["rect"], "y0")
    ]
    if not rects_present:
        return {}

    anchors = _map_blocks_to_source_y0(page_blocks, page_words)
    if len(anchors) < 2:
        return anchors

    # Check for misplaced short FormFieldBlocks sitting in a widget-free interval
    moved = False
    for idx in range(len(page_blocks) - 1, -1, -1):
        blk = page_blocks[idx]
        if (
            not isinstance(blk, FormFieldBlock)
            or blk.source_field
            or blk.hide_label
            or blk.field_type in ("checkbox", "radio")
        ):
            continue
        b_lbl = _norm_match_token(blk.label)
        b_toks = b_lbl.split()
        if not (1 <= len(b_toks) <= 3):
            continue
        b_name = _norm_match_token(_STEM_RE.sub("", blk.field_name or ""))
        matching_sps = [sp for sp in rects_present if _widget_matches_short_prompt(sp, b_lbl, b_name)]
        if not matching_sps:
            continue

        lo_y = max((anchors[j] for j in range(idx - 1, -1, -1) if j in anchors), default=0.0)
        hi_y = min((anchors[k] for k in range(idx + 1, len(page_blocks)) if k in anchors), default=10000.0)
        if any(lo_y - 10.0 <= float(sp["rect"].y0) <= hi_y + 10.0 for sp in matching_sps):
            continue  # Already inside a section interval that has a matching widget

        # Find an earlier/other anchored interval [a_y, b_y] that owns a matching widget without a matching block
        anchor_indices = sorted(anchors.keys())
        target_insert_idx: int | None = None
        for pos, a_idx in enumerate(anchor_indices):
            a_y = anchors[a_idx]
            b_idx = anchor_indices[pos + 1] if pos + 1 < len(anchor_indices) else len(page_blocks)
            b_y = anchors[b_idx] if b_idx in anchors else 10000.0
            cand_sps = [sp for sp in matching_sps if a_y - 6.0 <= float(sp["rect"].y0) <= b_y - 2.0]
            if not cand_sps:
                continue
            # Check whether `[a_idx .. b_idx)` already carries this field or an inline blank for it
            already_has = False
            for sub_i in range(a_idx, b_idx):
                if sub_i == idx:
                    continue
                sb = page_blocks[sub_i]
                if isinstance(sb, FormFieldBlock) and not sb.source_field:
                    if _norm_match_token(sb.label) == b_lbl:
                        already_has = True
                        break
                elif isinstance(sb, ParagraphBlock):
                    stxt = _clean("".join(r.text or "" for r in sb.runs))
                    if b_lbl in _norm_match_token(stxt) and "___" in stxt:
                        already_has = True
                        break
            if not already_has:
                ins = a_idx + 1
                while (
                    ins < b_idx
                    and ins < len(page_blocks)
                    and isinstance(page_blocks[ins], FormFieldBlock)
                    and not page_blocks[ins].source_field
                    and page_blocks[ins].hide_label
                ):
                    ins += 1
                target_insert_idx = ins
                break

        if target_insert_idx is not None and target_insert_idx != idx:
            popped_blk = page_blocks.pop(idx)
            if target_insert_idx > idx:
                target_insert_idx -= 1
            page_blocks.insert(target_insert_idx, popped_blk)
            moved = True
            anchors = _map_blocks_to_source_y0(page_blocks, page_words)

    if moved:
        anchors = _map_blocks_to_source_y0(page_blocks, page_words)

    est_y0: dict[int, float] = dict(anchors)
    for i in range(len(page_blocks)):
        if i in est_y0:
            continue
        prev_ys = [anchors[j] for j in range(i - 1, -1, -1) if j in anchors]
        next_ys = [anchors[k] for k in range(i + 1, len(page_blocks)) if k in anchors]
        if prev_ys and next_ys:
            est_y0[i] = 0.5 * (prev_ys[0] + next_ys[0])
        elif prev_ys:
            est_y0[i] = prev_ys[0] + 12.0
        elif next_ys:
            est_y0[i] = max(0.0, next_ys[0] - 12.0)
    return est_y0


def enrich_extracted_fields_from_widgets(
    page_blocks: list[Block],
    widget_specs: list[dict],
    *,
    page_text: str | None = None,
    page_words: list[tuple] | None = None,
) -> None:
    """
    1. Splits colon-joined multi-prompt rows/labels (`Place: \\tDate and Time:`,
       `Server's signature: Printed name and title: Server's address`) into individual fields.
    2. Deterministically restores any native `/Btn` checkbox/radio options (`Production:`,
       `Inspection of Premises:`, `I served...`, `I returned...`) that vision extraction flattened
       into plain text or `textarea` blocks, marking follow-up blank boxes `hide_label=True` so
       synthetic labels never print.
    3. Anchors duplicate inline `on (date)` and duplicate-label fields by monotonic source `y0` order.
    4. Grounds visible `FormFieldBlock` labels against `page_text`: any non-source word invented
       by the model (`travel fees`, `served details continued`, `amount`) sets `hide_label=True`
       so it lives strictly in `/TU` (PDF) and `<label>`/`aria-label` (HTML web form).
    5. Pairs `FormFieldBlock`s with native AcroForm widget specs (`options`, `type`, `required`,
       `help_text`) using vertical `y0` proximity and monotonic order.
    """
    # 0a. Strip single non-source LLM repetition-glitch words hallucinated immediately after long underscore rules (`_{15,} <word>`)
    if page_text and page_text.strip():
        src_words = set(_norm_match_token(page_text).split())
        for blk in page_blocks:
            if isinstance(blk, ParagraphBlock) and blk.runs:
                last_r = blk.runs[-1]
                if last_r.text and not last_r.math_latex:
                    m_glitch = re.search(r"(_{12,})\s+([A-Za-z]{4,})\s*$", last_r.text)
                    if m_glitch and m_glitch.group(2).lower() not in src_words:
                        blk.runs[-1] = last_r.model_copy(
                            update={"text": last_r.text[: m_glitch.end(1)]}
                        )

    # 0b. Split colon-joined multi-prompt lines/labels and merged horizontal-row AcroForm fields
    if widget_specs or any(isinstance(b, FormFieldBlock) and not b.source_field for b in page_blocks):
        _split_colon_joined_form_prompts(page_blocks)
    if widget_specs and page_words:
        _split_merged_horizontal_row_fields(page_blocks, widget_specs, page_words)

    # 1. Restore missing native `/Btn` checkboxes beside their printed statements
    if widget_specs:
        has_any_widget_rects = any(sp.get("rect") is not None for sp in widget_specs)

        def _has_followup_textarea(clause_str: str, chk_y0: float | None) -> bool:
            c_clean = clause_str.strip()
            c_tok = _norm_match_token(c_clean)
            if has_any_widget_rects and chk_y0 is not None:
                if c_clean.endswith("."):
                    return False
                for s in widget_specs:
                    if s.get("type") != "textarea" or s.get("rect") is None:
                        continue
                    dy = float(s["rect"].y0) - chk_y0
                    s_lbl_tok = _norm_match_token(s.get("label") or "")
                    if -6.0 <= dy <= 68.0 and not s_lbl_tok.startswith("place"):
                        return True
                return False
            if not (c_clean.endswith(":") or "as follows" in c_tok or "because" in c_tok):
                return False
            return any(s.get("type") == "textarea" for s in widget_specs)

        # (caption, clause_prefix, is_checked, rect_y0)
        checkbox_entries: list[tuple[str, str, bool, float | None]] = []
        for sp in widget_specs:
            if sp.get("type") not in ("checkbox", "radio"):
                continue
            r_obj = sp.get("rect")
            sp_y0 = float(r_obj.y0) if r_obj is not None and hasattr(r_obj, "y0") else None
            opts = sp.get("options") or []
            cp_raw = str(sp.get("clause_prefix") or "").strip()
            if opts:
                chosen_val = (sp.get("value") or "").strip().lower()
                for opt in opts:
                    o_clean = (opt or "").strip()
                    if o_clean and (len(o_clean.split()) >= 3 or (len(opts) == 1 and len(cp_raw.split()) >= 3)):
                        checkbox_entries.append(
                            (o_clean, cp_raw if len(opts) == 1 else "", o_clean.lower() == chosen_val, sp_y0)
                        )
            elif sp.get("label"):
                lbl_s = str(sp["label"]).strip()
                if len(lbl_s.split()) >= 3 or len(cp_raw.split()) >= 3 or (len(lbl_s) >= 4 and lbl_s.lower() != "field"):
                    checkbox_entries.append((lbl_s, cp_raw, bool(sp.get("value")), sp_y0))

        for cap, clause_prefix, is_chk, chk_y0 in checkbox_entries:
            cap_tok = _norm_match_token(cap)
            cp_tok = _norm_match_token(clause_prefix)
            if not cap_tok:
                continue
            lead_colon_re = re.compile(rf"^{re.escape(cap)}\s*:", re.IGNORECASE) if len(cap) >= 4 else None

            def _matches_clause_text(raw_lbl: str) -> bool:
                stripped_lbl = re.sub(r"^[^\w]+", "", (raw_lbl or "").strip())
                lbl_tok = _norm_match_token(stripped_lbl)
                if not lbl_tok:
                    return False
                if len(cap_tok.split()) >= 3 and lbl_tok.startswith(cap_tok):
                    return True
                if cp_tok and len(cp_tok.split()) >= 3 and lbl_tok.startswith(cp_tok):
                    return True
                if lead_colon_re is not None and lead_colon_re.match(stripped_lbl):
                    return True
                return lbl_tok == cap_tok

            existing_chk_idx = next(
                (
                    i
                    for i, b in enumerate(page_blocks)
                    if isinstance(b, FormFieldBlock)
                    and not b.source_field
                    and b.field_type in ("checkbox", "radio")
                    and (
                        _matches_clause_text(b.label)
                        or any(_norm_match_token(o) == cap_tok for o in b.options)
                    )
                ),
                None,
            )
            if existing_chk_idx is not None:
                chk_b = page_blocks[existing_chk_idx]
                assert isinstance(chk_b, FormFieldBlock)
                if (
                    chk_b.field_type == "checkbox"
                    and len(chk_b.options) == 1
                    and _norm_match_token(chk_b.label).startswith(_norm_match_token(chk_b.options[0]))
                ):
                    chk_b.options = []
                if _has_followup_textarea(chk_b.label, chk_y0):
                    nxt_b = page_blocks[existing_chk_idx + 1] if existing_chk_idx + 1 < len(page_blocks) else None
                    if not (isinstance(nxt_b, FormFieldBlock) and nxt_b.field_type in ("text", "textarea")):
                        slug = re.sub(r"[^a-z0-9]+", "_", cap_tok)[:32] or "choice"
                        page_blocks.insert(
                            existing_chk_idx + 1,
                            FormFieldBlock(
                                id=f"{chk_b.id}-det",
                                page=chk_b.page,
                                field_name=f"{slug}_details",
                                label="Reason (if selected)" if "because" in _norm_match_token(chk_b.label) else "Details (if selected)",
                                field_type="textarea",
                                hide_label=True,
                            ),
                        )
                continue

            # Look for a FormFieldBlock(text/textarea) or ParagraphBlock carrying that statement
            for idx, blk in enumerate(list(page_blocks)):
                if (
                    isinstance(blk, FormFieldBlock)
                    and not blk.source_field
                    and blk.field_type in ("text", "textarea")
                    and _matches_clause_text(blk.label)
                ):
                    slug = re.sub(r"[^a-z0-9]+", "_", cap_tok)[:32] or "choice"
                    clause_lbl = blk.label.strip() or cap
                    want_det = len(cap_tok.split()) >= 3 and (
                        "as follows" in _norm_match_token(clause_lbl)
                        or "because" in _norm_match_token(clause_lbl)
                        or not has_any_widget_rects
                    )
                    if not want_det and _has_followup_textarea(clause_lbl, chk_y0):
                        want_det = True
                    chk_blk = FormFieldBlock(
                        id=f"{blk.id}-chk",
                        page=blk.page,
                        field_name=f"{slug}_chk",
                        label=clause_lbl.rstrip(": ").strip() or cap,
                        field_type="checkbox",
                        value="yes" if is_chk else None,
                    )
                    if want_det:
                        blk.label = (
                            "Reason (if selected)"
                            if "because" in _norm_match_token(clause_lbl)
                            else "Details (if selected)"
                        )
                        blk.field_type = "textarea"
                        blk.hide_label = True
                        page_blocks.insert(idx, chk_blk)
                    else:
                        page_blocks[idx] = chk_blk
                    break
                if isinstance(blk, ParagraphBlock):
                    raw_p = _clean("".join(r.text or "" for r in blk.runs))
                    # Strip leading ZapfDingbats / Wingdings box artifacts (`’`, `❏`, `■`, `□`)
                    stripped_p = re.sub(r"^[’'‘\"❏❐❑❒☐☑☒□■•·]+\s*", "", raw_p)
                    if _matches_clause_text(stripped_p):
                        slug = re.sub(r"[^a-z0-9]+", "_", cap_tok)[:32] or "choice"
                        parts = re.split(r"_{3,}", stripped_p)
                        if len(parts) == 1:
                            m_inline_date = re.match(
                                r"^(.*?:\s*)(on\s*\(date\)\b.*)$", stripped_p, re.IGNORECASE
                            )
                            if m_inline_date:
                                tail_raw = m_inline_date.group(2).strip()
                                if "___" not in tail_raw:
                                    tail_raw = re.sub(
                                        r"^(on\s*\(date\))\s*(.*)$",
                                        lambda m: f"{m.group(1)} ______ {m.group(2)}".strip(),
                                        tail_raw,
                                        flags=re.IGNORECASE,
                                    )
                                parts = [m_inline_date.group(1).strip(), tail_raw]
                        first_raw = parts[0].strip()
                        first_clause = first_raw.rstrip(": ").strip() or cap
                        want_det = len(parts) >= 2 or _has_followup_textarea(first_raw, chk_y0)
                        new_blks: list[Block] = [
                            FormFieldBlock(
                                id=f"{blk.id}-chk",
                                page=blk.page,
                                field_name=f"{slug}_chk",
                                label=first_clause,
                                field_type="checkbox",
                                value="yes" if is_chk else None,
                            )
                        ]
                        if want_det:
                            new_blks.append(
                                FormFieldBlock(
                                    id=f"{blk.id}-det",
                                    page=blk.page,
                                    field_name=f"{slug}_details",
                                    label=(
                                        "Reason (if selected)"
                                        if "because" in _norm_match_token(first_clause)
                                        else "Details (if selected)"
                                    ),
                                    field_type="textarea",
                                    hide_label=True,
                                )
                            )
                        tail_txt = " ______ ".join(p.strip() for p in parts[1:] if p.strip()).strip(" .")
                        if tail_txt and re.search(r"[A-Za-z]", tail_txt):
                            if "___" not in tail_txt and len(parts) >= 3:
                                tail_txt = f"{parts[1].strip()} ______ {parts[2].strip()}".strip()
                            elif len(parts) == 2 and parts[1].strip(" .;:") and re.search(r"[A-Za-z]", parts[1]):
                                if "___" not in parts[1]:
                                    tail_txt = f"{parts[1].strip()} ______"
                                else:
                                    tail_txt = parts[1].strip(" .")
                            new_blks.append(
                                ParagraphBlock(id=f"{blk.id}-tail", page=blk.page, runs=[TextRun(text=tail_txt)])
                            )
                        page_blocks[idx : idx + 1] = new_blks
                        break

    # 2. Anchor duplicate `on (date)` & short duplicate-label fields by monotonic source `y0` order
    _anchor_duplicate_inline_date_fields(page_blocks, widget_specs, page_text)
    est_block_y0 = _reconcile_short_duplicate_fields_by_y0(page_blocks, widget_specs, page_words)

    # 3. Ground visible FormFieldBlock labels against printed page text (never print hallucinated labels!)
    if page_text and page_text.strip():
        norm_page = _norm_match_token(page_text)
        page_word_set = set(norm_page.split())
        for blk in page_blocks:
            if (
                not isinstance(blk, FormFieldBlock)
                or blk.source_field
                or blk.hide_label
                or blk.field_type in ("checkbox", "radio")
            ):
                continue
            # A printed caption can occur repeatedly or at the intersection of
            # two printed axes. Validate the original text of each component.
            base = re.sub(r" \(\d+\)$", "", blk.label)
            if base != blk.label and (key := _norm_match_token(base)) and norm_page.count(key) >= 2:
                continue
            axes = [_norm_match_token(s) for s in blk.label.split(" — ")]
            if len(axes) == 2 and all(s and s in norm_page for s in axes):
                continue
            lbl_norm = _norm_match_token(blk.label)
            if not lbl_norm:
                continue
            lbl_words = [w for w in lbl_norm.split() if len(w) >= 3 and w not in {"the", "and", "for", "with"}]
            # Any invented token not in native text OR multi-word phrase whose words don't appear contiguously/mostly
            if any(w not in page_word_set for w in lbl_words):
                blk.hide_label = True
            elif len(lbl_words) <= 3 and lbl_norm not in norm_page:
                blk.hide_label = True

    if not widget_specs:
        return
    used: set[int] = set()
    specific_types = {"select", "signature", "date", "checkbox", "radio", "textarea"}
    last_matched_y0 = -1.0

    for b_idx, blk in enumerate(page_blocks):
        if not isinstance(blk, FormFieldBlock) or blk.source_field:
            continue
        b_name = _norm_match_token(_STEM_RE.sub("", blk.field_name or ""))
        b_lbl = _norm_match_token(blk.label)
        b_words = {w for w in b_lbl.split() if len(w) >= 3}
        b_est_y = est_block_y0.get(b_idx)

        best_idx: int | None = None
        best_score = 0.0
        for idx, sp in enumerate(widget_specs):
            if idx in used:
                continue
            s_name = _norm_match_token(_STEM_RE.sub("", sp.get("name") or ""))
            s_lbl = _norm_match_token(sp.get("label") or "")
            s_tip = _norm_match_token(sp.get("tooltip") or "")
            score = 0.0
            if b_name and s_name and b_name == s_name:
                score = 10.0
            elif b_lbl and (b_lbl == s_lbl or b_lbl == s_tip):
                score = 8.0
            elif b_words:
                s_words = {w for w in f"{s_lbl} {s_tip} {s_name}".split() if len(w) >= 3}
                if s_words:
                    overlap = len(b_words & s_words) / max(1, min(len(b_words), len(s_words)))
                    if overlap >= 0.6:
                        score = 4.0 + overlap
            if score > 0.0 and sp.get("rect") is not None and hasattr(sp["rect"], "y0"):
                sp_y0 = float(sp["rect"].y0)
                if sp_y0 >= last_matched_y0 - 8.0:
                    score += 0.35
                elif sp_y0 < last_matched_y0 - 14.0:
                    score -= 0.60
                if b_est_y is not None:
                    score += max(0.0, 1.2 - abs(sp_y0 - b_est_y) / 180.0)
            if score > best_score:
                best_score = score
                best_idx = idx

        if best_idx is None:
            continue
        used.add(best_idx)
        sp = widget_specs[best_idx]
        if sp.get("rect") is not None and hasattr(sp["rect"], "y0"):
            last_matched_y0 = max(last_matched_y0, float(sp["rect"].y0))
        if sp.get("options") and not blk.options:
            if not (blk.field_type == "checkbox" and len(sp["options"]) == 1):
                blk.options = list(sp["options"])
        if sp.get("type") in specific_types and blk.field_type == "text":
            blk.field_type = sp["type"]  # type: ignore[assignment]
        elif sp.get("options") and sp.get("type") == "select":
            blk.field_type = "select"
        if sp.get("help") and not blk.help_text:
            blk.help_text = sp["help"]
        if sp.get("required"):
            blk.required = True
        if sp.get("value") and not blk.value:
            blk.value = sp["value"]


def add_source_fields(
    page: fitz.Page,
    page_num: int,
    page_blocks: list[Block],
    seen_names: set[str],
    *,
    precomputed_fields: list[tuple[float, dict]] | None = None,
) -> list[Block]:
    """
    Copies the page's own fillable fields into its blocks as `source_field` blocks: the web form
    is built from them, the PDF and web page skip them. Each goes in front of the first heading
    printed below it, so the web form groups it under the right section. A field name seen on an
    earlier page (a case number repeated on every page) is one field, kept once.
    """
    raw_fields = precomputed_fields if precomputed_fields is not None else widget_fields(page)
    fields = [(y, sp) for y, sp in raw_fields if not sp["name"] or sp["name"] not in seen_names]
    if not fields:
        return page_blocks
    seen_names.update(sp["name"] for _, sp in fields if sp["name"])

    # Where each heading is printed. The search ignores case, so a heading can also match a
    # running header ("Subpoena to Appear..." at the top): take the first match below the
    # heading before it.
    heading_y: list[tuple[int, float]] = []  # (index in page_blocks, top y on the page)
    floor = -1.0
    for i, blk in enumerate(page_blocks):
        if isinstance(blk, HeadingBlock) and _clean(blk.text):
            try:
                hits = page.search_for(_clean(blk.text)[:48])
            except Exception:
                hits = []
            below = sorted(r.y0 for r in hits if r.y0 > floor)
            if below:
                heading_y.append((i, below[0]))
                floor = below[0]

    inserts: dict[int, list[FormFieldBlock]] = {}
    for n, (y, sp) in enumerate(fields, start=1):
        at = next((i for i, hy in heading_y if hy > y + 1), len(page_blocks))
        inserts.setdefault(at, []).append(_to_block(sp, page_num, f"p{page_num}-src{n}", source_field=True))

    out: list[Block] = []
    for i, blk in enumerate(page_blocks):
        out.extend(inserts.get(i, []))
        out.append(blk)
    out.extend(inserts.get(len(page_blocks), []))
    return out


# --------------------------------------------------------------------------------------------
# Typed list labels
# --------------------------------------------------------------------------------------------

_LABEL_SRC = r"\((?:\d{1,3}|[a-zA-Z]{1,2}|[ivxlcdmIVXLCDM]{1,7})\)|\d{1,3}[.)]|[a-zA-Z][.)]"
_OWN_LABEL_START = re.compile(rf"^\s*(?:{_LABEL_SRC}|\[\d{{1,3}}\]|§)")


def _item_text(item: ListItem) -> str:
    return "".join((r.text or "") for r in item.runs if not r.math_latex)


def _find_label(native_text: str, item_text: str) -> str | None:
    """The label printed before this item's opening words in the source, if it is unique there."""
    words = re.findall(r"\S+", item_text)
    if len(words) < 2:
        return None
    for n in (4, 8, 14):
        head = words[: min(n, len(words))]
        body = r"\s+".join(re.escape(w) for w in head)
        hits = list(re.finditer(rf"(?m)^[ \t]*({_LABEL_SRC})[ \t]+{body}", native_text))
        all_hits = len(re.findall(rf"(?<!\S){body}", native_text))
        if len(hits) == 1 and all_hits == 1:
            return hits[0].group(1)
        if len(head) == len(words) or all_hits == 0:
            return None
    return None


def restore_list_labels(page_blocks: list[Block], native_text: str | None) -> int:
    """
    Puts back the typed labels ("(1)", "(A)", "(ii)") the reading dropped from list items, taken
    from the page's own text. The normalizer then turns consistent ones into list numbering, and
    the compilers print them as written. Returns how many labels came back.
    """
    if not native_text:
        return 0
    restored = 0
    for blk in page_blocks:
        if not isinstance(blk, ListBlock):
            continue
        for item in blk.items:
            if item.number is not None:
                continue
            text = _item_text(item)
            if not text.strip() or _OWN_LABEL_START.match(text):
                continue
            first = next((r for r in item.runs if (r.text or "").strip() or r.math_latex), None)
            if first is None or first.math_latex:
                continue
            label = _find_label(native_text, text)
            if label:
                first.text = f"{label} {first.text.lstrip()}"
                restored += 1
    return restored


# --------------------------------------------------------------------------------------------
# Form identifier
# --------------------------------------------------------------------------------------------

_FORM_ID_RE = re.compile(
    r"(?:\bForm\s+[A-Z]{0,6}[- ]?\d{1,5}|\b[A-Z]{1,6}[- ]?\d{1,5})[A-Z]?(?:-[A-Z0-9]{1,4})?"
    r"\s*\((?:Rev|Revised|Revision)\.?\s*[^()\n]{1,24}\)"
)


def _squash(text: str) -> str:
    return re.sub(r"\s+", "", text).lower()


def restore_form_number(page_blocks: list[Block], native_text: str | None, page_num: int) -> bool:
    """
    A form is known by its number ("AO 88 (Rev. 02/14)", "Form W-9 (Rev. October 2018)"),
    printed small in a corner that the reading often leaves out as page furniture. Put it back
    at the top of the page when the page's own text has one and the blocks do not.
    """
    if not native_text:
        return False
    m = _FORM_ID_RE.search(native_text)
    if not m:
        return False
    form_id = _clean(m.group(0))
    have = _squash(" ".join(_block_text(b) for b in page_blocks))
    if _squash(form_id) in have:
        return False
    page_blocks.insert(0, ParagraphBlock(id=f"p{page_num}-form-id", page=page_num, runs=[TextRun(text=form_id)]))
    return True


def _block_text(blk: Block) -> str:
    if isinstance(blk, ParagraphBlock):
        return "".join(r.text or "" for r in blk.runs)
    if isinstance(blk, HeadingBlock):
        return blk.text or ""
    if isinstance(blk, ListBlock):
        return " ".join(_item_text(it) for it in blk.items)
    return ""


# --------------------------------------------------------------------------------------------
# Page-edge artifact cleanup (leaked page numbers, running headers/footers, Bates stamps)
# --------------------------------------------------------------------------------------------


def _edge_artifact_text(blk: Block) -> str | None:
    if isinstance(blk, ParagraphBlock):
        if any(r.math_latex or r.footnote_text for r in blk.runs):
            return None
        return _clean("".join(r.text or "" for r in blk.runs))
    if isinstance(blk, HeadingBlock):
        return _clean(blk.text)
    return None


def drop_stripped_page_artifacts(
    page_blocks: list[Block],
    stripped_artifacts: list[str] | None,
    *,
    is_first_page: bool = False,
) -> list[Block]:
    """
    Removes blocks at a page's top or bottom edge that Gemini copied from the rendered image
    even though `strip_repeated_headers_footers_and_watermarks` already stripped them as margin
    page numbers, Bates stamps, diagonal watermarks, or repeated running headers/footers.
    """
    if len(page_blocks) <= 1 or not stripped_artifacts:
        return page_blocks
    artifact_keys = {_clean(a).lower() for a in stripped_artifacts if _clean(a)}
    if not artifact_keys:
        return page_blocks

    def _matches(blk: Block, *, at_top: bool) -> bool:
        txt = _edge_artifact_text(blk)
        if not txt or txt.lower() not in artifact_keys:
            return False
        # Never strip the document's opening heading on page 1 just because later pages repeat it
        # as a running header; bare page numbers and Bates stamps are still safe to drop.
        if is_first_page and at_top and isinstance(blk, HeadingBlock) and not is_bates_or_page_number(txt):
            return False
        return True

    out = list(page_blocks)
    while len(out) > 1 and _matches(out[0], at_top=True):
        out.pop(0)
    while len(out) > 1 and _matches(out[-1], at_top=False):
        out.pop()
    return out


# --------------------------------------------------------------------------------------------
# Hyperlink grounding & narrowing
# --------------------------------------------------------------------------------------------

_URL_TRAILING_PUNCT = frozenset(".,;:!?")
_PHONE_SPAN_RE = re.compile(r"\+?\d[\d\s().\-]{5,24}\d")


def _strip_trailing_url_punct(url: str) -> tuple[str, str]:
    core = url
    trail = ""
    while core:
        last = core[-1]
        if last in _URL_TRAILING_PUNCT:
            trail = last + trail
            core = core[:-1]
        elif last == ")" and core.count(")") > core.count("("):
            trail = last + trail
            core = core[:-1]
        elif last == "]" and core.count("]") > core.count("["):
            trail = last + trail
            core = core[:-1]
        else:
            break
    return core, trail


def _norm_uri_key(uri: str) -> str:
    s = (uri or "").strip()
    low = s.lower()
    if low.startswith("mailto:"):
        return "mailto:" + s[7:].split("?", 1)[0].strip().lower()
    if low.startswith("tel:"):
        digits = re.sub(r"\D", "", s[4:])
        return f"tel:{digits}" if digits else low
    if low.startswith(("http://", "https://")):
        scheme, rest = s.split("://", 1)
        if "/" in rest:
            host, path = rest.split("/", 1)
            return f"{scheme.lower()}://{host.lower()}/{path.rstrip('/')}"
        return f"{scheme.lower()}://{rest.lower().rstrip('/')}"
    return low


def _scheme_agnostic_http_key(uri: str) -> str | None:
    low = (uri or "").strip().lower()
    if not low.startswith(("http://", "https://")):
        return None
    rest = uri.strip().split("://", 1)[1]
    if "/" in rest:
        host, path = rest.split("/", 1)
        return f"{host.lower()}/{path.rstrip('/')}"
    return rest.lower().rstrip("/")


def _find_literal_target_span(text: str, href: str) -> tuple[int, int] | None:
    """
    Returns `(start, end)` where the URL, email, or phone number named by `href` literally appears
    in `text` (excluding trailing sentence punctuation), or None if `href` is not written there.
    """
    if not text or not href:
        return None
    h = href.strip()
    low = h.lower()

    if low.startswith("mailto:"):
        raw_addr = h[7:].split("?", 1)[0].strip()
        addr, _ = _strip_trailing_url_punct(raw_addr)
        if "@" not in addr or len(addr) < 5:
            return None
        m = re.search(rf"(?<![A-Za-z0-9._%+-]){re.escape(addr)}(?![A-Za-z0-9_-]|\.[A-Za-z0-9])", text, re.I)
        return m.span() if m else None

    if low.startswith("tel:"):
        digits = re.sub(r"\D", "", h[4:])
        if len(digits) < 7:
            return None
        for m in _PHONE_SPAN_RE.finditer(text):
            span_digits = re.sub(r"\D", "", m.group(0))
            if span_digits == digits or (len(digits) >= 10 and span_digits == digits[-10:]):
                return m.span()
        return None

    if low.startswith(("http://", "https://")):
        core_href, _ = _strip_trailing_url_punct(h)
        after_scheme = re.sub(r"^https?://", "", core_href, flags=re.I).rstrip("/")
        without_www = re.sub(r"^www\.", "", after_scheme, flags=re.I)
        if len(without_www) < 4 or "." not in without_www:
            return None
        pat = re.compile(
            rf"(?<![A-Za-z0-9@._-])(?:https?://)?(?:www\.)?{re.escape(without_www)}/?(?![A-Za-z0-9_%-])",
            re.I,
        )
        m = pat.search(text)
        if m:
            s, e = m.span()
            matched_core, _ = _strip_trailing_url_punct(text[s:e])
            if matched_core:
                return s, s + len(matched_core)
        return None

    return None


def _split_run_at_span(run: TextRun, s: int, e: int, href: str) -> list[TextRun]:
    txt = run.text or ""
    before, mid, after = txt[:s], txt[s:e], txt[e:]
    out: list[TextRun] = []
    if before:
        out.append(run.model_copy(update={"text": before, "href": None, "footnote_text": None}))
    if mid:
        out.append(
            run.model_copy(
                update={"text": mid, "href": href, "footnote_text": None if after else run.footnote_text}
            )
        )
    if after:
        out.append(run.model_copy(update={"text": after, "href": None, "footnote_text": run.footnote_text}))
    return out


def _find_native_label_span(text: str, labels: list[str]) -> tuple[int, int] | None:
    """Finds the best native link anchor label inside an over-broad `TextRun`."""
    candidates: list[str] = []
    for raw in labels:
        cleaned = _clean(raw).strip("()[]<>\"'“”‘’")
        if len(cleaned) >= 3:
            candidates.append(cleaned)
    candidates.sort(key=len, reverse=True)

    clean_text = _clean(text)
    for lbl in candidates:
        if "\n" not in text.strip() and len(clean_text) <= len(lbl) + 10:
            continue
        words = [re.escape(w) for w in lbl.split()]
        if not words:
            continue
        pat = re.compile(r"\s+".join(words), re.I)
        m = pat.search(text)
        if m and (m.start() > 0 or m.end() < len(text)):
            return m.span()
    return None


def reconcile_page_links(page_blocks: list[Block], native_links: list[tuple[str, str]] | None) -> int:
    """
    Grounds and narrows hyperlinks emitted by the vision model:
    - Strips hallucinated `href`s that are neither in the page's real PDF link annotations
      (`native_links`) nor visibly written in the text (e.g. purple underlined text with no link).
    - Narrows over-broad `href` runs (e.g. a whole multi-line address block wrapped in `mailto:`)
      so only the actual email/URL/anchor text carries the link.
    - Splits trailing sentence punctuation (`.` `,` `;` unmatched `)`) off literal URL links.
    Returns the number of link runs repaired or stripped.
    """
    links = native_links or []
    exact_map: dict[str, tuple[str, list[str]]] = {}
    norm_map: dict[str, tuple[str, list[str]]] = {}
    http_map: dict[str, tuple[str, list[str]]] = {}

    for label, uri in links:
        u = (uri or "").strip()
        if not u:
            continue
        lbl = (label or "").strip()
        for table, key in (
            (exact_map, u),
            (norm_map, _norm_uri_key(u)),
            (http_map, _scheme_agnostic_http_key(u) or ""),
        ):
            if not key:
                continue
            entry = table.get(key)
            if entry is None:
                table[key] = (u, [lbl] if lbl else [])
            elif lbl and lbl not in entry[1]:
                entry[1].append(lbl)

    def _match_native(href: str) -> tuple[str, list[str]] | None:
        h = href.strip()
        if h in exact_map:
            return exact_map[h]
        nk = _norm_uri_key(h)
        if nk in norm_map:
            return norm_map[nk]
        hk = _scheme_agnostic_http_key(h)
        if hk and hk in http_map:
            return http_map[hk]
        return None

    def _reconcile_runs(runs: list[TextRun]) -> tuple[list[TextRun], int]:
        if not any(r.href for r in runs):
            return runs, 0

        out: list[TextRun] = []
        changes = 0
        i = 0
        n = len(runs)
        while i < n:
            run = runs[i]
            if not run.href or run.href.strip().startswith("#"):
                out.append(run)
                i += 1
                continue

            # Group contiguous runs carrying the exact same href (handles line-wrapped literal URLs).
            j = i + 1
            while j < n and runs[j].href == run.href:
                j += 1
            group = runs[i:j]
            i = j

            raw_href = run.href.strip()
            low_href = raw_href.lower()
            if not low_href.startswith(("http://", "https://", "mailto:", "tel:")):
                out.extend(group)
                continue

            joined = "".join(r.text or "" for r in group)
            native_hit = _match_native(raw_href)
            if native_hit is not None:
                canon_href, native_labels = native_hit
            else:
                literal_span = _find_literal_target_span(joined, raw_href)
                if literal_span is None:
                    # Fallback for a literal URL split across a space/newline in joined text
                    compact = re.sub(r"\s+", "", joined)
                    literal_span = _find_literal_target_span(compact, raw_href)
                if literal_span is None:
                    # Ungrounded / hallucinated URL: strip href from the entire group.
                    for r in group:
                        out.append(r.model_copy(update={"href": None}))
                    changes += len(group)
                    continue
                core_href, _ = _strip_trailing_url_punct(raw_href)
                canon_href = core_href or raw_href
                native_labels = []

            if len(group) > 1:
                # Multi-run group: keep grounded href, trim trailing sentence punctuation on last run if literal.
                for idx_g, r in enumerate(group):
                    updated = r.model_copy(update={"href": canon_href}) if r.href != canon_href else r
                    if idx_g == len(group) - 1 and native_hit is None and updated.text:
                        core_txt, trail = _strip_trailing_url_punct(updated.text)
                        if trail and core_txt:
                            out.append(updated.model_copy(update={"text": core_txt, "footnote_text": None}))
                            out.append(
                                updated.model_copy(update={"text": trail, "href": None})
                            )
                            changes += 1
                            continue
                    if updated is not r:
                        changes += 1
                    out.append(updated)
                continue

            # Single run with grounded href: narrow if it swallowed surrounding text or trailing punctuation.
            single = group[0]
            txt = single.text or ""
            clean_txt = _clean(txt)
            native_covers_run = bool(native_labels) and any(
                len(_clean(lbl)) >= 0.70 * len(clean_txt) and ("\n" not in txt.strip() or "\n" in lbl)
                for lbl in native_labels
            )

            if not native_covers_run:
                lit_span = _find_literal_target_span(txt, canon_href)
                if lit_span is not None and (lit_span[0] > 0 or lit_span[1] < len(txt)):
                    out.extend(_split_run_at_span(single, lit_span[0], lit_span[1], canon_href))
                    changes += 1
                    continue
                if native_labels:
                    lbl_span = _find_native_label_span(txt, native_labels)
                    if lbl_span is not None:
                        out.extend(_split_run_at_span(single, lbl_span[0], lbl_span[1], canon_href))
                        changes += 1
                        continue

            if single.href != canon_href:
                out.append(single.model_copy(update={"href": canon_href}))
                changes += 1
            else:
                out.append(single)

        return out, changes

    total_changes = 0
    for blk in page_blocks:
        if isinstance(blk, (ParagraphBlock, QuoteBlock)):
            new_runs, c = _reconcile_runs(blk.runs)
            if c:
                blk.runs = new_runs
                total_changes += c
        elif isinstance(blk, ListBlock):
            for item in blk.items:
                new_runs, c = _reconcile_runs(item.runs)
                if c:
                    item.runs = new_runs
                    total_changes += c
        elif isinstance(blk, TableBlock):
            for row in blk.rows:
                for cell in row:
                    if cell.runs:
                        new_runs, c = _reconcile_runs(cell.runs)
                        if c:
                            cell.runs = new_runs
                            total_changes += c
    return total_changes
