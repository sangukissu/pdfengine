from __future__ import annotations

import asyncio
import datetime
import re
import subprocess
from pathlib import Path

from app.config import settings
from app.latex_to_typst import latex_to_clean_unicode, latex_to_typst_math
from app.normalizer import document_metadata_title, extract_plain_text_from_blocks, normalize_ast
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
    VeraPdfSummary,
)
from app.style_transfer import accessible_text_color
from app.text_quality import detect_scripts

# Characters that have special meaning in Typst markup mode
TYPST_ESCAPE_RE = re.compile(r"([\\#$*_<>@\[\]`~/=+-])")
_PARAGRAPH_ORDERED_LIST_RE = re.compile(r"(^|\n)([ \t]*)(\d+)\.(?=\s)")
_RTL_LANG_PREFIXES = frozenset({"ar", "he", "iw", "fa", "ur", "yi", "ps", "sd"})
_TYPST_LINK_SCHEMES = ("http://", "https://", "mailto:", "tel:")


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
) -> str:
    parts: list[str] = []
    for run in runs:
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
                escaped = escape_typst_markup(run.text)
                frag = escaped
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
            if run.href and run.text.strip() and run.href.lower().startswith(_TYPST_LINK_SCHEMES):
                safe_url = escape_typst_string(run.href)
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


def _render_cell_content(cell: TableCell, *, is_header_cell: bool, safe_math_unicode: bool = False) -> str:
    if cell.runs:
        inner = _render_runs_typst(cell.runs, safe_math_unicode=safe_math_unicode)
    else:
        inner = escape_typst_markup(cell.text)
    if not inner.strip():
        return "[]"
    if is_header_cell:
        return f"[#strong[{inner}]]"
    return f"[{inner}]"


def _render_table_typst(
    block: TableBlock,
    *,
    use_a11y_extras: bool = True,
    safe_math_unicode: bool = False,
) -> str:
    if not block.rows:
        return ""
    num_cols = max(1, sum(c.colspan for c in block.rows[0]))
    header_rows = max(1, min(block.header_rows, len(block.rows)))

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
    tbl_lines.append('  stroke: 0.6pt + rgb("#CBD5E1"),')
    tbl_lines.append(f"  inset: {inset_pt},")
    tbl_lines.append("  align: left + horizon,")
    tbl_lines.append(
        '  fill: (_, y) => if y < ' + str(header_rows) + ' { rgb("#F1F5F9") } else { white },'
    )

    # Header rows wrapped in semantic table.header() for PDF/UA-1 <TH Scope=/Column>
    tbl_lines.append("  table.header(")
    for row in block.rows[:header_rows]:
        cell_strs: list[str] = []
        for cell in row:
            content = _render_cell_content(cell, is_header_cell=True, safe_math_unicode=safe_math_unicode)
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
            content = _render_cell_content(cell, is_header_cell=is_hdr, safe_math_unicode=safe_math_unicode)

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
    norm = normalize_ast(
        ast,
        repair_mode=repair_mode,
        flatten_table_spans=flatten_table_spans,
        strip_urls=strip_urls,
        strip_all_links=strip_all_links,
    )
    fig_map = figure_local_paths or {}
    downgraded_math = downgraded_math_ids or set()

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
    h1, h2, h3, h4 = (_heading_size(body_pt, r) for r in (19 / 11, 14.5 / 11, 12.5 / 11, 11.5 / 11))
    meta_title_str = escape_typst_string(document_metadata_title(norm))

    is_slides = norm.orientation == "slides_16_9" or norm.document_mode == "slides"
    if is_slides:
        page_setup = """#set page(
  paper: "presentation-16-9",
  margin: (x: 0.7in, y: 0.6in),
  fill: white,
  footer: context align(right)[
    #set text(size: 9pt, fill: rgb("#374151"))
    Slide #counter(page).display("1 of 1", both: true)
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
#set par(leading: 0.72em, spacing: 1.05em, justify: {justify})
#show link: it => underline(text(fill: rgb("#1D4ED8"), it))
#show figure.where(kind: table): set block(breakable: true)
#show heading.where(level: 1): it => block(below: 0.9em, text(size: {h1}pt, weight: "bold", fill: rgb("#0F172A"), it))
#show heading.where(level: 2): it => block(above: 1.3em, below: 0.55em, text(size: {h2}pt, weight: "bold", fill: rgb("#0F172A"), it))
#show heading.where(level: 3): it => block(above: 1.05em, below: 0.45em, text(size: {h3}pt, weight: "bold", fill: rgb("#1E293B"), it))
#show heading.where(level: 4): it => block(above: 0.9em, below: 0.35em, text(size: {h4}pt, weight: "bold", fill: rgb("#1E293B"), it))

= {escape_typst_markup(norm.title)}

"""

    body_parts: list[str] = [header]

    # Emit #outline() TOC for long packets (>=12p) or explicit has_toc when headings exist
    heading_count = sum(1 for b in norm.blocks if isinstance(b, HeadingBlock))
    if (norm.has_toc or len(norm.pages_meta) >= 12) and heading_count >= 2:
        body_parts.append("#outline(title: [Table of Contents], indent: auto)\n\n")

    for blk in norm.blocks:
        body_parts.append(f"// @block:{blk.id}\n")
        block_safe_math = repair_mode or (blk.id in downgraded_math)

        if isinstance(blk, HeadingBlock):
            prefix = "=" * blk.level
            body_parts.append(f"{prefix} {escape_typst_markup(blk.text)}\n\n")

        elif isinstance(blk, ParagraphBlock):
            rendered = _render_runs_typst(
                blk.runs,
                safe_math_unicode=block_safe_math,
                escape_leading_ordered_num=True,
            )
            if rendered.strip():
                body_parts.append(f"{rendered}\n\n")

        elif isinstance(blk, ListBlock):
            if blk.numbering:
                body_parts.append(f'#[\n#set enum(numbering: "{escape_typst_string(blk.numbering)}")\n')
            for item in blk.items:
                is_ordered = item.ordered if item.ordered is not None else blk.ordered
                if is_ordered and item.number is not None:
                    marker = f"{item.number}."
                else:
                    marker = "+" if is_ordered else "-"
                indent_spaces = "  " * max(0, min(4, item.indent))
                rendered = _render_runs_typst(
                    item.runs, safe_math_unicode=block_safe_math, escape_leading_ordered_num=True
                ).replace("\n", " ")
                if rendered.strip():
                    body_parts.append(f"{indent_spaces}{marker} {rendered}\n")
            if blk.numbering:
                body_parts.append("]\n")
            body_parts.append("\n")

        elif isinstance(blk, TableBlock):
            body_parts.append(
                _render_table_typst(
                    blk,
                    use_a11y_extras=use_a11y_extras,
                    safe_math_unicode=block_safe_math,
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
                if blk.caption:
                    cap_markup = escape_typst_markup(blk.caption)
                    body_parts.append(
                        f'#figure(\n  image("{rel}", width: 88%, height: {fig_max_height}, fit: "contain", alt: "{alt_escaped}"),\n  caption: [{cap_markup}],\n)\n\n'
                    )
                else:
                    body_parts.append(
                        f'#figure(\n  image("{rel}", width: 88%, height: {fig_max_height}, fit: "contain", alt: "{alt_escaped}"),\n)\n\n'
                    )
            else:
                body_parts.append(
                    f'#block(inset: 8pt, stroke: 0.5pt + rgb("#94A3B8"), radius: 4pt)[#strong[Figure description:] {escape_typst_markup(blk.alt_text)}]\n\n'
                )

        elif isinstance(blk, MathBlock):
            body_parts.append(_render_math_block_typst(blk, safe_unicode_only=block_safe_math))
            body_parts.append("\n")

        elif isinstance(blk, QuoteBlock):
            rendered = _render_runs_typst(blk.runs, safe_math_unicode=block_safe_math)
            if rendered.strip():
                body_parts.append(
                    f'#block(inset: (left: 12pt, y: 4pt), stroke: (left: 2.5pt + rgb("#334155")))[{rendered}]\n\n'
                )

        elif isinstance(blk, CodeBlock):
            safe_code = escape_typst_raw_string(blk.code)
            body_parts.append(
                f'#block(width: 100%, fill: rgb("#F8FAFC"), stroke: 0.5pt + rgb("#CBD5E1"), inset: 8pt, radius: 4pt)[#raw("{safe_code}", block: true)]\n\n'
            )

        elif isinstance(blk, FormFieldBlock):
            req_tag = " (Required)" if blk.required else ""
            opts_str = f" — Options: {', '.join(blk.options)}" if blk.options else ""
            val_str = f" — Value: {blk.value}" if blk.value else ""
            help_str = f"\n#emph[{escape_typst_markup(blk.help_text)}]" if blk.help_text else ""
            body_parts.append(
                f'#block(width: 100%, inset: 6pt, stroke: 0.5pt + rgb("#CBD5E1"), radius: 3pt)['
                f'#strong[{escape_typst_markup(blk.label)}{req_tag}:] '
                f'{escape_typst_markup(blk.field_type)}{escape_typst_markup(opts_str)}{escape_typst_markup(val_str)}'
                f'{help_str}]\n\n'
            )

    return "".join(body_parts)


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


async def compile_compliance_certificate(
    work_dir: Path,
    document_title: str,
    source_sha256: str,
    remediated_sha256: str,
    before_failed_checks: int | None,
    after_verapdf: VeraPdfSummary,
) -> Path:
    now_utc = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    before_str = str(before_failed_checks) if before_failed_checks is not None else "N/A"
    status_str = (
        "PASS (0 Errors)"
        if after_verapdf.is_compliant and after_verapdf.failed_checks == 0
        else "FAILED"
    )

    typ_content = f"""#set document(
  title: "PDF/UA-1 Accessibility Compliance Certificate",
)
#set page(paper: "us-letter", margin: 0.85in, fill: white)
#set text(
  font: ("Inter", "Noto Sans", "Segoe UI", "Liberation Sans", "DejaVu Sans", "Arial"),
  size: 10.5pt,
  fill: rgb("#111827"),
  lang: "en",
)

= PDF/UA-1 Accessibility Compliance Certificate

This certificate records automated ISO 14289-1 (PDF/UA-1) machine validation results produced by veraPDF for the remediated document listed below.

== Verification Summary

#table(
  columns: (1.8fr, 3.2fr),
  stroke: 0.6pt + rgb("#CBD5E1"),
  inset: 7pt,
  fill: (_, y) => if y == 0 {{ rgb("#F1F5F9") }} else {{ white }},
  table.header([#strong[Field]], [#strong[Verified Value]]),
  [Document Title], [{escape_typst_markup(document_title)}],
  [Validation Engine], [{escape_typst_markup(after_verapdf.engine)}],
  [Validation Profile], [{escape_typst_markup(after_verapdf.profile)}],
  [Compliance Result], [#strong[{status_str}]],
  [Failed Checks (Before)], [{escape_typst_markup(before_str)}],
  [Failed Checks (After)], [{after_verapdf.failed_checks}],
  [Passed Checks (After)], [{after_verapdf.passed_checks}],
  [Verified Timestamp], [{now_utc}],
  [Source SHA-256], [#raw("{escape_typst_string(source_sha256)}")],
  [Remediated PDF SHA-256], [#raw("{escape_typst_string(remediated_sha256)}")],
)

== Standards Scope Note

Automated validation verifies all machine-checkable ISO 14289-1 (PDF/UA-1) structural requirements (tagged hierarchy, reading order, headings, table headers, document language, title metadata, embedded Unicode fonts, link tab order, and presence of alternative text). Human review in the Review Studio is recommended to confirm contextual accuracy of image descriptions and complex domain diagrams under WCAG 2.1 Level AA and ADA Title II.
"""
    cert_typ = work_dir / "compliance-certificate.typ"
    cert_pdf = work_dir / "compliance-certificate.pdf"
    cert_typ.write_text(typ_content, encoding="utf-8")
    await compile_typst_to_pdf_ua1(cert_typ, cert_pdf, use_a11y_extras=False)
    return cert_pdf
