from __future__ import annotations

import base64
import html
import re
import io
from pathlib import Path

from typing import Any

import latex2mathml.converter
from PIL import Image

from app.latex_to_typst import latex_to_clean_unicode
from app.math_speech import latex_to_spoken, split_aligned_latex
from app.normalizer import (
    _strip_leading_chars,
    document_metadata_title,
    infer_inline_blank_spec,
    item_has_own_label,
    labelled_list_depths,
    list_item_own_label_spec,
    list_own_label_families,
    normalize_ast,
)
from app.style_transfer import accessible_text_color
from app.schemas import (
    CodeBlock,
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    ListItem,
    MathBlock,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)

_RTL_LANG_PREFIXES = frozenset({"ar", "he", "iw", "fa", "ur", "yi", "ps", "sd"})
_PNG_PASSTHROUGH_MAX_BYTES = 35 * 1024
_FILL_BLANK_RE = re.compile(r"_{3,}")
_PAGE_ANCHOR_RE = re.compile(r"^#page-(\d+)$")
_FILL_BLANK_INLINE = (
    "display:inline-block;min-width:4.5em;height:0.9em;border-bottom:1.5px solid #374151;vertical-align:baseline;"
)


def _escape_html_with_blanks(
    text: str,
    *,
    canvas_safe: bool = False,
    inline_blank_fn: Any = None,
    context_before: str = "",
    context_after: str = "",
) -> str:
    """
    Escapes HTML text and turns printed fill-in underscore runs (`____`) into either:
    - genuine keyboard-accessible inline `<input>` controls (when `inline_blank_fn` is supplied
      in `web-form.html`), or
    - accessible visual blank lines with `role="img" aria-label="blank"` (in `page.html` / Canvas)
      so NVDA/JAWS never chants underscores.
    """
    if not text:
        return ""
    if "_" not in text or not _FILL_BLANK_RE.search(text):
        return html.escape(text, quote=True).replace("\n", "<br>")
    parts: list[str] = []
    pos = 0
    for m in _FILL_BLANK_RE.finditer(text):
        if m.start() > pos:
            parts.append(html.escape(text[pos : m.start()], quote=True).replace("\n", "<br>"))
        if inline_blank_fn is not None:
            before = (context_before + text[: m.start()])[-80:]
            after = (text[m.end() :] + context_after)[:60]
            parts.append(inline_blank_fn(before, after))
        elif canvas_safe:
            parts.append(f'<span role="img" aria-label="blank" style="{_FILL_BLANK_INLINE}">&#160;</span>')
        else:
            parts.append('<span class="fill-blank" role="img" aria-label="blank"></span>')
        pos = m.end()
    if pos < len(text):
        parts.append(html.escape(text[pos:], quote=True).replace("\n", "<br>"))
    return "".join(parts)


def _is_rtl_lang(lang: str) -> bool:
    return (lang or "en").split("-")[0].lower() in _RTL_LANG_PREFIXES


def _latex_to_mathml(latex: str, *, display: bool = False) -> str | None:
    s = (latex or "").strip()
    if s.startswith("$$") and s.endswith("$$") and len(s) >= 4:
        s = s[2:-2].strip()
    elif s.startswith("$") and s.endswith("$") and len(s) >= 2:
        s = s[1:-1].strip()
    if not s:
        return None
    s = r" , \quad ".join(split_aligned_latex(s))
    try:
        disp = "block" if display else "inline"
        mml = latex2mathml.converter.convert(s, display=disp)
        # A literal tab token means the converter did not understand the environment.
        return None if "<mi>&</mi>" in mml or "<mo>&</mo>" in mml else mml
    except Exception:
        return None


def _render_math_html(latex: str, spoken_alt: str, *, display: bool, canvas_safe: bool = False) -> str:
    clean_latex = (latex or "").strip()
    clean_spoken = (spoken_alt or "").strip()
    if not clean_latex and not clean_spoken:
        return ""
    resolved_spoken = clean_spoken or latex_to_spoken(clean_latex) or latex_to_clean_unicode(clean_latex)
    spoken_attr = html.escape(resolved_spoken, quote=True)
    mml = _latex_to_mathml(clean_latex, display=display) if clean_latex else None
    focus_attr = ' tabindex="0"' if display else ""
    inline_style = ' style="max-width: 100%; overflow-x: auto;"' if (display and canvas_safe) else ""
    if mml:
        # W3C MathML inside role="math" with aria-label (NO duplicate .sr-only to avoid double-reading!)
        tag = "div" if display else "span"
        cls = "math-block" if display else "math-inline"
        return f'<{tag} role="math" aria-label="{spoken_attr}" class="{cls}"{focus_attr}{inline_style}>{mml}</{tag}>'

    uni = html.escape(latex_to_clean_unicode(clean_latex or clean_spoken))
    tag = "div" if display else "span"
    cls = "math-block" if display else "math-inline"
    return f'<{tag} role="math" aria-label="{spoken_attr}" class="{cls}"{focus_attr}{inline_style}><span aria-hidden="true">{uni}</span></{tag}>'


def _render_runs_html(
    runs: list[TextRun],
    footnotes_out: list[str] | None = None,
    *,
    valid_page_anchors: set[str] | None = None,
    canvas_safe: bool = False,
    inline_blank_fn: Any = None,
) -> str:
    parts: list[str] = []
    plain_by_idx = [(r.text or "") if not r.math_latex else "" for r in runs]
    for r_idx, run in enumerate(runs):
        frag = ""
        if run.math_latex:
            frag = _render_math_html(
                run.math_latex,
                run.math_spoken or "",
                display=False,
            )
        elif run.text:
            if run.code:
                escaped = html.escape(run.text, quote=True).replace("\n", "<br>")
                frag = f"<code>{escaped}</code>"
            else:
                ctx_before = "".join(plain_by_idx[:r_idx])[-80:] if inline_blank_fn is not None else ""
                ctx_after = "".join(plain_by_idx[r_idx + 1 :])[:60] if inline_blank_fn is not None else ""
                frag = _escape_html_with_blanks(
                    run.text,
                    canvas_safe=canvas_safe,
                    inline_blank_fn=inline_blank_fn,
                    context_before=ctx_before,
                    context_after=ctx_after,
                )
            if run.italic:
                frag = f"<em>{frag}</em>"
            color = None if run.href else accessible_text_color(run.color)
            if run.bold or (color and run.text.strip()):
                # Coloured words are also bold so colour is never the only cue (WCAG 1.4.1).
                style_attr = f' style="color:{color}"' if color and run.text.strip() else ""
                frag = f"<strong{style_attr}>{frag}</strong>"
            if run.sup:
                frag = f"<sup>{frag}</sup>"
            elif run.sub:
                frag = f"<sub>{frag}</sub>"
            if run.lang:
                frag = f'<span lang="{html.escape(run.lang, quote=True)}">{frag}</span>'
            if run.href and run.text.strip():
                href_val = run.href.strip()
                if href_val.startswith("#"):
                    # Only emit internal #page-N links when the target anchor exists in this document
                    if _PAGE_ANCHOR_RE.match(href_val):
                        if valid_page_anchors and href_val in valid_page_anchors:
                            frag = f'<a href="{html.escape(href_val, quote=True)}">{frag}</a>'
                    else:
                        frag = f'<a href="{html.escape(href_val, quote=True)}">{frag}</a>'
                else:
                    safe_href = html.escape(href_val, quote=True)
                    frag = f'<a href="{safe_href}" rel="noopener noreferrer">{frag}</a>'

        if run.footnote_text and footnotes_out is not None:
            fn_num = len(footnotes_out) + 1
            footnotes_out.append(run.footnote_text)
            frag = (
                f'{frag}<sup id="fnref-{fn_num}">'
                f'<a href="#fn-{fn_num}" aria-label="Footnote {fn_num}">{fn_num}</a></sup>'
            )

        if frag:
            parts.append(frag)
    return "".join(parts)


def _ol_type(numbering: str | None, level: int) -> str | None:
    """HTML `type` for the label kind the source used at this depth ("a.", "1.a.", "(i)" ...)."""
    if not numbering:
        return None
    kinds = [ch for ch in numbering if ch in "1aAiI"]
    if not kinds:
        return None
    kind = kinds[min(level, len(kinds) - 1)]
    return None if kind == "1" else kind


_NUM_STYLE_RE = re.compile(r"^([(\[]?)([1aAiI])([.)\]]?)")


def _to_roman(n: int) -> str:
    out = ""
    for value, sym in ((1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"),
                       (50, "l"), (40, "xl"), (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i")):
        while n >= value:
            out += sym
            n -= value
    return out


def _typed_label(numbering: str | None, n: int) -> str | None:
    """ "(1)" -> "(3)" for item 3. None for the plain "1." / "a." kinds a browser draws itself."""
    m = _NUM_STYLE_RE.match(numbering or "")
    if not m or (not m.group(1) and m.group(3) in ("", ".")):
        return None
    kind = m.group(2)
    if kind == "1":
        val = str(n)
    elif kind in "aA":
        val = chr(ord("a") + (n - 1) % 26)
    else:
        val = _to_roman(n)
    return f"{m.group(1)}{val.upper() if kind in 'AI' else val}{m.group(3)}"


def _render_nested_list_html(
    blk: ListBlock,
    footnotes_out: list[str],
    *,
    valid_page_anchors: set[str] | None = None,
    canvas_safe: bool = False,
    inline_blank_fn: Any = None,
) -> str:
    """Renders a flat indent-based `ListBlock` as valid nested HTML5 `<ul>`/`<ol>` with hanging indents."""
    if not blk.items:
        return ""

    # Depths whose items carry the source's own label ("(A)", "(ii)") get a CSS hanging indent and no extra marker.
    labelled = labelled_list_depths(blk)
    fam_map = list_own_label_families(blk)
    hang_list_style = "list-style: none; padding-left: 2.25rem; margin: 0.35rem 0"
    hang_lbl_style = (
        "display: inline-block; min-width: 2.0rem; margin-left: -2.25rem; "
        "text-align: right; padding-right: 0.2rem; font-weight: 600"
    )

    def _tag_for(item: ListItem) -> str:
        if item.number is None and item_has_own_label(item):
            return "ol"
        is_ord = item.ordered if item.ordered is not None else blk.ordered
        return "ol" if is_ord else "ul"

    # "(1)" has no native CSS list-style-type: print the label in a hanging-indent gutter, as the PDF does.
    typed_top = _typed_label(blk.numbering, 1) is not None

    def _open(tag: str, depth: int, lvl: int) -> str:
        if tag != "ol":
            return f'<ul role="list" style="{hang_list_style}">' if lvl in labelled else "<ul>"
        if (typed_top and depth == 0) or lvl in labelled:
            return f'<ol role="list" style="{hang_list_style}">'
        list_type = _ol_type(blk.numbering, depth)
        return f'<ol type="{list_type}">' if list_type else "<ol>"

    def _li(item: ListItem) -> str | None:
        own = list_item_own_label_spec(item, fam_map.get(id(item)))
        if own is not None:
            _, num_val, raw_lbl, strip_n = own
            body_runs = _strip_leading_chars(item.runs, strip_n)
            content = _render_runs_html(
                body_runs,
                footnotes_out,
                valid_page_anchors=valid_page_anchors,
                canvas_safe=canvas_safe,
                inline_blank_fn=inline_blank_fn,
            )
            if not content.strip():
                return None
            return (
                f'<li value="{num_val}">'
                f'<span style="{hang_lbl_style}">{html.escape(raw_lbl)}</span> {content}'
            )

        content = _render_runs_html(
            item.runs,
            footnotes_out,
            valid_page_anchors=valid_page_anchors,
            canvas_safe=canvas_safe,
            inline_blank_fn=inline_blank_fn,
        )
        if not content.strip():
            return None
        is_ord = item.ordered if item.ordered is not None else blk.ordered
        if is_ord and item.number is not None:
            label = _typed_label(blk.numbering, int(item.number)) if item.indent == 0 else None
            if label:
                return (
                    f'<li value="{int(item.number)}">'
                    f'<span style="{hang_lbl_style}">{html.escape(label)}</span> {content}'
                )
            return f'<li value="{int(item.number)}">{content}'
        return f"<li>{content}"

    out: list[str] = []
    stack: list[tuple[int, str]] = []  # (indent_level, tag_name)

    for item in blk.items:
        li_html = _li(item)
        if li_html is None:
            continue
        lvl = max(0, min(4, item.indent))
        tag = _tag_for(item)

        if not stack:
            out.append(_open(tag, 0, lvl))
            stack.append((lvl, tag))
            out.append(li_html)
        elif lvl > stack[-1][0]:
            # Open nested list inside the currently open <li>
            out.append(_open(tag, len(stack), lvl))
            stack.append((lvl, tag))
            out.append(li_html)
        elif lvl == stack[-1][0]:
            if tag != stack[-1][1]:
                out.append(f"</li></{stack[-1][1]}>{_open(tag, len(stack) - 1, lvl)}")
                stack[-1] = (lvl, tag)
                out.append(li_html)
            else:
                out.append("</li>" + li_html)
        else:
            # Close deeper lists until reaching lvl
            while len(stack) > 1 and stack[-1][0] > lvl:
                _, closed_tag = stack.pop()
                out.append(f"</li></{closed_tag}>")
            if tag != stack[-1][1]:
                out.append(f"</li></{stack[-1][1]}>{_open(tag, len(stack) - 1, lvl)}")
                stack[-1] = (lvl, tag)
                out.append(li_html)
            else:
                out.append("</li>" + li_html)

    while stack:
        _, closed_tag = stack.pop()
        out.append(f"</li></{closed_tag}>")

    return "".join(out)


def _encode_standalone_figure_data_uri(img_path: Path) -> str | None:
    """
    Encodes a figure for standalone `accessible.html`:
    - Keeps PNG verbatim if `< 35 KB` (lossless crisp icons/diagrams)
    - Otherwise transcodes to compressed JPEG (`max_width=1200px, quality=82`)
      cutting standalone HTML file size 5-10x.
    """
    if not img_path.exists():
        return None
    raw = img_path.read_bytes()
    if len(raw) < _PNG_PASSTHROUGH_MAX_BYTES and img_path.suffix.lower() == ".png":
        b64 = base64.b64encode(raw).decode("ascii")
        return f"data:image/png;base64,{b64}"

    try:
        with Image.open(io.BytesIO(raw)) as im:
            rgb = im.convert("RGB")
            if rgb.width > 1200:
                ratio = 1200.0 / float(rgb.width)
                rgb = rgb.resize((1200, max(1, int(round(rgb.height * ratio)))), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            rgb.save(buf, format="JPEG", quality=82, optimize=True)
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return f"data:image/jpeg;base64,{b64}"
    except Exception:
        b64 = base64.b64encode(raw).decode("ascii")
        return f"data:image/png;base64,{b64}"


def _img_src_for_figure(
    blk: FigureBlock,
    figure_local_paths: dict[str, Path] | None,
    embed_base64: bool,
) -> str | None:
    if not embed_base64:
        return None
    p = (figure_local_paths or {}).get(blk.id)
    if p is None and blk.local_path:
        cand = Path(blk.local_path)
        if cand.exists():
            p = cand
    if p is not None and p.exists():
        return _encode_standalone_figure_data_uri(p)
    if blk.image_data_uri:
        return blk.image_data_uri
    return None


def _render_cell_html(
    cell: TableCell,
    footnotes_out: list[str],
    *,
    valid_page_anchors: set[str] | None = None,
    canvas_safe: bool = False,
    inline_blank_fn: Any = None,
) -> str:
    if cell.runs:
        return _render_runs_html(
            cell.runs,
            footnotes_out,
            valid_page_anchors=valid_page_anchors,
            canvas_safe=canvas_safe,
            inline_blank_fn=inline_blank_fn,
        )
    return _escape_html_with_blanks(
        cell.text, canvas_safe=canvas_safe, inline_blank_fn=inline_blank_fn
    )


def _render_table_html(
    blk: TableBlock,
    table_counter: int,
    footnotes: list[str],
    *,
    valid_page_anchors: set[str] | None = None,
    canvas_safe: bool = False,
    inline_blank_fn: Any = None,
) -> str:
    if not blk.rows:
        return ""
    header_rows = max(0, min(blk.header_rows, len(blk.rows)))
    use_ids = _table_needs_headers_ids(blk, header_rows)
    tbl_style = (
        ' style="border-collapse:collapse;width:100%;margin:1rem 0;"'
        if canvas_safe
        else ""
    )
    th_style = (
        ' style="border:1px solid #64748b;background:#f1f5f9;color:#0f172a;padding:8px;text-align:left;"'
        if canvas_safe
        else ""
    )
    td_style = (
        ' style="border:1px solid #64748b;color:#111827;padding:8px;text-align:left;"'
        if canvas_safe
        else ""
    )
    region_label = html.escape(blk.caption or "Data table", quote=True)
    # Snippets have no stylesheet. Keep any two-dimensional scrolling inside the focusable region.
    region_style = ' style="max-width: 100%; overflow-x: auto; overflow-wrap: normal"' if canvas_safe else ""
    t_parts = [f'<div class="table-wrap" role="region" tabindex="0" aria-label="{region_label}"{region_style}>']
    t_parts.append(f"<table{tbl_style}>")
    if blk.caption:
        t_parts.append(f"<caption>{html.escape(blk.caption)}</caption>")

    occupied: set[tuple[int, int]] = set()
    col_header_ids: dict[int, list[str]] = {}
    row_header_ids: dict[int, list[str]] = {}
    total_cols = max(1, sum(c.colspan for c in blk.rows[0]))

    def _place(r_idx: int, cspan: int, rspan: int) -> int:
        col = 0
        while (r_idx, col) in occupied:
            col += 1
        for rr in range(r_idx, r_idx + rspan):
            for cc in range(col, col + cspan):
                occupied.add((rr, cc))
        return col

    if header_rows > 0:
        t_parts.append("<thead>")
        for r_idx, row in enumerate(blk.rows[:header_rows]):
            t_parts.append("<tr>")
            for cell in row:
                col = _place(r_idx, cell.colspan, cell.rowspan)
                scope_val = "colgroup" if cell.colspan > 1 else "col"
                attrs: list[str] = []
                if use_ids:
                    hid = f"t{table_counter}-h-{r_idx}-{col}"
                    attrs.append(f'id="{hid}"')
                    parent_hids: list[str] = []
                    for cc in range(col, col + cell.colspan):
                        for ph in col_header_ids.get(cc, []):
                            if ph not in parent_hids:
                                parent_hids.append(ph)
                    if parent_hids:
                        attrs.append(f'headers="{" ".join(parent_hids)}"')
                    for cc in range(col, col + cell.colspan):
                        col_header_ids.setdefault(cc, []).append(hid)
                attrs.append(f'scope="{scope_val}"')
                if cell.colspan > 1:
                    attrs.append(f'colspan="{cell.colspan}"')
                if cell.rowspan > 1:
                    attrs.append(f'rowspan="{cell.rowspan}"')
                t_parts.append(
                    f"<th {' '.join(attrs)}{th_style}>"
                    f"{_render_cell_html(cell, footnotes, valid_page_anchors=valid_page_anchors, canvas_safe=canvas_safe, inline_blank_fn=inline_blank_fn)}</th>"
                )
            t_parts.append("</tr>")
        t_parts.append("</thead>")

    t_parts.append("<tbody>")
    for b_offset, row in enumerate(blk.rows[header_rows:]):
        r_idx = header_rows + b_offset
        t_parts.append("<tr>")
        for idx, cell in enumerate(row):
            col = _place(r_idx, cell.colspan, cell.rowspan)
            is_hdr = (
                cell.is_header
                or cell.header_scope in ("row", "both")
                or (blk.has_row_headers and idx == 0)
            )
            tag = "th" if is_hdr else "td"
            attrs = []
            if tag == "th":
                is_section_subhdr = cell.colspan >= total_cols and total_cols >= 2
                if use_ids:
                    hid = f"t{table_counter}-h-{r_idx}-{col}"
                    attrs.append(f'id="{hid}"')
                    if not is_section_subhdr:
                        for rr in range(r_idx, r_idx + cell.rowspan):
                            row_header_ids.setdefault(rr, []).append(hid)
                    parent_hids = []
                    for cc in range(col, col + cell.colspan):
                        for ph in col_header_ids.get(cc, []):
                            if ph not in parent_hids:
                                parent_hids.append(ph)
                    if parent_hids:
                        attrs.append(f'headers="{" ".join(parent_hids)}"')
                if cell.colspan > 1 and cell.header_scope in ("col", "both"):
                    attrs.append('scope="colgroup"')
                elif cell.rowspan > 1:
                    attrs.append('scope="rowgroup"')
                else:
                    attrs.append('scope="row"')
            elif use_ids:
                cell_hids: list[str] = []
                for cc in range(col, col + cell.colspan):
                    for ph in col_header_ids.get(cc, []):
                        if ph not in cell_hids:
                            cell_hids.append(ph)
                for rh in row_header_ids.get(r_idx, []):
                    if rh not in cell_hids:
                        cell_hids.append(rh)
                if cell_hids:
                    attrs.append(f'headers="{" ".join(cell_hids)}"')
            if cell.colspan > 1:
                attrs.append(f'colspan="{cell.colspan}"')
            if cell.rowspan > 1:
                attrs.append(f'rowspan="{cell.rowspan}"')
            attr_s = (" " + " ".join(attrs)) if attrs else ""
            style_s = th_style if tag == "th" else td_style
            t_parts.append(
                f"<{tag}{attr_s}{style_s}>"
                f"{_render_cell_html(cell, footnotes, valid_page_anchors=valid_page_anchors, canvas_safe=canvas_safe, inline_blank_fn=inline_blank_fn)}</{tag}>"
            )
        t_parts.append("</tr>")
    t_parts.append("</tbody></table></div>")
    return "".join(t_parts)


def _table_needs_headers_ids(blk: TableBlock, header_rows: int) -> bool:
    """
    W3C WAI H43: simple 1-level tables use `scope`; multi-level headers, spanning headers,
    or 2-axis tables (column + row headers) emit explicit `id` + `headers` associations.
    """
    if header_rows >= 2:
        return True
    if header_rows >= 1 and blk.has_row_headers:
        return True
    for row in blk.rows[:header_rows]:
        if any(c.colspan > 1 or c.rowspan > 1 for c in row):
            return True
    for row in blk.rows[header_rows:]:
        if any((c.is_header or c.header_scope in ("row", "both")) and (c.colspan > 1 or c.rowspan > 1) for c in row):
            return True
    return False


def _render_body_blocks_html(
    norm: DocumentAST,
    figure_local_paths: dict[str, Path] | None = None,
    embed_base64: bool = True,
    canvas_safe: bool = False,
) -> str:
    parts: list[str] = []
    footnotes: list[str] = []
    present_pages = {blk.page for blk in norm.blocks if blk.page >= 1}
    first_page = norm.page_range_start or (min(present_pages) if present_pages else 1)
    present_pages.add(first_page)
    valid_page_anchors = {f"#page-{p}" for p in present_pages}

    has_body_h1 = any(isinstance(b, HeadingBlock) and b.level == 1 for b in norm.blocks)
    if has_body_h1:
        parts.append(f'<span id="page-{first_page}" class="page-anchor"></span>')
    else:
        h1_id = f' id="page-{first_page}"'
        parts.append(f"<h1{h1_id}>{_escape_html_with_blanks(norm.title, canvas_safe=canvas_safe)}</h1>")
    emitted_pages: set[int] = {first_page}
    table_counter = 0

    for blk in norm.blocks:
        if blk.page >= 1 and blk.page not in emitted_pages:
            emitted_pages.add(blk.page)
            parts.append(f'<span id="page-{blk.page}" class="page-anchor"></span>')

        if isinstance(blk, HeadingBlock):
            lvl = max(1 if has_body_h1 else 2, min(6, blk.level))
            parts.append(f"<h{lvl}>{_escape_html_with_blanks(blk.text, canvas_safe=canvas_safe)}</h{lvl}>")

        elif isinstance(blk, ParagraphBlock):
            inner = _render_runs_html(
                blk.runs,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                canvas_safe=canvas_safe,
            )
            if inner.strip():
                parts.append(f"<p>{inner}</p>")

        elif isinstance(blk, ListBlock):
            list_html = _render_nested_list_html(
                blk,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                canvas_safe=canvas_safe,
            )
            if list_html:
                parts.append(list_html)

        elif isinstance(blk, TableBlock):
            if not blk.rows:
                continue
            table_counter += 1
            parts.append(
                _render_table_html(
                    blk,
                    table_counter,
                    footnotes,
                    valid_page_anchors=valid_page_anchors,
                    canvas_safe=canvas_safe,
                )
            )

        elif isinstance(blk, FigureBlock):
            alt_attr = html.escape(blk.alt_text, quote=True)
            cap_html = f"<figcaption>{html.escape(blk.caption)}</figcaption>" if blk.caption else ""
            if canvas_safe:
                # Canvas LMS strips ALL data:image/* URIs -> emit zero data URIs, reference bundle figures/{id}.jpg
                fig_file = html.escape(f"figures/{blk.id}.jpg", quote=True)
                parts.append(
                    f'<figure role="group" aria-label="{alt_attr}" data-figure-file="{fig_file}" '
                    f'style="border:1px solid #cbd5e1;padding:12px;margin:1rem 0;border-radius:6px;background:#f8fafc;">'
                    f'<p style="margin:0 0 0.4rem;"><strong>Figure ({fig_file}):</strong> {html.escape(blk.alt_text)}</p>'
                    f"{cap_html}</figure>"
                )
            else:
                img_src = _img_src_for_figure(blk, figure_local_paths, embed_base64=embed_base64)
                if img_src:
                    parts.append(f'<figure><img src="{img_src}" alt="{alt_attr}">{cap_html}</figure>')
                else:
                    parts.append(
                        f'<figure role="group" aria-label="{alt_attr}"><p><strong>Figure description:</strong> {html.escape(blk.alt_text)}</p>{cap_html}</figure>'
                    )

        elif isinstance(blk, MathBlock):
            parts.append(_render_math_html(blk.latex, blk.spoken_alt, display=blk.display, canvas_safe=canvas_safe))

        elif isinstance(blk, QuoteBlock):
            inner = _render_runs_html(
                blk.runs,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                canvas_safe=canvas_safe,
            )
            if inner.strip():
                parts.append(f"<blockquote><p>{inner}</p></blockquote>")

        elif isinstance(blk, CodeBlock):
            parts.append(f"<pre><code>{html.escape(blk.code)}</code></pre>")

        elif isinstance(blk, FormFieldBlock):
            if blk.source_field:
                continue  # copied from the source's AcroForm for the web form only
            parts.append(_render_form_field_html(blk))

    if footnotes:
        fn_items = "".join(
            f'<li id="fn-{i}">{html.escape(txt)} '
            f'<a href="#fnref-{i}" aria-label="Back to reference {i}">&#8617;</a></li>'
            for i, txt in enumerate(footnotes, start=1)
        )
        parts.append(
            '<section class="footnotes" aria-labelledby="footnotes-heading">'
            '<h2 id="footnotes-heading">Footnotes</h2>'
            f"<ol>{fn_items}</ol></section>"
        )

    return "\n".join(parts)


_FF_HELP = "display: block; font-size: 0.85em; color: #4b5563; margin-top: 0.2rem"
_FF_LINE = (
    "display: inline-block; min-width: 14rem; width: 52%; min-height: 1.6em; "
    "padding: 0.1rem 0.4rem; box-sizing: border-box; background: #f8fafc; "
    "border: 1px solid #475569; border-radius: 2px; vertical-align: middle"
)
_FF_LINE_BLOCK = (
    "display: block; width: 100%; min-height: 1.65em; margin-top: 0.3rem; "
    "padding: 0.15rem 0.4rem; box-sizing: border-box; background: #f8fafc; "
    "border: 1px solid #475569; border-radius: 2px"
)
_FF_AREA = (
    "display: block; min-height: 2.85em; margin-top: 0.35rem; padding: 0.25rem 0.4rem; "
    "box-sizing: border-box; background: #f8fafc; border: 1px solid #475569; border-radius: 2px"
)
_FF_BOX = (
    "display: inline-block; width: 0.9em; height: 0.9em; background: #f8fafc; "
    "border: 1px solid #475569; border-radius: 2px; vertical-align: -0.08em"
)


def _render_form_field_html(blk: FormFieldBlock) -> str:
    """A WCAG 1.4.11 (>= 3:1 contrast) visual form field on the reading page.

    The blank is drawn and hidden from screen readers (`aria-hidden="true"`), so the label is read
    once and no type word ("text", "checkbox") is spoken; interactive HTML entry lives in `web-form.html`
    and interactive PDF entry lives in `accessible.pdf`. Inline styles, because the Canvas snippet
    carries no stylesheet.
    """
    raw_label = blk.label.strip().rstrip(":")
    label = html.escape(raw_label)
    if blk.required:
        label += " (required)"
    help_html = (
        f'<span style="{_FF_HELP}">{html.escape(blk.help_text)}</span>'
        if blk.help_text and blk.help_text.strip() != blk.label.strip()
        else ""
    )
    value = html.escape(blk.value or "")
    wrap = "margin: 0.7rem 0; break-inside: avoid"
    kind = blk.field_type
    if kind in ("checkbox", "radio"):
        box_style = _FF_BOX + ("; border-radius: 50%" if kind == "radio" else "")
        box = f'<span style="{box_style}" aria-hidden="true"></span>'
        if blk.options:
            opts = " ".join(
                f'<span style="display: inline-block; max-width: 100%; margin-inline-end: 1.4em">{box} {html.escape(o)}</span>'
                for o in blk.options
            )
            return f'<p style="{wrap}">{label}<br>{opts}{help_html}</p>'
        return f'<p style="{wrap}">{box} {label}{help_html}</p>'
    if kind == "textarea":
        lbl_html = "" if blk.hide_label else label
        return f'<div style="{wrap}">{lbl_html}<span style="{_FF_AREA}" aria-hidden="true">{value}</span>{help_html}</div>'
    if kind == "select" and blk.options and not value:
        if len(blk.options) <= 10:
            opts_summary = f"One of: {html.escape(', '.join(blk.options))}"
        else:
            sample = ", ".join(blk.options[:4])
            opts_summary = f"Choose from {len(blk.options)} options (e.g., {html.escape(sample)}, …)"
        help_html = f'<span style="{_FF_HELP}">{opts_summary}</span>' + help_html
    if blk.hide_label:
        return f'<div style="{wrap}"><span style="{_FF_LINE_BLOCK}" aria-hidden="true">{value}</span>{help_html}</div>'
    if len(raw_label) > 28:
        return f'<div style="{wrap}">{label}<span style="{_FF_LINE_BLOCK}" aria-hidden="true">{value}</span>{help_html}</div>'
    lbl_col = f'<span style="display: inline-block; min-width: 12rem; vertical-align: middle">{label}</span>'
    return f'<p style="{wrap}">{lbl_col} <span style="{_FF_LINE}" aria-hidden="true">{value}</span>{help_html}</p>'


_SANS_STACK = 'Inter, "Noto Sans", "Noto Sans CJK SC", "Noto Sans Arabic", "Noto Sans Hebrew", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
_SERIF_STACK = '"Liberation Serif", "Times New Roman", "Noto Serif", Georgia, "Noto Serif CJK SC", serif'


def _body_font_stack(ast: DocumentAST) -> str:
    """Serif sources stay serif on the web too; justification is left out on purpose (WCAG 1.4.8)."""
    return _SERIF_STACK if ast.style is not None and ast.style.font_family == "serif" else _SANS_STACK


def compile_wcag_html(
    ast: DocumentAST,
    figure_local_paths: dict[str, Path] | None = None,
) -> tuple[str, str]:
    """
    Returns `(standalone_wcag_html, canvas_lms_snippet_html)`.
    - `standalone_wcag_html`: WCAG 2.1 AA full HTML document with `dir="rtl"` when RTL,
      keyboard-scrollable `<div class="table-wrap" role="region" tabindex="0">`,
      W3C MathML (`<math>`), nested lists, bidirectional footnotes, and compressed JPEG figures.
    - `canvas_lms_snippet_html`: Canvas RCE-safe HTML snippet with **ZERO `data:image/*` base64 URIs**
      (references `figures/{id}.jpg` from `bundle.zip`).
    """
    norm = normalize_ast(ast, repair_mode=False)
    body_html = _render_body_blocks_html(
        norm, figure_local_paths=figure_local_paths, embed_base64=True, canvas_safe=False
    )
    canvas_html = _render_body_blocks_html(
        norm, figure_local_paths=figure_local_paths, embed_base64=False, canvas_safe=True
    )

    dir_attr = ' dir="rtl"' if _is_rtl_lang(norm.lang) else ""
    # Preserve language and wrapping when pasted into a different site's content area.
    canvas_html = (
        f'<div lang="{html.escape(norm.lang, quote=True)}"{dir_attr} style="overflow-wrap: anywhere; line-height: 1.65">\n'
        f'{canvas_html}\n</div>'
    )
    standalone = f"""<!DOCTYPE html>
<html lang="{html.escape(norm.lang, quote=True)}"{dir_attr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(document_metadata_title(norm))}</title>
  <style>
    :root {{ color-scheme: light; }}
    body {{
      font-family: {_body_font_stack(norm)};
      color: #111827;
      background: #ffffff;
      line-height: 1.65;
      overflow-wrap: anywhere;
      max-width: 72ch;
      margin: 0 auto;
      padding: 2rem 1.25rem 4rem;
    }}
    .skip-link {{
      position: absolute;
      left: -9999px;
      top: 0;
      background: #0f172a;
      color: #ffffff;
      padding: 0.6rem 1rem;
      z-index: 100;
    }}
    .skip-link:focus {{ left: 1rem; top: 1rem; }}
    h1, h2, h3, h4, h5, h6 {{ color: #0f172a; line-height: 1.25; margin: 1.75rem 0 0.5rem; }}
    h1 {{ font-size: 2rem; margin-top: 0; margin-bottom: 1.25rem; }}
    h2 {{ font-size: 1.45rem; margin-top: 2.25rem; }}
    h3 {{ font-size: 1.2rem; }}
    h4, h5, h6 {{ font-size: 1.05rem; }}
    /* A heading binds to the text it introduces, and a heading under a heading stays with it. */
    :is(h1, h2, h3, h4, h5, h6) + * {{ margin-top: 0; }}
    :is(h1, h2, h3, h4, h5, h6) + :is(h2, h3, h4, h5, h6) {{ margin-top: 0.6rem; }}
    li + li {{ margin-top: 0.3em; }}
    a {{ color: #1d4ed8; text-decoration: underline; text-underline-offset: 2px; }}
    a:focus, .table-wrap:focus, .math-block:focus {{ outline: 3px solid #1d4ed8; outline-offset: 2px; }}
    .table-wrap {{ overflow-x: auto; overflow-wrap: normal; margin: 1.25rem 0; border-radius: 4px; }}
    table {{ border-collapse: collapse; width: 100%; }}
    caption {{ font-weight: 700; text-align: left; margin-bottom: 0.5rem; color: #0f172a; }}
    th, td {{ border: 1px solid #64748b; padding: 0.55rem 0.75rem; text-align: left; vertical-align: top; }}
    thead th, tbody th {{ background: #f1f5f9; color: #0f172a; font-weight: 700; }}
    .fill-blank {{ display: inline-block; min-width: 4.5em; height: 0.9em; border-bottom: 1.5px solid #374151; vertical-align: baseline; }}
    .page-anchor {{ display: block; height: 0; overflow: hidden; }}
    figure {{ margin: 1.5rem 0; }}
    figure img {{ max-width: 100%; height: auto; display: block; border: 1px solid #64748b; border-radius: 4px; }}
    figcaption {{ font-size: 0.92rem; color: #374151; margin-top: 0.45rem; }}
    blockquote {{ border-left: 4px solid #334155; margin: 1.25rem 0; padding: 0.25rem 0 0.25rem 1rem; color: #1f2937; }}
    pre {{ background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 0.85rem; overflow-x: auto; }}
    code {{ font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.92em; }}
    .math-block {{ background: #f8fafc; border: 1px solid #e2e8f0; padding: 0.75rem 1rem; border-radius: 6px; font-size: 1.05rem; margin: 1rem 0; overflow-x: auto; }}
    .math-inline {{ display: inline-block; }}
    .footnotes {{ margin-top: 2.5rem; padding-top: 1rem; border-top: 1px solid #cbd5e1; font-size: 0.95rem; }}
    @media print {{ body {{ max-width: none; padding: 0; }} .skip-link {{ display: none; }} .table-wrap {{ overflow: visible; }} }}
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <main id="main-content">
{body_html}
  </main>
</body>
</html>
"""
    return standalone, canvas_html


def _block_has_interactive_control(blk: Any) -> bool:
    if isinstance(blk, FormFieldBlock):
        return True
    if isinstance(blk, ParagraphBlock):
        return bool(_FILL_BLANK_RE.search("".join(r.text or "" for r in blk.runs if not r.math_latex)))
    if isinstance(blk, TableBlock):
        return any(
            bool(_FILL_BLANK_RE.search(c.text or ""))
            or any(
                bool(_FILL_BLANK_RE.search(r.text or ""))
                for r in (c.runs or [])
                if not r.math_latex
            )
            for row in blk.rows
            for c in row
        )
    if isinstance(blk, ListBlock):
        return any(
            bool(_FILL_BLANK_RE.search("".join(r.text or "" for r in it.runs if not r.math_latex)))
            for it in blk.items
        )
    return False


def _render_interactive_form_field_html(
    fld: FormFieldBlock,
    sec_idx: int,
    f_idx: int,
    used_ids: set[str],
) -> str:
    slug = re.sub(r"[^A-Za-z0-9_.-]+", "_", (fld.field_name or fld.id or f"field_{f_idx}")).strip("_") or f"field_{f_idx}"
    base_fid = f"fld-{sec_idx}-{f_idx}-{slug}"
    fid = base_fid
    suffix = 2
    while fid in used_ids:
        fid = f"{base_fid}-{suffix}"
        suffix += 1
    used_ids.add(fid)

    fid_esc = html.escape(fid, quote=True)
    fname = html.escape(fld.field_name or slug, quote=True)
    raw_label = fld.label.strip().rstrip(":")
    flabel = html.escape(raw_label)
    lbl_cls = ' class="sr-only"' if fld.hide_label else ""
    req_attr = ' required aria-required="true"' if fld.required else ""
    req_badge = ' <span class="req" aria-hidden="true">*</span>' if (fld.required and not fld.hide_label) else ""
    help_id = f"{fid_esc}-help"
    has_help = bool(fld.help_text and fld.help_text.strip() != raw_label)
    desc_attr = f' aria-describedby="{help_id}"' if has_help else ""
    help_html = (
        f'<p id="{help_id}" class="help-text">{html.escape(fld.help_text.strip())}</p>'
        if has_help
        else ""
    )
    val_attr = f' value="{html.escape(fld.value, quote=True)}"' if fld.value else ""

    if fld.field_type == "textarea":
        return (
            f'<div class="field"><label for="{fid_esc}"{lbl_cls}>{flabel}{req_badge}</label>'
            f'<textarea id="{fid_esc}" name="{fname}" rows="3"{req_attr}{desc_attr}>'
            f"{html.escape(fld.value or '')}</textarea>{help_html}</div>"
        )
    if fld.field_type == "select":
        val_low = (fld.value or "").strip().lower()
        opts = "".join(
            f'<option value="{html.escape(o, quote=True)}"'
            f'{" selected" if (val_low and o.strip().lower() == val_low) else ""}>'
            f"{html.escape(o)}</option>"
            for o in (fld.options or ["Select an option"])
        )
        return (
            f'<div class="field"><label for="{fid_esc}"{lbl_cls}>{flabel}{req_badge}</label>'
            f'<select id="{fid_esc}" name="{fname}"{req_attr}{desc_attr}>'
            f'<option value="">-- Choose --</option>{opts}</select>{help_html}</div>'
        )
    if fld.field_type == "radio" and fld.options:
        chosen = {v.strip().lower() for v in (fld.value or "").split(",") if v.strip()}
        radios = "".join(
            f'<label class="choice"><input type="radio" id="{fid_esc}-{oi}" name="{fname}" '
            f'value="{html.escape(o, quote=True)}"'
            f'{" checked" if o.strip().lower() in chosen else ""}{req_attr}> {html.escape(o)}</label>'
            for oi, o in enumerate(fld.options, start=1)
        )
        return (
            f'<fieldset class="sub-fieldset"><legend>{flabel}{req_badge}</legend>'
            f'<div class="choice-group"{desc_attr}>{radios}</div>{help_html}</fieldset>'
        )
    if fld.field_type == "checkbox":
        if fld.options:
            chosen = {v.strip().lower() for v in (fld.value or "").split(",") if v.strip()}
            checks = "".join(
                f'<label class="choice"><input type="checkbox" id="{fid_esc}-{oi}" name="{fname}" '
                f'value="{html.escape(o, quote=True)}"'
                f'{" checked" if o.strip().lower() in chosen else ""}> {html.escape(o)}</label>'
                for oi, o in enumerate(fld.options, start=1)
            )
            return (
                f'<fieldset class="sub-fieldset"><legend>{flabel}{req_badge}</legend>'
                f'<div class="choice-group"{desc_attr}>{checks}</div>{help_html}</fieldset>'
            )
        is_chk = (fld.value or "").strip().lower() in {"true", "yes", "on", "checked", "x", "1"}
        chk_attr = " checked" if is_chk else ""
        return (
            f'<div class="field field-check">'
            f'<input type="checkbox" id="{fid_esc}" name="{fname}" value="yes"{chk_attr}{req_attr}{desc_attr}>'
            f'<label for="{fid_esc}">{flabel}{req_badge}</label>{help_html}</div>'
        )
    if fld.field_type == "signature":
        sig_help_id = f"{fid_esc}-sig-help"
        return (
            f'<div class="field"><label for="{fid_esc}"{lbl_cls}>{flabel}{req_badge}</label>'
            f'<input type="text" id="{fid_esc}" name="{fname}" autocomplete="name" '
            f'placeholder="Type full legal name to sign"{req_attr} aria-describedby="{sig_help_id}"{val_attr}>'
            f'<p id="{sig_help_id}" class="help-text">'
            f"{html.escape(fld.help_text or 'Type your full name as an electronic signature, or print this page to sign by hand.')}"
            f"</p></div>"
        )
    input_type = fld.field_type if fld.field_type in ("text", "email", "tel", "number", "date") else "text"
    return (
        f'<div class="field"><label for="{fid_esc}"{lbl_cls}>{flabel}{req_badge}</label>'
        f'<input type="{input_type}" id="{fid_esc}" name="{fname}"{req_attr}{desc_attr}{val_attr}>'
        f"{help_html}</div>"
    )


def compile_accessible_web_form(
    ast: DocumentAST,
    figure_local_paths: dict[str, Path] | None = None,
) -> str:
    """
    Generates a **100% script-free**, full-context WCAG 2.1/2.2 AA HTML5 `<form>` (`web-form.html`)
    mirroring the complete normalized document in lockstep with `accessible.pdf` and Review Studio:
    - Interactive sections render inside `<fieldset><legend>...</legend>` with ALL surrounding
      instructions, legal clauses, lists, tables, figures, math, inline `<input>` blanks (with
      descriptive `aria-label`), explicit `<label for>`, `.sr-only` labels for `hide_label` fields,
      and `aria-describedby` hints.
    - Read-only statutory/reference appendices (sections with zero controls, e.g. Rule 45) render
      in full `<section class="reference-section">` blocks with strict WCAG heading order (`h1 -> h2 -> h3`).
    - Backwards-compatible with legacy ASTs carrying `source_field=True` shadow blocks while operating
      natively on clean shadow-free ASTs (so Review Studio edits flow 1:1 into `web-form.html`).
    """
    norm = normalize_ast(ast, repair_mode=False)
    dir_attr = ' dir="rtl"' if _is_rtl_lang(norm.lang) else ""
    doc_title = document_metadata_title(norm)

    present_pages = {blk.page for blk in norm.blocks if blk.page >= 1}
    first_page = norm.page_range_start or (min(present_pages) if present_pages else 1)
    present_pages.add(first_page)
    valid_page_anchors = {f"#page-{p}" for p in present_pages}

    # Backwards-compat: if a legacy stored AST carries `source_field=True` shadow blocks, render those
    # for FormFieldBlocks; on all new shadow-free ASTs, render the exact visible blocks 1:1 with Studio & PDF.
    from_source = any(isinstance(b, FormFieldBlock) and b.source_field for b in norm.blocks)
    filtered: list[Any] = [
        b
        for b in norm.blocks
        if not isinstance(b, FormFieldBlock) or (b.source_field if from_source else not b.source_field)
    ]

    # Group blocks into ordered top-level sections: (title, heading_level, blocks)
    # Pre-heading metadata lines (e.g. `AO 88B (Rev. 02/14)`) before the first HeadingBlock/FormFieldBlock
    # stay as clean intro lines right below <h1>.
    pre_blocks: list[Any] = []
    groups: list[tuple[str, int, list[Any]]] = []
    cur_title: str | None = None
    cur_level = 2
    cur_blocks: list[Any] = []

    def _flush() -> None:
        nonlocal cur_title, cur_blocks
        if cur_title is not None or cur_blocks:
            groups.append((cur_title or "Form Details", cur_level, cur_blocks))
            cur_title = None
            cur_blocks = []

    n_filt = len(filtered)
    for idx_b, blk in enumerate(filtered):
        # If a lone page-top header field (e.g. Page 2 `Civil Action No.`) sits right before a new
        # section heading on the same new page, pull it into that new section so it groups cleanly.
        if (
            isinstance(blk, FormFieldBlock)
            and cur_blocks
            and blk.page > cur_blocks[-1].page
            and idx_b + 1 < n_filt
            and isinstance(filtered[idx_b + 1], HeadingBlock)
            and filtered[idx_b + 1].level <= 2
            and filtered[idx_b + 1].page == blk.page
        ):
            _flush()
            cur_title = filtered[idx_b + 1].text
            cur_level = filtered[idx_b + 1].level
            cur_blocks = [blk]
            continue

        if isinstance(blk, HeadingBlock) and blk.level <= 2:
            if cur_title == blk.text and len(cur_blocks) == 1 and isinstance(cur_blocks[0], FormFieldBlock):
                # Heading already consumed as title for its page-top lead field above
                continue
            _flush()
            cur_title = blk.text
            cur_level = blk.level
            cur_blocks = []
            continue

        if isinstance(blk, FormFieldBlock) and blk.section:
            if cur_title != blk.section:
                _flush()
                cur_title = blk.section
                cur_level = 2
                cur_blocks = [blk]
                continue

        if cur_title is None and not groups and not _block_has_interactive_control(blk):
            pre_blocks.append(blk)
            continue

        if cur_title is None:
            cur_title = "Form Details"
            cur_level = 2
        cur_blocks.append(blk)

    _flush()

    footnotes: list[str] = []
    used_ids: set[str] = set()
    inline_counter = 0
    table_counter = 0
    emitted_pages: set[int] = {first_page}
    prev_heading_level = 1  # <h1> is always emitted at top of <main>

    def _make_inline_input_html(before: str, after: str) -> str:
        nonlocal inline_counter
        inline_counter += 1
        w_em, ftype, tip = infer_inline_blank_spec(before, after)
        slug = re.sub(r"[^a-z0-9]+", "_", tip.lower()).strip("_")[:24] or "blank"
        base_id = f"inline-{inline_counter}-{slug}"
        fid = base_id
        sfx = 2
        while fid in used_ids:
            fid = f"{base_id}-{sfx}"
            sfx += 1
        used_ids.add(fid)
        html_type = "date" if ftype == "date" else "text"
        w_val = max(10.0, w_em + 2.0) if html_type == "date" else max(6.5, w_em + 1.0)
        return (
            f'<input type="{html_type}" id="{html.escape(fid, quote=True)}" '
            f'name="{html.escape(f"inline_{slug}_{inline_counter}", quote=True)}" '
            f'aria-label="{html.escape(tip, quote=True)}" class="inline-input" '
            f'style="width: {w_val:.1f}em">'
        )

    def _render_non_field_block(blk: Any, *, interactive_blanks: bool) -> str:
        nonlocal table_counter, prev_heading_level
        anchor_prefix = ""
        if blk.page >= 1 and blk.page not in emitted_pages:
            emitted_pages.add(blk.page)
            anchor_prefix = f'<span id="page-{blk.page}" class="page-anchor"></span>'
        blank_fn = _make_inline_input_html if interactive_blanks else None

        if isinstance(blk, HeadingBlock):
            h_lvl = max(2, min(6, min(blk.level, prev_heading_level + 1)))
            prev_heading_level = h_lvl
            return f"{anchor_prefix}<h{h_lvl}>{_escape_html_with_blanks(blk.text, inline_blank_fn=blank_fn)}</h{h_lvl}>"
        if isinstance(blk, ParagraphBlock):
            inner = _render_runs_html(
                blk.runs,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=blank_fn,
            )
            return f"{anchor_prefix}<p>{inner}</p>" if inner.strip() else anchor_prefix
        if isinstance(blk, ListBlock):
            list_html = _render_nested_list_html(
                blk,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=blank_fn,
            )
            return f"{anchor_prefix}{list_html}" if list_html else anchor_prefix
        if isinstance(blk, TableBlock):
            if not blk.rows:
                return anchor_prefix
            table_counter += 1
            return anchor_prefix + _render_table_html(
                blk,
                table_counter,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=blank_fn,
            )
        if isinstance(blk, FigureBlock):
            alt_attr = html.escape(blk.alt_text, quote=True)
            cap_html = f"<figcaption>{html.escape(blk.caption)}</figcaption>" if blk.caption else ""
            img_src = _img_src_for_figure(blk, figure_local_paths, embed_base64=True)
            if img_src:
                return f'{anchor_prefix}<figure><img src="{img_src}" alt="{alt_attr}">{cap_html}</figure>'
            return (
                f'{anchor_prefix}<figure role="group" aria-label="{alt_attr}">'
                f"<p><strong>Figure description:</strong> {html.escape(blk.alt_text)}</p>{cap_html}</figure>"
            )
        if isinstance(blk, MathBlock):
            return anchor_prefix + _render_math_html(blk.latex, blk.spoken_alt, display=blk.display)
        if isinstance(blk, QuoteBlock):
            inner = _render_runs_html(
                blk.runs,
                footnotes,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=blank_fn,
            )
            return f"{anchor_prefix}<blockquote><p>{inner}</p></blockquote>" if inner.strip() else anchor_prefix
        if isinstance(blk, CodeBlock):
            return f"{anchor_prefix}<pre><code>{html.escape(blk.code)}</code></pre>"
        return anchor_prefix

    # Determine which groups contain interactive controls; trailing read-only reference sections
    # (e.g. statutory Rule 45 text after the form) render cleanly outside </form>.
    group_has_controls = [any(_block_has_interactive_control(b) for b in g_blks) for _, _, g_blks in groups]
    last_interactive_group = max((i for i, has_c in enumerate(group_has_controls) if has_c), default=-1)

    pre_html_parts = [
        rendered
        for blk in pre_blocks
        if (rendered := _render_non_field_block(blk, interactive_blanks=True))
    ]
    form_sections_html: list[str] = []
    trailing_ref_html: list[str] = []

    for g_idx, (sec_title, sec_lvl, g_blks) in enumerate(groups):
        has_ctrl = group_has_controls[g_idx]
        sec_num = g_idx + 1
        if has_ctrl:
            items: list[str] = [f"<fieldset><legend>{html.escape(sec_title)}</legend>"]
            f_counter = 0
            for blk in g_blks:
                if isinstance(blk, FormFieldBlock):
                    f_counter += 1
                    if blk.page >= 1 and blk.page not in emitted_pages:
                        emitted_pages.add(blk.page)
                        items.append(f'<span id="page-{blk.page}" class="page-anchor"></span>')
                    items.append(_render_interactive_form_field_html(blk, sec_num, f_counter, used_ids))
                else:
                    rendered = _render_non_field_block(blk, interactive_blanks=True)
                    if rendered:
                        items.append(rendered)
            items.append("</fieldset>")
            form_sections_html.append("\n".join(items))
        else:
            ref_items: list[str] = ['<section class="reference-section">']
            if sec_title and sec_title != "Form Details":
                h_lvl = max(2, min(6, min(sec_lvl, prev_heading_level + 1)))
                prev_heading_level = h_lvl
                ref_items.append(f"<h{h_lvl}>{html.escape(sec_title)}</h{h_lvl}>")
            for blk in g_blks:
                rendered = _render_non_field_block(blk, interactive_blanks=False)
                if rendered:
                    ref_items.append(rendered)
            ref_items.append("</section>")
            block_html = "\n".join(ref_items)
            if g_idx > last_interactive_group:
                trailing_ref_html.append(block_html)
            else:
                form_sections_html.append(block_html)

    if not form_sections_html:
        form_sections_html.append(
            "<fieldset><legend>Form Information</legend>"
            "<p>No interactive form fields were detected in this document.</p></fieldset>"
        )

    footnotes_html = ""
    if footnotes:
        fn_items = "".join(
            f'<li id="fn-{i}">{html.escape(txt)} '
            f'<a href="#fnref-{i}" aria-label="Back to reference {i}">&#8617;</a></li>'
            for i, txt in enumerate(footnotes, start=1)
        )
        footnotes_html = (
            '\n    <section class="footnotes" aria-labelledby="footnotes-heading">'
            '<h2 id="footnotes-heading">Footnotes</h2>'
            f"<ol>{fn_items}</ol></section>"
        )

    intro_html = "\n    ".join(pre_html_parts)
    form_body = "\n".join(form_sections_html)
    ref_body = ("\n" + "\n".join(trailing_ref_html)) if trailing_ref_html else ""

    return f"""<!DOCTYPE html>
<html lang="{html.escape(norm.lang, quote=True)}"{dir_attr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(doc_title)} — Accessible Web Form</title>
  <style>
    :root {{ color-scheme: light; }}
    body {{
      font-family: {_body_font_stack(norm)};
      color: #111827;
      background: #ffffff;
      line-height: 1.6;
      overflow-wrap: anywhere;
      max-width: 72ch;
      margin: 0 auto;
      padding: 2rem 1.25rem 4rem;
    }}
    .skip-link {{ position: absolute; left: -9999px; top: 0; background: #0f172a; color: #fff; padding: 0.6rem 1rem; z-index: 100; }}
    .skip-link:focus {{ left: 1rem; top: 1rem; }}
    .sr-only {{ position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }}
    .page-anchor {{ display: block; height: 0; overflow: hidden; }}
    h1 {{ font-size: 1.85rem; color: #0f172a; margin-top: 0; line-height: 1.25; }}
    h2 {{ font-size: 1.35rem; color: #0f172a; margin: 1.5rem 0 0.5rem; line-height: 1.25; }}
    h3 {{ font-size: 1.15rem; color: #0f172a; margin: 1.25rem 0 0.4rem; line-height: 1.25; }}
    h4, h5, h6 {{ font-size: 1.02rem; color: #0f172a; margin: 1rem 0 0.35rem; }}
    fieldset {{ min-width: 0; border: 1px solid #475569; border-radius: 6px; padding: 1.15rem 1.25rem; margin: 1.25rem 0; }}
    legend {{ font-weight: 700; color: #0f172a; padding: 0 0.45rem; font-size: 1.1rem; }}
    .sub-fieldset {{ border: 1px solid #64748b; padding: 0.85rem 1rem; margin: 0.85rem 0; }}
    .sub-fieldset legend {{ font-size: 0.98rem; }}
    .field {{ margin: 0.85rem 0; }}
    .field label {{ display: block; font-weight: 600; margin-bottom: 0.3rem; color: #0f172a; }}
    .field-check {{ display: flex; align-items: flex-start; gap: 0.55rem; }}
    .field-check input[type="checkbox"], .field-check input[type="radio"] {{ margin-top: 0.3rem; flex: 0 0 auto; width: 1.05rem; height: 1.05rem; accent-color: #0f172a; }}
    .field-check label {{ display: inline; font-weight: 500; margin-bottom: 0; color: #111827; }}
    input[type="text"], input[type="email"], input[type="tel"], input[type="number"], input[type="date"], select, textarea {{
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #475569;
      border-radius: 4px;
      padding: 0.5rem 0.65rem;
      font: inherit;
      color: #111827;
      background: #f8fafc;
    }}
    input.inline-input {{
      display: inline-block;
      width: auto;
      max-width: 100%;
      padding: 0.18rem 0.45rem;
      margin: 0.1rem 0.2rem;
      vertical-align: baseline;
    }}
    input:focus, select:focus, textarea:focus, a:focus, .table-wrap:focus {{ outline: 3px solid #1d4ed8; outline-offset: 2px; border-color: #1d4ed8; background: #ffffff; }}
    .choice-group {{ display: flex; flex-direction: column; gap: 0.4rem; margin-top: 0.35rem; }}
    .choice {{ display: flex; align-items: center; gap: 0.45rem; font-weight: 500; }}
    .req {{ color: #b91c1c; font-weight: 700; }}
    .help-text {{ margin: 0.25rem 0 0; font-size: 0.88rem; color: #4b5563; }}
    .reference-section {{ margin: 1.75rem 0; }}
    .table-wrap {{ overflow-x: auto; overflow-wrap: normal; margin: 1rem 0; border-radius: 4px; }}
    table {{ border-collapse: collapse; width: 100%; }}
    caption {{ font-weight: 700; text-align: left; margin-bottom: 0.5rem; color: #0f172a; }}
    th, td {{ border: 1px solid #64748b; padding: 0.5rem 0.65rem; text-align: left; vertical-align: top; }}
    thead th, tbody th {{ background: #f1f5f9; color: #0f172a; font-weight: 700; }}
    figure {{ margin: 1.25rem 0; }}
    figure img {{ max-width: 100%; height: auto; display: block; border: 1px solid #64748b; border-radius: 4px; }}
    figcaption {{ font-size: 0.92rem; color: #374151; margin-top: 0.4rem; }}
    blockquote {{ border-left: 4px solid #334155; margin: 1rem 0; padding: 0.25rem 0 0.25rem 1rem; color: #1f2937; }}
    a {{ color: #1d4ed8; text-decoration: underline; text-underline-offset: 2px; }}
    .footnotes {{ margin-top: 2rem; padding-top: 1rem; border-top: 1px solid #cbd5e1; font-size: 0.95rem; }}
    .print-note {{ margin-top: 1.5rem; padding: 0.85rem 1rem; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 0.92rem; }}
    @media print {{
      body {{ max-width: none; padding: 0; }}
      .skip-link, .print-note {{ display: none; }}
      .table-wrap {{ overflow: visible; }}
      fieldset {{ break-inside: avoid; }}
    }}
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <main id="main-content">
    <span id="page-{first_page}" class="page-anchor"></span>
    <h1>{html.escape(doc_title)}</h1>
    {intro_html}
    <form method="post" action="#" aria-label="{html.escape(doc_title, quote=True)}">
{form_body}
      <p class="print-note">This accessible HTML5 web form is 100% script-free. Fill it out in your browser and use Print (Ctrl+P / Cmd+P) to save a completed copy, or connect the form <code>action</code> attribute to your submission endpoint.</p>
    </form>{ref_body}{footnotes_html}
  </main>
</body>
</html>
"""
