from __future__ import annotations

import asyncio
import re
import subprocess
from pathlib import Path

from app.acroform_ua1 import FormWidgetSpec
from app.config import settings
from app.latex_to_typst import latex_to_clean_unicode, latex_to_typst_math
from app.normalizer import (
    _strip_leading_chars,
    document_metadata_title,
    extract_plain_text_from_blocks,
    item_has_own_label,
    labelled_list_depths,
    list_item_own_label_spec,
    list_own_label_families,
    normalize_ast,
)
from app.schemas import (
    CodeBlock,
    DocumentAST,
    FigureBlock,
    FormFieldBlock,
    HeadingBlock,
    ListBlock,
    MathBlock,
    ParagraphBlock,
    QuoteBlock,
    TableBlock,
    TableCell,
    TextRun,
)
from app.style_transfer import accessible_text_color
from app.text_quality import detect_scripts

# Characters that have special meaning in Typst markup mode
TYPST_ESCAPE_RE = re.compile(r"([\\#$*_<>@\[\]`~/=+-])")
_PARAGRAPH_ORDERED_LIST_RE = re.compile(r"(^|\n)([ \t]*)(\d+)\.(?=\s)")
_RTL_LANG_PREFIXES = frozenset({"ar", "he", "iw", "fa", "ur", "yi", "ps", "sd"})
_TYPST_LINK_SCHEMES = ("http://", "https://", "mailto:", "tel:")
_FILL_BLANK_RE = re.compile(r"_{3,}")
_PAGE_ANCHOR_RE = re.compile(r"^#page-(\d+)$")
_TYPST_BLANK_BOX = '#box(width: 4.2em, height: 0.85em, baseline: 0.15em, stroke: (bottom: 0.6pt + rgb("#374151")))[]'


_PUA_REPLACEMENTS: dict[str, str] = {
    "\uf020": " ",
    "\uf0b7": "•",
    "\uf0a7": "•",
    "\uf076": "•",
    "\uf0d8": "•",
    "\uf0a8": "•",
    "\uf06e": "•",
    "\uf075": "•",
    "\uf0fc": "✓",
    "\uf0fe": "✓",
    "\uf0fb": "✗",
    "\uf0fd": "✗",
    "\uf0ae": "→",
    "\uf0e0": "→",
    "\uf0de": "→",
    "\uf02d": "-",
    "\uf0b0": "°",
    "\uf0b1": "±",
    "\uf0b4": "×",
    "\uf0b8": "÷",
    "\uf0a3": "≤",
    "\uf0b3": "≥",
    "\uf0b9": "≠",
    "\uf0bb": "≈",
}


def _sanitize_pua_for_typst(text: str) -> str:
    """
    Maps common MS Word/Wingdings Private Use Area codepoints to standard Unicode
    and strips remaining unmappable PUA / U+FFFD glyphs that Typst `--pdf-standard ua-1`
    rejects when missing from the embedded font stack.
    """
    if not text:
        return ""
    out: list[str] = []
    for ch in text:
        if ch in _PUA_REPLACEMENTS:
            out.append(_PUA_REPLACEMENTS[ch])
            continue
        cp = ord(ch)
        if (
            ch == "\ufffd"
            or (0xE000 <= cp <= 0xF8FF)
            or (0xF0000 <= cp <= 0xFFFFD)
            or (0x100000 <= cp <= 0x10FFFD)
        ):
            continue
        out.append(ch)
    return "".join(out)


def escape_typst_markup(text: str) -> str:
    if not text:
        return ""
    cleaned = _sanitize_pua_for_typst(text).replace("\r\n", "\n").replace("\r", "\n")
    cleaned = "".join(ch for ch in cleaned if ch == "\n" or ch == "\t" or ord(ch) >= 32)
    return TYPST_ESCAPE_RE.sub(r"\\\1", cleaned)


def _infer_inline_blank_spec(before: str, after: str) -> tuple[float, str, str]:
    """Returns `(width_em, field_type, tooltip)` for an inline `______` blank inside prose."""
    b_clean = re.sub(r"\s+", " ", re.sub(r"_{2,}", " ", before)).strip()
    a_clean = re.sub(r"\s+", " ", re.sub(r"_{2,}", " ", after)).strip()
    m_after_sig = re.match(
        r"^\s*\n\s*(Signature\s+of\s+[A-Za-z ]+?|[A-Z][A-Za-z'’ ]*\bsignature)(?=\s*(?:\n|OR\b|$))",
        after,
    )
    if m_after_sig:
        sig_tip = re.sub(r"\s+", " ", m_after_sig.group(1)).strip()
        return 9.5, "signature", sig_tip
    if b_clean.endswith(("$", "€", "£", "¥")):
        stem = b_clean[:-1].strip(" ,;:")
        words = stem.split()[-4:] if stem else []
        tip = (" ".join(words).strip(" ,;:") + " ($)") if words else "Amount ($)"
        return 5.8, "text", tip[:1].upper() + tip[1:]
    if re.search(r"\bon\s*\(date\)\s*:?\s*$", b_clean, re.IGNORECASE):
        if "received" in b_clean.lower():
            return 7.2, "date", "Date received (on date)"
        return 7.2, "date", "On (date)"
    m_paren = re.search(r"\(([^()\n]{3,60})\)\s*:?\s*$", b_clean)
    if m_paren:
        tip = m_paren.group(1).strip()
        if re.search(r"\bdate\b", tip, re.IGNORECASE):
            return 7.2, "date", tip[:1].upper() + tip[1:]
        return 9.5, "text", tip[:1].upper() + tip[1:]
    if re.search(r"\bdate\b\)?\s*:?\s*$", b_clean, re.IGNORECASE):
        return 7.2, "date", "Date"
    if a_clean.lower().startswith("district"):
        return 8.0, "text", "Judicial district"
    tail_words = b_clean.rstrip(": ").split()[-4:]
    tip = " ".join(tail_words) if tail_words else "Fill-in blank"
    return 9.0, "text", tip[:1].upper() + tip[1:]


def markup_with_line_breaks(
    text: str,
    *,
    inline_blank_fn: Any = None,
    context_before: str = "",
    context_after: str = "",
) -> str:
    """
    Escaped markup where each newline is a real line break (a backslash and a space), as in
    the HTML version's `<br>`. Written inline, never as a raw newline: one of those would end
    a list item or start a new paragraph in Typst markup.
    Printed fill-in underscore runs (`____`) render as compact inline interactive boxes on forms
    (or clean visual horizontal rules in non-form prose) so screen readers never chant underscores.
    """
    if not text:
        return ""
    if "_" not in text or not _FILL_BLANK_RE.search(text):
        return escape_typst_markup(text).replace("\n", " \\ ")
    parts: list[str] = []
    pos = 0
    for m in _FILL_BLANK_RE.finditer(text):
        if m.start() > pos:
            parts.append(escape_typst_markup(text[pos : m.start()]).replace("\n", " \\ "))
        if inline_blank_fn is not None:
            before = (context_before + text[: m.start()])[-80:]
            after = (text[m.end() :] + context_after)[:60]
            parts.append(inline_blank_fn(before, after))
        else:
            parts.append(_TYPST_BLANK_BOX)
        pos = m.end()
    if pos < len(text):
        parts.append(escape_typst_markup(text[pos:]).replace("\n", " \\ "))
    return "".join(parts)


def escape_typst_string(text: str) -> str:
    if not text:
        return ""
    cleaned = _sanitize_pua_for_typst(text)
    cleaned = "".join(ch for ch in cleaned if ch == " " or ord(ch) >= 32)
    cleaned = cleaned.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")
    return cleaned


def escape_typst_raw_string(code: str) -> str:
    """Escapes a string literal for `#raw("...", block: true)` while preserving `\\n` and `\\t`."""
    if not code:
        return ""
    normalized = _sanitize_pua_for_typst(code).replace("\r\n", "\n").replace("\r", "\n")
    out: list[str] = []
    for ch in normalized:
        if ch == "\\":
            out.append("\\\\")
        elif ch == '"':
            out.append('\\"')
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\t":
            out.append("\\t")
        elif ord(ch) >= 32:
            out.append(ch)
    return "".join(out)


def _select_font_stack(ast: DocumentAST) -> list[str]:
    """Builds a dynamic script-matched font stack for Latin, CJK, Arabic, Hebrew, Devanagari, Thai."""
    lang_prefix = (ast.lang or "en").split("-")[0].lower()
    full_text = f"{ast.title} {extract_plain_text_from_blocks(ast.blocks)}"
    scripts, _ = detect_scripts(full_text)
    script_set = set(scripts)

    is_serif = ast.style is not None and ast.style.font_family == "serif"
    # Serif sources (Times, Palatino, Garamond...) keep a serif face so the file reads as the same document.
    fonts: list[str] = (
        ["Liberation Serif", "Times New Roman", "Noto Serif", "DejaVu Serif"] if is_serif else ["Inter", "Noto Sans"]
    )

    if "CJK" in script_set or lang_prefix in ("zh", "ja", "ko"):
        if lang_prefix == "ja":
            fonts.extend(["Noto Sans CJK JP", "Noto Sans CJK SC", "Yu Gothic", "Meiryo"])
        elif lang_prefix == "ko":
            fonts.extend(["Noto Sans CJK KR", "Noto Sans CJK SC", "Malgun Gothic"])
        elif ast.lang.lower() in ("zh-tw", "zh-hk", "zh-hant"):
            fonts.extend(["Noto Sans CJK TC", "Noto Sans CJK SC", "Microsoft JhengHei"])
        else:
            fonts.extend(["Noto Sans CJK SC", "Noto Sans CJK JP", "Noto Sans CJK TC", "Microsoft YaHei"])

    if "Arabic" in script_set or lang_prefix in ("ar", "fa", "ur"):
        fonts.extend(["Noto Sans Arabic", "Tahoma"])

    if "Hebrew" in script_set or lang_prefix in ("he", "iw", "yi"):
        fonts.extend(["Noto Sans Hebrew"])

    if "Devanagari" in script_set or lang_prefix in ("hi", "mr", "ne", "sa"):
        fonts.extend(["Noto Sans Devanagari", "Nirmala UI"])

    if "Thai" in script_set or lang_prefix == "th":
        fonts.extend(["Noto Sans Thai", "Leelawadee UI"])

    if is_serif:
        fonts.extend(["Inter", "Noto Sans"])
    fonts.extend(["Segoe UI", "Liberation Sans", "DejaVu Sans", "Arial"])

    # Deduplicate while preserving priority order
    seen: set[str] = set()
    ordered: list[str] = []
    for f in fonts:
        if f not in seen:
            seen.add(f)
            ordered.append(f)
    return ordered


def _clamp_size(pt: float) -> float:
    return round(max(8.0, min(16.0, float(pt))) * 2) / 2


def _heading_size(body_pt: float, ratio: float) -> float:
    return round(body_pt * ratio * 2) / 2


def _is_rtl_lang(lang: str) -> bool:
    return (lang or "en").split("-")[0].lower() in _RTL_LANG_PREFIXES


def _render_inline_math_typst(latex: str, spoken: str | None, safe_unicode_only: bool = False) -> str:
    alt_str = escape_typst_string(spoken or f"Mathematical expression: {latex}")
    if not safe_unicode_only:
        typst_expr = latex_to_typst_math(latex)
        if typst_expr:
            return f'#math.equation(block: false, alt: "{alt_str}", ${typst_expr}$);'
    uni = escape_typst_string(latex_to_clean_unicode(latex))
    return f'#math.equation(block: false, alt: "{alt_str}", $ "{uni}" $);'


def _render_runs_typst(
    runs: list[TextRun],
    *,
    safe_math_unicode: bool = False,
    escape_leading_ordered_num: bool = False,
    valid_page_anchors: set[str] | None = None,
    inline_blank_fn: Any = None,
) -> str:
    parts: list[str] = []
    plain_by_idx = [(r.text or "") if not r.math_latex else "" for r in runs]
    for r_idx, run in enumerate(runs):
        frag = ""
        is_code_call = False
        if run.math_latex:
            frag = _render_inline_math_typst(
                run.math_latex, run.math_spoken, safe_unicode_only=safe_math_unicode
            )
        elif run.text:
            if run.code:
                escaped_str = escape_typst_string(run.text)
                frag = f'#raw("{escaped_str}")'
                is_code_call = True
            else:
                ctx_before = "".join(plain_by_idx[:r_idx])[-80:] if inline_blank_fn is not None else ""
                ctx_after = "".join(plain_by_idx[r_idx + 1 :])[:60] if inline_blank_fn is not None else ""
                frag = markup_with_line_breaks(
                    run.text,
                    inline_blank_fn=inline_blank_fn,
                    context_before=ctx_before,
                    context_after=ctx_after,
                )
                if run.bold and run.italic:
                    frag = f"#strong[#emph[{frag}]]"
                    is_code_call = True
                elif run.bold:
                    frag = f"#strong[{frag}]"
                    is_code_call = True
                elif run.italic:
                    frag = f"#emph[{frag}]"
                    is_code_call = True
                color = None if run.href else accessible_text_color(run.color)
                if color and run.text.strip():
                    # Colour is never the only cue (WCAG 1.4.1): coloured words are also bold.
                    if not run.bold:
                        frag = f"#strong[{frag}]"
                    frag = f'#text(fill: rgb("{color}"))[{frag}]'
                    is_code_call = True
            if run.sup:
                frag = f"#super[{frag}]"
                is_code_call = True
            elif run.sub:
                frag = f"#sub[{frag}]"
                is_code_call = True
            if run.lang:
                frag = f'#text(lang: "{escape_typst_string(run.lang)}")[{frag}]'
                is_code_call = True
            if run.href and run.text.strip():
                href_val = run.href.strip()
                m_pg = _PAGE_ANCHOR_RE.match(href_val)
                if m_pg and valid_page_anchors and href_val in valid_page_anchors:
                    frag = f"#link(<page-{m_pg.group(1)}>)[{frag}]"
                    is_code_call = True
                elif href_val.lower().startswith(_TYPST_LINK_SCHEMES):
                    safe_url = escape_typst_string(href_val)
                    frag = f'#link("{safe_url}")[{frag}]'
                    is_code_call = True
            if is_code_call:
                # Terminate Typst code expression so an immediately following `(`, `[`, or `.`
                # in the next TextRun is parsed as literal markup text, never as function arguments.
                frag = f"{frag};"

        if run.footnote_text:
            fn_escaped = escape_typst_markup(run.footnote_text)
            frag = f"{frag}#footnote[{fn_escaped}];"

        if frag:
            parts.append(frag)

    joined = "".join(parts)
    if escape_leading_ordered_num and joined:
        # Prevent Typst from turning "\n1. Not a list" inside a paragraph into an <L> PDF list tag
        joined = _PARAGRAPH_ORDERED_LIST_RE.sub(r"\1\2\3\\.", joined)
    return joined


def _render_math_block_typst(block: MathBlock, safe_unicode_only: bool = False) -> str:
    alt_str = escape_typst_string(block.spoken_alt)
    is_block = "true" if block.display else "false"
    if not safe_unicode_only:
        typst_expr = latex_to_typst_math(block.latex)
        if typst_expr:
            return f'#math.equation(block: {is_block}, alt: "{alt_str}", ${typst_expr}$)\n'

    uni = escape_typst_string(latex_to_clean_unicode(block.latex))
    return f'#math.equation(block: {is_block}, alt: "{alt_str}", $ "{uni}" $)\n'


def _render_cell_content(
    cell: TableCell,
    *,
    is_header_cell: bool,
    safe_math_unicode: bool = False,
    valid_page_anchors: set[str] | None = None,
    inline_blank_fn: Any = None,
) -> str:
    if cell.runs:
        inner = _render_runs_typst(
            cell.runs,
            safe_math_unicode=safe_math_unicode,
            valid_page_anchors=valid_page_anchors,
            inline_blank_fn=inline_blank_fn,
        )
    else:
        inner = markup_with_line_breaks(cell.text, inline_blank_fn=inline_blank_fn)
    if not inner.strip():
        return "[]"
    if is_header_cell:
        return f"[#strong[{inner}]]"
    return f"[{inner}]"


_CONTENTS_HEADING_RE = re.compile(r"^(?:table\s+of\s+)?contents$", re.IGNORECASE)


def _level_enum_pattern(numbering: str | None, depth: int) -> str | None:
    if not numbering:
        return None
    tokens = re.findall(r"[\[(]?[1aAiI][.)\]]?", numbering)
    if not tokens:
        return numbering
    return tokens[min(depth, len(tokens) - 1)]


def _render_structured_list_typst(
    blk: ListBlock,
    *,
    follows_heading: bool,
    sp_fn: Any,
    safe_math_unicode: bool,
    valid_page_anchors: set[str] | None,
) -> str:
    """
    Renders nested and/or own-labelled lists (`(1)` -> `(A)` -> `(i)`) using true Typst `#enum` / `#list`
    constructors so Typst `--pdf-standard ua-1` emits nested `<L>` -> `<LI>` -> `<Lbl>` + `<LBody>` tags
    with real hanging indents at every outline level (zero literal tab/space padding).
    """
    fam_map = list_own_label_families(blk)
    resolved: list[tuple[int, bool, str | None, int | None, str]] = []
    for item in blk.items:
        lvl = max(0, min(4, item.indent))
        own = list_item_own_label_spec(item, fam_map.get(id(item)))
        if own is not None:
            pat, num_val, _, strip_n = own
            body_runs = _strip_leading_chars(item.runs, strip_n)
            is_enum = True
        else:
            is_ord = item.ordered if item.ordered is not None else blk.ordered
            body_runs = item.runs
            if is_ord:
                is_enum = True
                pat = _level_enum_pattern(blk.numbering, lvl) or "1."
                num_val = int(item.number) if item.number is not None else None
            else:
                is_enum = False
                pat = None
                num_val = None

        rendered = _render_runs_typst(
            body_runs,
            safe_math_unicode=safe_math_unicode,
            escape_leading_ordered_num=True,
            valid_page_anchors=valid_page_anchors,
        ).replace("\n", " ")
        if rendered.strip():
            resolved.append((lvl, is_enum, pat, num_val, rendered))

    if not resolved:
        return ""

    def _emit_range(start: int, end: int, cur_lvl: int, pad: str) -> str:
        # Partition direct items at `cur_lvl` (or minimum level in slice if skipped) with their child slices
        min_lvl = min(r[0] for r in resolved[start:end])
        target_lvl = max(cur_lvl, min_lvl)
        entries: list[tuple[int, int, int]] = []  # (idx, child_start, child_end)
        k = start
        while k < end:
            if resolved[k][0] == target_lvl:
                nxt_k = k + 1
                while nxt_k < end and resolved[nxt_k][0] > target_lvl:
                    nxt_k += 1
                entries.append((k, k + 1, nxt_k))
                k = nxt_k
            else:
                k += 1

        chunks: list[str] = []
        g_idx = 0
        while g_idx < len(entries):
            i0 = entries[g_idx][0]
            _, is_enum0, pat0, _, _ = resolved[i0]
            g_end = g_idx + 1
            while g_end < len(entries):
                ik = entries[g_end][0]
                if (resolved[ik][1], resolved[ik][2]) != (is_enum0, pat0):
                    break
                g_end += 1

            item_lines: list[str] = []
            for idx_item, ch_s, ch_e in entries[g_idx:g_end]:
                _, _, _, num_v, txt = resolved[idx_item]
                child_markup = _emit_range(ch_s, ch_e, target_lvl + 1, pad + "    ") if ch_s < ch_e else ""
                body_inner = f"{txt}\n{child_markup}{pad}  " if child_markup else txt
                if is_enum0:
                    if num_v is not None:
                        item_lines.append(f"{pad}  enum.item({num_v})[{body_inner}],\n")
                    else:
                        item_lines.append(f"{pad}  enum.item[{body_inner}],\n")
                else:
                    item_lines.append(f"{pad}  list.item[{body_inner}],\n")

            if is_enum0:
                num_arg = f'numbering: "{escape_typst_string(pat0)}",\n' if pat0 and pat0 != "1." else ""
                chunks.append(f"{pad}#enum(\n{pad}  {num_arg}" + "".join(item_lines) + f"{pad})\n")
            else:
                chunks.append(f"{pad}#list(\n" + "".join(item_lines) + f"{pad})\n")
            g_idx = g_end
        return "".join(chunks)

    tree_code = _emit_range(0, len(resolved), 0, "")
    if follows_heading:
        return (
            "#[\n"
            f"#show list: set block(above: {sp_fn(0.3)})\n"
            f"#show enum: set block(above: {sp_fn(0.3)})\n"
            f"{tree_code}]\n\n"
        )
    return f"{tree_code}\n"
def _has_contents_heading(blocks: list[Any]) -> bool:
    for blk in blocks:
        if isinstance(blk, HeadingBlock) and _CONTENTS_HEADING_RE.match((blk.text or "").strip()):
            return True
    return False


def _compute_figure_size_args_typst(
    blk: FigureBlock,
    img_path: Path,
    *,
    content_width_in: float = 6.8,
    max_height_in: float = 7.2,
) -> tuple[str, str]:
    """
    Computes proportional, crisp Typst image dimensions so:
    - Small logos (e.g. a 1-inch footer sponsor mark) render at their natural physical size
      with tight natural height (omitting `height: 7.2in` so Typst never allocates an empty
      7-inch vertical box around a 0.4-inch-tall logo).
    - Tall portrait figures whose aspect-ratio height would exceed `max_height_in` still emit
      `height: {max_height_in}in, fit: "contain"` so they never overflow a page.
    Returns `(width_str, typst_size_args_str)`.
    """
    max_w_in = content_width_in * 0.88
    target_w_in = max_w_in

    if blk.bbox and len(blk.bbox) == 4:
        ymin, xmin, ymax, xmax = [max(0.0, min(1000.0, float(v))) for v in blk.bbox]
        bbox_w_frac = max(0.04, min(1.0, (xmax - xmin) / 1000.0))
        target_w_in = min(max_w_in, bbox_w_frac * content_width_in * 1.15)

    aspect_hw: float | None = None
    try:
        from PIL import Image

        with Image.open(img_path) as im:
            px_w = max(1, im.width)
            px_h = max(1, im.height)
            aspect_hw = px_h / px_w
        # Never upscale low-res raster crops beyond ~110 DPI (prevents blurry billboard stamps)
        max_crisp_in = px_w / 110.0
        target_w_in = min(target_w_in, max_crisp_in)
    except Exception:
        pass

    final_w_in = max(0.75, min(max_w_in, target_w_in))
    width_str = f"{final_w_in:.2f}in"
    expected_h_in = (final_w_in * aspect_hw) if aspect_hw is not None else 0.0
    if expected_h_in > max_height_in:
        return width_str, f'width: {width_str}, height: {max_height_in:g}in, fit: "contain"'
    return width_str, f"width: {width_str}"


def _compute_figure_width_typst(
    blk: FigureBlock,
    img_path: Path,
    *,
    content_width_in: float = 6.8,
) -> str:
    width_str, _ = _compute_figure_size_args_typst(
        blk, img_path, content_width_in=content_width_in
    )
    return width_str


def _render_table_typst(
    block: TableBlock,
    *,
    use_a11y_extras: bool = True,
    safe_math_unicode: bool = False,
    valid_page_anchors: set[str] | None = None,
    inline_blank_fn: Any = None,
) -> str:
    if not block.rows:
        return ""
    num_cols = max(1, sum(c.colspan for c in block.rows[0]))
    is_row_header_only = (
        use_a11y_extras
        and block.header_rows == 0
        and block.has_row_headers
        and len(block.rows) >= 2
    )
    # 0 when the source has no row of column titles: a data row is never promoted to headers.
    header_rows = max(0, min(block.header_rows, len(block.rows)))

    # Decide page orientation for wide tables
    use_landscape = (
        block.force_landscape is True
        or (block.force_landscape is None and num_cols >= 6)
    )
    use_tabloid = use_landscape and num_cols >= 13

    inset_pt = "4.5pt" if use_tabloid else ("5.5pt" if use_landscape else "7pt")
    cols_spec = f"({', '.join(['1fr'] * num_cols)})" if num_cols >= 6 else str(num_cols)

    tbl_lines: list[str] = []
    tbl_lines.append("table(")
    tbl_lines.append(f"  columns: {cols_spec},")
    tbl_lines.append('  stroke: 0.55pt + rgb("#64748B"),')
    tbl_lines.append(f"  inset: {inset_pt},")
    tbl_lines.append("  align: left + horizon,")
    if is_row_header_only:
        tbl_lines.append('  fill: (x, _) => if x == 0 { rgb("#F8FAFC") } else { white },')
    else:
        tbl_lines.append(
            '  fill: (_, y) => if y < ' + str(header_rows) + ' { rgb("#F1F5F9") } else { white },'
        )

    # Header rows wrapped in semantic table.header() for PDF/UA-1 <TH Scope=/Column>
    if header_rows > 0:
        tbl_lines.append("  table.header(")
        for row in block.rows[:header_rows]:
            cell_strs: list[str] = []
            for cell in row:
                content = _render_cell_content(
                    cell,
                    is_header_cell=True,
                    safe_math_unicode=safe_math_unicode,
                    valid_page_anchors=valid_page_anchors,
                    inline_blank_fn=inline_blank_fn,
                )
                if cell.colspan > 1 or cell.rowspan > 1:
                    cell_strs.append(
                        f"table.cell(colspan: {cell.colspan}, rowspan: {cell.rowspan}){content}"
                    )
                else:
                    cell_strs.append(content)
            tbl_lines.append("    " + ", ".join(cell_strs) + ",")
        tbl_lines.append("  ),")

    # Body rows with real pdf.header-cell(scope: "row"|"both") when a11y-extras enabled
    for row in block.rows[header_rows:]:
        cell_strs = []
        for c_idx, cell in enumerate(row):
            is_spanning_subhdr = (
                cell.is_header
                or cell.header_scope == "both"
                or (cell.colspan >= num_cols and num_cols >= 2 and cell.is_header)
            )
            is_row_hdr = (
                cell.header_scope == "row"
                or (block.has_row_headers and c_idx == 0 and bool(cell.text.strip()))
            )
            is_hdr = is_spanning_subhdr or is_row_hdr
            content = _render_cell_content(
                cell,
                is_header_cell=is_hdr,
                safe_math_unicode=safe_math_unicode,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=inline_blank_fn,
            )

            if cell.colspan > 1 or cell.rowspan > 1:
                cell_expr = f"table.cell(colspan: {cell.colspan}, rowspan: {cell.rowspan}){content}"
            else:
                cell_expr = content

            if use_a11y_extras and is_hdr:
                scope = "both" if is_spanning_subhdr else "row"
                cell_strs.append(f'pdf.header-cell(scope: "{scope}", {cell_expr})')
            else:
                cell_strs.append(cell_expr)
        tbl_lines.append("  " + ", ".join(cell_strs) + ",")

    tbl_lines.append(")")
    table_expr = "\n".join(tbl_lines)

    if use_a11y_extras and block.summary:
        sum_str = escape_typst_string(block.summary)
        table_expr = f'pdf.table-summary(\n  summary: "{sum_str}",\n  {table_expr}\n)'

    if block.caption:
        cap_markup = escape_typst_markup(block.caption)
        rendered = f"#figure(\n  kind: table,\n  caption: [{cap_markup}],\n  {table_expr}\n)\n"
    else:
        rendered = f"#{table_expr}\n"

    if use_landscape:
        paper = "us-tabloid" if use_tabloid else "us-letter"
        font_sz = "8.5pt" if use_tabloid else "9pt"
        margin = "(x: 0.45in, y: 0.5in)" if use_tabloid else "(x: 0.55in, y: 0.55in)"
        return (
            f'#page(paper: "{paper}", flipped: true, margin: {margin})[\n'
            f"#set text(size: {font_sz})\n"
            f"{rendered}"
            "]\n"
        )

    return rendered


def generate_typst_source_with_widgets(
    ast: DocumentAST,
    work_dir: Path,
    figure_local_paths: dict[str, Path] | None = None,
    repair_mode: bool = False,
    *,
    use_a11y_extras: bool = True,
    downgraded_math_ids: set[str] | None = None,
    flatten_table_spans: bool = False,
    strip_urls: set[str] | None = None,
    strip_all_links: bool = False,
) -> tuple[str, list[FormWidgetSpec]]:
    norm = normalize_ast(
        ast,
        repair_mode=repair_mode,
        flatten_table_spans=flatten_table_spans,
        strip_urls=strip_urls,
        strip_all_links=strip_all_links,
    )
    fig_map = figure_local_paths or {}
    downgraded_math = downgraded_math_ids or set()
    widget_specs: list[FormWidgetSpec] = []

    present_pages = {blk.page for blk in norm.blocks if blk.page >= 1}
    first_page = norm.page_range_start or (min(present_pages) if present_pages else 1)
    present_pages.add(first_page)
    valid_page_anchors = {f"#page-{p}" for p in present_pages}

    lang_str = escape_typst_string(norm.lang)
    author_line = (
        f'  author: "{escape_typst_string(norm.author)}",\n' if norm.author else ""
    )

    font_stack = _select_font_stack(norm)
    font_tuple = "(" + ", ".join(f'"{escape_typst_string(f)}"' for f in font_stack) + ")"
    dir_line = "  dir: rtl,\n" if _is_rtl_lang(norm.lang) else ""

    style = norm.style
    paper = (style.paper if style and style.paper else None) or "us-letter"
    body_pt = _clamp_size(style.body_size_pt if style and style.body_size_pt else 11.0)
    justify = "true" if style is not None and style.justify else "false"
    h1, h2, h3, h4 = (_heading_size(body_pt, r) for r in (21 / 11, 15.5 / 11, 13 / 11, 11.5 / 11))

    def sp(ratio: float) -> str:
        """Vertical spacing in points, scaled from the body size."""
        return f"{round(body_pt * ratio, 1)}pt"

    meta_title_str = escape_typst_string(document_metadata_title(norm))

    is_slides = norm.orientation == "slides_16_9" or norm.document_mode == "slides"
    if is_slides:
        page_setup = """#set page(
  paper: "presentation-16-9",
  margin: (x: 0.7in, y: 0.6in),
  fill: white,
  footer: context align(right)[
    #set text(size: 9pt, fill: rgb("#374151"))
    Page #counter(page).display("1 of 1", both: true)
  ],
)"""
        fig_max_height = "4.8in"
    elif norm.orientation == "landscape":
        page_setup = f"""#set page(
  paper: "{paper}",
  flipped: true,
  margin: (x: 0.65in, y: 0.65in),
  fill: white,
  footer: context align(right)[
    #set text(size: 9pt, fill: rgb("#374151"))
    Page #counter(page).display("1 of 1", both: true)
  ],
)"""
        fig_max_height = "5.5in"
    else:
        page_setup = f"""#set page(
  paper: "{paper}",
  margin: (x: 0.85in, y: 0.85in),
  fill: white,
  footer: context align(right)[
    #set text(size: 9pt, fill: rgb("#374151"))
    Page #counter(page).display("1 of 1", both: true)
  ],
)"""
        fig_max_height = "7.2in"

    is_form_doc = norm.document_mode == "web_form" or any(
        isinstance(b, FormFieldBlock) for b in norm.blocks
    )
    controls_by_page: dict[int, int] = {}
    if is_form_doc:
        for b in norm.blocks:
            if isinstance(b, FormFieldBlock) and not b.source_field:
                controls_by_page[b.page] = controls_by_page.get(b.page, 0) + max(1, len(b.options))
            elif isinstance(b, ParagraphBlock):
                raw_b = "".join((r.text or "") for r in b.runs if not r.math_latex)
                n_blanks = len(re.findall(r"_{3,}", raw_b))
                if n_blanks:
                    controls_by_page[b.page] = controls_by_page.get(b.page, 0) + n_blanks
            elif isinstance(b, TableBlock):
                n_tbl_blanks = sum(
                    len(re.findall(r"_{3,}", c.text or ""))
                    for row in b.rows
                    for c in row
                )
                if n_tbl_blanks:
                    controls_by_page[b.page] = controls_by_page.get(b.page, 0) + n_tbl_blanks
    is_dense_form = is_form_doc and max(controls_by_page.values(), default=0) >= 10

    par_leading = "0.68em" if is_dense_form else "0.8em"
    par_spacing = sp(0.95) if is_dense_form else sp(1.3)
    h1_above, h1_below = (sp(1.1), sp(0.9)) if is_dense_form else (sp(1.6), sp(1.4))
    h2_above, h2_below = (sp(1.45), sp(0.8)) if is_dense_form else (sp(2.4), sp(1.25))
    h3_above, h3_below = (sp(1.2), sp(0.6)) if is_dense_form else (sp(2.0), sp(1.15))
    field_gap_em = "0.42em" if is_dense_form else "0.65em"

    header = f"""#set document(
  title: "{meta_title_str}",
{author_line})
{page_setup}
#set text(
  font: {font_tuple},
  size: {body_pt}pt,
  fill: rgb("#111827"),
  lang: "{lang_str}",
  hyphenate: false,
{dir_line})
#set par(leading: {par_leading}, spacing: {par_spacing}, justify: {justify})
#show link: it => underline(text(fill: rgb("#1D4ED8"), it))
#show figure.where(kind: table): set block(breakable: true)
#show quote.where(block: true): set pad(x: 0pt)
#show quote.where(block: true): set block(inset: (left: 12pt, y: 4pt), stroke: (left: 2.5pt + rgb("#334155")))
// Rhythm, smallest to largest: lines inside an item < gap between items < gap around a list
// or paragraph < gap above a heading. Lists are indented so they read as one unit.
#set list(indent: 1.1em, body-indent: 0.65em, spacing: {sp(0.95)})
#set enum(indent: 1.1em, body-indent: 0.65em, spacing: {sp(0.95)})
#show list: set block(above: {sp(1.45)}, below: {sp(1.45)})
#show enum: set block(above: {sp(1.45)}, below: {sp(1.45)})
// Spacing goes on the heading's own block (show-set), so the page layout honours it: a heading
// sits well apart from the section above and close to the text it introduces.
#show heading: set text(size: {h4}pt, weight: "bold", fill: rgb("#1E293B"))
#show heading: set block(above: {sp(1.8)}, below: {sp(1.05)})
#show heading.where(level: 1): set text(size: {h1}pt, fill: rgb("#0F172A"))
#show heading.where(level: 1): set block(above: {h1_above}, below: {h1_below})
#show heading.where(level: 2): set text(size: {h2}pt, fill: rgb("#0F172A"))
#show heading.where(level: 2): set block(above: {h2_above}, below: {h2_below})
#show heading.where(level: 3): set text(size: {h3}pt)
#show heading.where(level: 3): set block(above: {h3_above}, below: {h3_below})

"""

    has_body_h1 = any(isinstance(b, HeadingBlock) and b.level == 1 for b in norm.blocks)
    if has_body_h1:
        header += f'#metadata("page-{first_page}") <page-{first_page}>\n\n'
    else:
        header += f"= {escape_typst_markup(norm.title)} <page-{first_page}>\n\n"

    body_parts: list[str] = [header]

    # Emit #outline() TOC only when explicitly requested / bookmarks exist AND no inline Contents heading.
    # When `has_body_h1` is True, defer emitting the H2 Table of Contents until right after the H1 block
    # so the PDF/UA-1 tag tree never starts with H2 before H1 (`FIRST_HEADING_NOT_H1`).
    heading_count = sum(1 for b in norm.blocks if isinstance(b, HeadingBlock))
    toc_markup = (
        "#heading(level: 2, outlined: false)[Table of Contents]\n"
        "#outline(title: none, indent: auto)\n\n"
    )
    want_toc = bool(norm.has_toc and heading_count >= 2 and not _has_contents_heading(norm.blocks))
    toc_pending_after_h1 = False
    if want_toc:
        if has_body_h1:
            toc_pending_after_h1 = True
        else:
            body_parts.append(toc_markup)

    def _make_inline_blank(before: str, after: str) -> str:
        w_em, ftype, tip = _infer_inline_blank_spec(before, after)
        mid = f"A11YFLD{len(widget_specs)}X"
        slug = re.sub(r"[^a-z0-9]+", "_", tip.lower()).strip("_")[:24] or "blank"
        widget_specs.append(
            FormWidgetSpec(
                marker_id=mid,
                field_name=f"inline_{slug}_{len(widget_specs) + 1}",
                tooltip=tip,
                field_type=ftype,
                body_pt=body_pt,
                label_hint=tip,
                inline_width_pt=round(body_pt * w_em, 2),
            )
        )
        anc = _artifact_anchor(mid)
        return (
            f"#box(width: {w_em}em, height: 1.38em, baseline: 0.28em, inset: (x: 3pt, y: 1.5pt), "
            f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)"
            f"[#place(top + left, dx: -3pt, dy: -1.5pt)[{anc}]]"
        )

    scanned_pages_set = {m.page for m in norm.pages_meta if m.is_scanned}
    is_scanned_packet = len(scanned_pages_set) >= 2
    emitted_pages: set[int] = {first_page}
    prev_blk: Any = None
    for b_idx, blk in enumerate(norm.blocks):
        if isinstance(blk, FormFieldBlock) and blk.source_field:
            continue  # copied from the source's AcroForm for the web form only
        follows_heading = isinstance(prev_blk, HeadingBlock)
        prev_blk = blk
        if blk.page >= 1 and blk.page not in emitted_pages:
            emitted_pages.add(blk.page)
            # On multi-part forms or multi-letter scanned packets, start each standalone titled
            # section/letter cleanly at the top of a new page so headers never orphan at page bottom.
            nxt_on_pg = next(
                (
                    nb
                    for nb in norm.blocks[b_idx + 1 :]
                    if nb.page == blk.page and not (isinstance(nb, FormFieldBlock) and nb.source_field)
                ),
                None,
            )
            page_has_fields = any(
                isinstance(b, FormFieldBlock) and not b.source_field and b.page == blk.page
                for b in norm.blocks
            )
            is_short_header_lead = isinstance(blk, FormFieldBlock) or (
                isinstance(blk, ParagraphBlock)
                and len("".join((r.text or "") for r in blk.runs if not r.math_latex).strip()) <= 160
            )
            starts_form_section = is_form_doc and (
                (isinstance(blk, HeadingBlock) and (blk.level <= 2 or page_has_fields))
                or (is_short_header_lead and isinstance(nxt_on_pg, HeadingBlock))
            )
            starts_scanned_doc = (
                is_scanned_packet
                and blk.page in scanned_pages_set
                and (
                    isinstance(blk, HeadingBlock)
                    or (isinstance(blk, FigureBlock) and isinstance(nxt_on_pg, HeadingBlock))
                )
            )
            if starts_form_section or starts_scanned_doc:
                body_parts.append("#pagebreak(weak: true)\n")
                follows_heading = False
            body_parts.append(f'#metadata("page-{blk.page}") <page-{blk.page}>\n')
        body_parts.append(f"// @block:{blk.id}\n")
        block_safe_math = repair_mode or (blk.id in downgraded_math)

        if isinstance(blk, HeadingBlock):
            prefix = "=" * blk.level
            if follows_heading:
                # A heading straight under another belongs to it: keep the pair close.
                body_parts.append(
                    f"#[#show heading: set block(above: {sp(0.8)})\n"
                    f"{prefix} {escape_typst_markup(blk.text)}\n]\n\n"
                )
            else:
                body_parts.append(f"{prefix} {escape_typst_markup(blk.text)}\n\n")
            if toc_pending_after_h1 and blk.level == 1:
                body_parts.append(toc_markup)
                toc_pending_after_h1 = False
                prev_blk = None

        elif isinstance(blk, ParagraphBlock):
            rendered = _render_runs_typst(
                blk.runs,
                safe_math_unicode=block_safe_math,
                escape_leading_ordered_num=True,
                valid_page_anchors=valid_page_anchors,
                inline_blank_fn=(_make_inline_blank if (is_form_doc and use_a11y_extras) else None),
            )
            if rendered.strip():
                body_parts.append(f"{rendered}\n\n")

        elif isinstance(blk, ListBlock):
            has_nested_or_own = any(
                it.indent > 0 or (it.number is None and item_has_own_label(it))
                for it in blk.items
            )
            if has_nested_or_own:
                body_parts.append(
                    _render_structured_list_typst(
                        blk,
                        follows_heading=follows_heading,
                        sp_fn=sp,
                        safe_math_unicode=block_safe_math,
                        valid_page_anchors=valid_page_anchors,
                    )
                )
                continue

            # Simple 1-level lists (`[1]..[3]` or flat bullets): direct markup with `#set enum(numbering: ...)`
            scoped = bool(blk.numbering) or follows_heading
            if scoped:
                body_parts.append("#[\n")
            if follows_heading:
                body_parts.append(
                    f"#show list: set block(above: {sp(0.3)})\n#show enum: set block(above: {sp(0.3)})\n"
                )
            if blk.numbering:
                body_parts.append(f'#set enum(numbering: "{escape_typst_string(blk.numbering)}")\n')
            for item in blk.items:
                is_ordered = item.ordered if item.ordered is not None else blk.ordered
                marker = (
                    f"{item.number}."
                    if (is_ordered and item.number is not None)
                    else ("+" if is_ordered else "-")
                )
                rendered = _render_runs_typst(
                    item.runs,
                    safe_math_unicode=block_safe_math,
                    escape_leading_ordered_num=True,
                    valid_page_anchors=valid_page_anchors,
                ).replace("\n", " ")
                if rendered.strip():
                    body_parts.append(f"{marker} {rendered}\n")
            if scoped:
                body_parts.append("]\n")
            body_parts.append("\n")

        elif isinstance(blk, TableBlock):
            body_parts.append(
                _render_table_typst(
                    blk,
                    use_a11y_extras=use_a11y_extras,
                    safe_math_unicode=block_safe_math,
                    valid_page_anchors=valid_page_anchors,
                    inline_blank_fn=(_make_inline_blank if (is_form_doc and use_a11y_extras) else None),
                )
            )
            body_parts.append("\n")

        elif isinstance(blk, FigureBlock):
            img_path = fig_map.get(blk.id)
            if img_path is None and blk.local_path:
                p = Path(blk.local_path)
                if p.exists():
                    img_path = p
            if img_path is not None and img_path.exists():
                try:
                    rel = img_path.resolve().relative_to(work_dir.resolve()).as_posix()
                except ValueError:
                    import shutil

                    staged_dir = work_dir / "_figs"
                    staged_dir.mkdir(parents=True, exist_ok=True)
                    staged = staged_dir / f"{blk.id}{img_path.suffix or '.png'}"
                    shutil.copy2(img_path, staged)
                    rel = staged.relative_to(work_dir).as_posix()
                alt_escaped = escape_typst_string(blk.alt_text)
                content_w_in = 9.5 if (is_slides or norm.orientation == "landscape") else 6.8
                max_h_in = float(fig_max_height.replace("in", ""))
                _, fig_size_args = _compute_figure_size_args_typst(
                    blk, img_path, content_width_in=content_w_in, max_height_in=max_h_in
                )
                if blk.caption:
                    cap_markup = escape_typst_markup(blk.caption)
                    body_parts.append(
                        f'#figure(\n  image("{rel}", {fig_size_args}, alt: "{alt_escaped}"),\n  caption: [{cap_markup}],\n)\n\n'
                    )
                else:
                    body_parts.append(
                        f'#figure(\n  image("{rel}", {fig_size_args}, alt: "{alt_escaped}"),\n)\n\n'
                    )
            else:
                body_parts.append(
                    f'#block(inset: 8pt, stroke: 0.5pt + rgb("#94A3B8"), radius: 4pt)[#strong[Figure description:] {escape_typst_markup(blk.alt_text)}]\n\n'
                )

        elif isinstance(blk, MathBlock):
            body_parts.append(_render_math_block_typst(blk, safe_unicode_only=block_safe_math))
            body_parts.append("\n")

        elif isinstance(blk, QuoteBlock):
            rendered = _render_runs_typst(
                blk.runs,
                safe_math_unicode=block_safe_math,
                valid_page_anchors=valid_page_anchors,
            )
            if rendered.strip():
                body_parts.append(f"#quote(block: true)[{rendered}]\n\n")

        elif isinstance(blk, CodeBlock):
            safe_code = escape_typst_raw_string(blk.code)
            body_parts.append(
                f'#block(width: 100%, fill: rgb("#F8FAFC"), stroke: 0.5pt + rgb("#64748B"), inset: 8pt, radius: 4pt)[#raw("{safe_code}", block: true)]\n\n'
            )

        elif isinstance(blk, FormFieldBlock):
            if blk.source_field:
                continue  # copied from the source's AcroForm for the web form only
            body_parts.append(
                _render_form_field_typst(
                    blk,
                    widget_specs=widget_specs if use_a11y_extras else None,
                    body_pt=body_pt,
                    gap_em=field_gap_em,
                )
            )

    return "".join(body_parts), widget_specs


def generate_typst_source(
    ast: DocumentAST,
    work_dir: Path,
    figure_local_paths: dict[str, Path] | None = None,
    repair_mode: bool = False,
    *,
    use_a11y_extras: bool = True,
    downgraded_math_ids: set[str] | None = None,
    flatten_table_spans: bool = False,
    strip_urls: set[str] | None = None,
    strip_all_links: bool = False,
) -> str:
    typ_src, _ = generate_typst_source_with_widgets(
        ast,
        work_dir=work_dir,
        figure_local_paths=figure_local_paths,
        repair_mode=repair_mode,
        use_a11y_extras=use_a11y_extras,
        downgraded_math_ids=downgraded_math_ids,
        flatten_table_spans=flatten_table_spans,
        strip_urls=strip_urls,
        strip_all_links=strip_all_links,
    )
    return typ_src


_FIELD_BORDER = '0.65pt + rgb("#475569")'
_FIELD_BG = 'rgb("#F8FAFC")'
_FIELD_INK = 'rgb("#374151")'


def _artifact_anchor(marker_id: str) -> str:
    return f'#pdf.artifact[#text(size: 1pt, fill: white)[{marker_id}]]'


def _render_form_field_typst(
    blk: FormFieldBlock,
    *,
    widget_specs: list[FormWidgetSpec] | None = None,
    body_pt: float = 11.0,
    gap_em: str = "0.65em",
) -> str:
    """Draw a WCAG 1.4.11 (>= 3:1 contrast) enclosed form control with its visible label.

    When `widget_specs` is supplied (standard PDF/UA-1 build with `a11y-extras`), places an
    invisible `#pdf.artifact` coordinate token at the exact outer top-left corner of each box
    so `acroform_ua1.py` overlays a real keyboard-tabbable PDF/UA-1 `/Widget` + `<Form>` element.
    """
    raw_label = blk.label.strip().rstrip(":")
    label = escape_typst_markup(raw_label)
    if blk.required:
        label += " (required)"
    tooltip_base = f"{raw_label} (required)" if blk.required else raw_label
    if blk.help_text and blk.help_text.strip() != raw_label:
        tooltip_base = f"{tooltip_base} — {blk.help_text.strip()}"

    value = escape_typst_markup(blk.value) if blk.value else ""
    help_line = (
        f' \\ #text(size: 0.85em, fill: rgb("#4B5563"))[{escape_typst_markup(blk.help_text)}]'
        if blk.help_text and blk.help_text.strip() != blk.label.strip()
        else ""
    )

    def _next_marker(
        *,
        ftype: str,
        fname: str,
        tooltip: str,
        group_name: str | None = None,
        option_value: str | None = None,
        checked: bool = False,
        options: tuple[str, ...] = (),
        val: str = "",
    ) -> str:
        if widget_specs is None:
            return ""
        mid = f"A11YFLD{len(widget_specs)}X"
        widget_specs.append(
            FormWidgetSpec(
                marker_id=mid,
                field_name=fname,
                tooltip=tooltip,
                field_type=ftype,
                required=blk.required,
                options=options,
                value=val,
                group_name=group_name,
                option_value=option_value,
                checked=checked,
                body_pt=body_pt,
                label_hint=raw_label,
            )
        )
        return _artifact_anchor(mid)

    def square(round_: bool, checked: bool, anchor: str = "") -> str:
        if anchor:
            # Interactive `/Widget` `/AP` draws the single crisp border, fill, and check/dot state;
            # `#place(top + left)` keeps the 1pt marker token from wrapping or shifting the box.
            return f"#box(width: 0.92em, height: 0.92em, baseline: 0.14em)[#place(top + left)[{anchor}]]"
        radius = ", radius: 50%" if round_ else ", radius: 1.5pt"
        mark = "✓" if checked else ""
        inner_sq = f"#align(center + horizon)[#text(size: 0.7em)[{mark}]]" if mark else ""
        return (
            f"#box(width: 0.92em, height: 0.92em, baseline: 0.14em, "
            f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}{radius})[{inner_sq}]"
        )

    kind = blk.field_type
    if kind in ("checkbox", "radio") and blk.options:
        chosen = {v.strip().lower() for v in (blk.value or "").split(",") if v.strip()}
        opt_frags: list[str] = []
        for o_idx, o in enumerate(blk.options, start=1):
            is_chk = o.strip().lower() in chosen
            anc = _next_marker(
                ftype=kind,
                fname=f"{blk.field_name}_{o_idx}",
                tooltip=f"{tooltip_base}: {o}",
                group_name=(blk.field_name if kind == "radio" else None),
                option_value=o,
                checked=is_chk,
            )
            opt_frags.append(f"{square(kind == 'radio', is_chk, anc)} {escape_typst_markup(o)}")
        inner = f"{label} \\ " + " #h(1.4em) ".join(opt_frags)
    elif kind in ("checkbox", "radio"):
        checked = (blk.value or "").strip().lower() in {"true", "yes", "on", "checked", "x", "1"}
        anc = _next_marker(
            ftype=kind,
            fname=blk.field_name,
            tooltip=tooltip_base,
            checked=checked,
        )
        inner = f"{square(kind == 'radio', checked, anc)} {label}"
    elif kind == "textarea":
        anc = _next_marker(
            ftype="textarea",
            fname=blk.field_name,
            tooltip=tooltip_base,
            val=blk.value or "",
        )
        anc_placed = f"#place(top + left, dx: -4pt, dy: -4pt)[{anc}]" if anc else ""
        if blk.hide_label:
            inner = (
                f"#block(width: 100%, height: 2.85em, above: 0.2em, inset: 4pt, "
                f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)[{anc_placed}{value}]"
            )
        else:
            inner = (
                f"{label}\n#block(width: 100%, height: 2.85em, above: 0.35em, inset: 4pt, "
                f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)[{anc_placed}{value}]"
            )
    else:
        if kind == "select" and blk.options and not value:
            if len(blk.options) <= 10:
                opts_text = f"One of: {', '.join(blk.options)}"
            else:
                opts_text = f"Choose from {len(blk.options)} options (e.g., {', '.join(blk.options[:4])}, …)"
            help_line = (
                f' \\ #text(size: 0.85em, fill: rgb("#4B5563"))[{escape_typst_markup(opts_text)}]'
                + help_line
            )
        anc = _next_marker(
            ftype=kind,
            fname=blk.field_name,
            tooltip=tooltip_base,
            options=tuple(blk.options),
            val=blk.value or "",
        )
        if blk.hide_label:
            anc_placed = f"#place(top + left, dx: -4pt, dy: -2.5pt)[{anc}]" if anc else ""
            inner = (
                f"#block(width: 100%, height: 1.65em, above: 0.2em, inset: (x: 4pt, y: 2.5pt), "
                f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)[{anc_placed}{value}]"
            )
        elif len(raw_label) > 28:
            anc_placed = f"#place(top + left, dx: -4pt, dy: -2.5pt)[{anc}]" if anc else ""
            inner = (
                f"{label}\n#block(width: 100%, height: 1.65em, above: 0.32em, inset: (x: 4pt, y: 2.5pt), "
                f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)[{anc_placed}{value}]"
            )
        else:
            anc_placed = f"#place(top + left, dx: -4pt, dy: -2pt)[{anc}]" if anc else ""
            blank = (
                f"#box(width: 1fr, height: 1.55em, baseline: 0.36em, inset: (x: 4pt, y: 2pt), "
                f"fill: {_FIELD_BG}, stroke: {_FIELD_BORDER}, radius: 2pt)[{anc_placed}{value}]"
            )
            inner = f"#box(width: 12em)[{label}] {blank}"
    return f"#block(above: {gap_em}, below: {gap_em}, breakable: false)[{inner}{help_line}]\n\n"


async def compile_typst_to_pdf_ua1(
    typ_path: Path,
    out_pdf_path: Path,
    *,
    use_a11y_extras: bool = True,
) -> None:
    cmd = [
        settings.TYPST_BIN,
        "compile",
        str(typ_path),
        str(out_pdf_path),
        "--pdf-standard",
        "ua-1",
    ]
    if use_a11y_extras:
        cmd.extend(["--features", "a11y-extras"])

    def _run(c: list[str]) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            c,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=90,
        )

    proc = await asyncio.to_thread(_run, cmd)
    if proc.returncode != 0 or not out_pdf_path.exists():
        raise RuntimeError(
            f"Typst PDF/UA-1 compilation failed (exit={proc.returncode}): {proc.stderr or proc.stdout}"
        )
