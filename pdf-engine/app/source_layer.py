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


def _words_right_of(words: list[tuple], rect: fitz.Rect, max_words: int = 14) -> str:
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
        if w[4].endswith(":"):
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
        if edge - w[2] > 14 or len(picked) >= 5:
            break
        picked.insert(0, w[4])
        edge = w[0]
    text = _clean(" ".join(picked))
    if text.endswith(":") and 1 <= len(text.split()) <= 4 and re.search(r"[A-Za-z]{2}", text):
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
            prev = by_name.get(sp["name"])
            if prev is not None:
                if caption and caption not in prev["options"]:
                    prev["options"].append(caption)
                    prev["type"] = "radio"
                if sp["value"] and not prev["value"]:
                    prev["value"] = caption
                continue
            sp = dict(sp, options=[caption] if caption else [])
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
            if not sp["tooltip"] or sp["tooltip"].lower() == _humanize_name(sp["name"]).lower():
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


def add_source_fields(
    page: fitz.Page, page_num: int, page_blocks: list[Block], seen_names: set[str]
) -> list[Block]:
    """
    Copies the page's own fillable fields into its blocks as `source_field` blocks: the web form
    is built from them, the PDF and web page skip them. Each goes in front of the first heading
    printed below it, so the web form groups it under the right section. A field name seen on an
    earlier page (a case number repeated on every page) is one field, kept once.
    """
    fields = [(y, sp) for y, sp in widget_fields(page) if not sp["name"] or sp["name"] not in seen_names]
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
