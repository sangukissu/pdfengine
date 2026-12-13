from __future__ import annotations

import hashlib
import io
import re
import zipfile
from pathlib import Path

import pikepdf
from PIL import Image

from app.acroform_ua1 import inject_pdf_ua1_acroform_widgets
from app.compiler_typst import compile_typst_to_pdf_ua1, generate_typst_source_with_widgets
from app.export_inventory import ExportIntegrityError, verify_saved_widgets
from app.normalizer import sanitize_lang
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.schemas import DocumentAST, ListBlock, TableBlock, VeraPdfSummary
from app.verapdf_client import validate_pdf_ua1

_TYPST_LINE_RE = re.compile(r"\.typ:(\d+):\d+")
_BLOCK_COMMENT_RE = re.compile(r"^//\s*@block:(\S+)\s*$")


def _stream_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        while True:
            chunk = fh.read(65_536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def _map_typst_error_lines_to_blocks(typ_src: str, err_text: str) -> set[str]:
    """
    Maps Typst compile error line numbers (`accessible.typ:<line>:<col>`) back to
    their owning `// @block:<id>` marker so Tier-1 surgical repair downgrades ONLY
    the offending block(s) without touching hyperlinks or other blocks.
    """
    lines = typ_src.splitlines()
    block_ids: set[str] = set()
    for match in _TYPST_LINE_RE.finditer(err_text or ""):
        line_no = int(match.group(1))
        idx = min(len(lines) - 1, max(0, line_no - 1))
        while idx >= 0:
            bm = _BLOCK_COMMENT_RE.match(lines[idx])
            if bm:
                block_ids.add(bm.group(1))
                break
            idx -= 1
    return block_ids


def _has_clause(vp: VeraPdfSummary, prefix: str) -> bool:
    return any(r.clause == prefix or r.clause.startswith(f"{prefix}.") for r in vp.failed_rules)


def apply_pdf_ua1_postprocess(pdf_path: Path, lang: str) -> None:
    """
    Deterministic pikepdf post-processor eliminating known Typst PDF/UA-1 edge cases:
    - Stamps `/Tabs /S` on EVERY page dictionary (eliminates Typst GitHub #7990 for pages with #link annotations!)
    - Guarantees `/MarkInfo /Marked true`
    - Guarantees `/ViewerPreferences /DisplayDocTitle true`
    - Guarantees `/Lang` is present on Root catalog
    """
    clean_lang = sanitize_lang(lang)
    tmp_out = pdf_path.with_suffix(".post.pdf")

    with pikepdf.open(pdf_path) as pdf:
        root = pdf.Root

        for page in pdf.pages:
            page.obj[pikepdf.Name("/Tabs")] = pikepdf.Name("/S")

        if "/MarkInfo" not in root:
            root[pikepdf.Name("/MarkInfo")] = pikepdf.Dictionary(Marked=True)
        else:
            root["/MarkInfo"][pikepdf.Name("/Marked")] = True

        if "/ViewerPreferences" not in root:
            root[pikepdf.Name("/ViewerPreferences")] = pikepdf.Dictionary(DisplayDocTitle=True)
        else:
            root["/ViewerPreferences"][pikepdf.Name("/DisplayDocTitle")] = True

        if "/Lang" not in root or not str(root["/Lang"]).strip():
            root[pikepdf.Name("/Lang")] = pikepdf.String(clean_lang)

        pdf.save(tmp_out, linearize=False)

    tmp_out.replace(pdf_path)


async def _compile_and_validate(
    ast: DocumentAST,
    work_dir: Path,
    figure_local_paths: dict[str, Path] | None,
    *,
    use_a11y_extras: bool,
    downgraded_math_ids: set[str],
    flatten_table_spans: bool,
    strip_urls: set[str] | None,
    strip_all_links: bool,
) -> tuple[Path, VeraPdfSummary, str]:
    work_dir.mkdir(parents=True, exist_ok=True)
    typ_path = work_dir / "accessible.typ"
    pdf_path = work_dir / "accessible.pdf"

    typ_src, widget_specs = generate_typst_source_with_widgets(
        ast,
        work_dir=work_dir,
        figure_local_paths=figure_local_paths,
        repair_mode=False,
        use_a11y_extras=use_a11y_extras,
        downgraded_math_ids=downgraded_math_ids,
        flatten_table_spans=flatten_table_spans,
        strip_urls=strip_urls,
        strip_all_links=strip_all_links,
    )
    typ_path.write_text(typ_src, encoding="utf-8")
    try:
        await compile_typst_to_pdf_ua1(typ_path, pdf_path, use_a11y_extras=use_a11y_extras)
    except RuntimeError as exc:
        # Attach typ_src so Tier-1 surgical repair can map line numbers to @block:<id>
        exc.add_note(f"TYPST_SRC_LEN={len(typ_src)}")
        raise

    if widget_specs:
        inject_pdf_ua1_acroform_widgets(pdf_path, widget_specs)

    apply_pdf_ua1_postprocess(pdf_path, ast.lang)
    audit = audit_and_heal_pac_wcag_pdf(pdf_path, heal=True)
    if widget_specs:
        verify_saved_widgets(pdf_path, widget_specs)
    for issue in audit.issues:
        if issue.code == "TEXT_OUTSIDE_PAGE":
            raise ExportIntegrityError(issue.message)
    vp = await validate_pdf_ua1(pdf_path)
    return pdf_path, vp, typ_src


def _collect_ast_urls(ast: DocumentAST) -> list[str]:
    """Collects all unique non-empty `href` strings across paragraphs, quotes, lists, and tables."""
    seen: set[str] = set()
    ordered: list[str] = []

    def _add(runs: list | None) -> None:
        for r in runs or []:
            h = (getattr(r, "href", None) or "").strip()
            if h and h not in seen:
                seen.add(h)
                ordered.append(h)

    for blk in ast.blocks:
        if isinstance(blk, ListBlock):
            for it in blk.items:
                _add(it.runs)
        elif isinstance(blk, TableBlock):
            for row in blk.rows:
                for cell in row:
                    _add(cell.runs)
        else:
            _add(getattr(blk, "runs", None))
    return ordered


async def build_and_verify_zero_error_pdf(
    ast: DocumentAST,
    work_dir: Path,
    figure_local_paths: dict[str, Path] | None = None,
) -> tuple[Path, VeraPdfSummary, bool, str]:
    """
    Surgical 3-Tier Zero-Collateral-Damage PDF/UA-1 Compilation Pipeline:
    - Pass 1: `--pdf-standard ua-1 --features a11y-extras` (auto-fallback flagless if CLI rejects feature flag).
    - Tier 1 (Typst compile syntax error): map error line -> `// @block:<id>` and downgrade ONLY
      those math block(s) to `$ "..." $` + `alt` — ZERO hyperlink wiping!
    - Tier 2 (veraPDF Clause 7.5 table failure): flatten spans ONLY on tables via rowspan-preserving
      flattener (never shifts columns left!) — ZERO hyperlink wiping!
    - Tier 3 (veraPDF Clause 7.18 link/annotation failure): strip ONLY offending/problematic URLs
      (falling back to stripping links ONLY if Clause 7.18 persists).

    Returns: `(pdf_path, verapdf_summary, repair_pass_used, pdf_sha256)`
    """
    typ_path = work_dir / "accessible.typ"
    use_a11y_extras = True
    downgraded_math_ids: set[str] = set()
    flatten_table_spans = False
    strip_urls: set[str] = set()
    strip_all_links = False
    repair_used = False

    # Pass 1: Full-fidelity compile
    vp: VeraPdfSummary | None = None
    pdf_path = work_dir / "accessible.pdf"
    last_err = ""

    try:
        pdf_path, vp, _ = await _compile_and_validate(
            ast,
            work_dir,
            figure_local_paths,
            use_a11y_extras=use_a11y_extras,
            downgraded_math_ids=downgraded_math_ids,
            flatten_table_spans=flatten_table_spans,
            strip_urls=strip_urls or None,
            strip_all_links=strip_all_links,
        )
        if vp.is_compliant and vp.failed_checks == 0:
            return (pdf_path, vp, False, _stream_sha256(pdf_path))
    except RuntimeError as exc:
        last_err = str(exc)
        # Auto-fallback if Typst binary does not recognize `--features a11y-extras`
        if "a11y-extras" in last_err or "unknown feature" in last_err.lower():
            use_a11y_extras = False
            try:
                pdf_path, vp, _ = await _compile_and_validate(
                    ast,
                    work_dir,
                    figure_local_paths,
                    use_a11y_extras=False,
                    downgraded_math_ids=downgraded_math_ids,
                    flatten_table_spans=flatten_table_spans,
                    strip_urls=None,
                    strip_all_links=False,
                )
                if vp.is_compliant and vp.failed_checks == 0:
                    return (pdf_path, vp, False, _stream_sha256(pdf_path))
            except RuntimeError as exc2:
                last_err = str(exc2)

        # Tier 1 Surgical Repair: downgrade ONLY the failing math block(s) from @block:<id>.
        # Typst reports the first failing equation and stops, so a document with several bad
        # equations needs one round per equation. After a few rounds, or when the error can't be
        # mapped to a block, every math block is downgraded at once (still ZERO link wiping!).
        repair_used = True
        max_targeted_rounds = 6
        for attempt in range(max_targeted_rounds + 1):
            typ_src_on_disk = typ_path.read_text(encoding="utf-8") if typ_path.exists() else ""
            failing_ids = _map_typst_error_lines_to_blocks(typ_src_on_disk, last_err) - downgraded_math_ids
            targeted = bool(failing_ids) and attempt < max_targeted_rounds
            if targeted:
                downgraded_math_ids.update(failing_ids)
            else:
                downgraded_math_ids.update(b.id for b in ast.blocks)
            try:
                pdf_path, vp, _ = await _compile_and_validate(
                    ast,
                    work_dir,
                    figure_local_paths,
                    use_a11y_extras=use_a11y_extras,
                    downgraded_math_ids=downgraded_math_ids,
                    flatten_table_spans=flatten_table_spans,
                    strip_urls=None,
                    strip_all_links=False,
                )
                break
            except RuntimeError as exc:
                if not targeted:
                    raise  # every math block is already downgraded: nothing left to repair
                last_err = str(exc)
        if vp.is_compliant and vp.failed_checks == 0:
            return (pdf_path, vp, True, _stream_sha256(pdf_path))

    assert vp is not None

    # Tier 2 Surgical Repair: veraPDF Clause 7.5 (table structure) -> rowspan-preserving flatten ONLY
    if _has_clause(vp, "7.5") and not flatten_table_spans:
        repair_used = True
        flatten_table_spans = True
        pdf_path, vp, _ = await _compile_and_validate(
            ast,
            work_dir,
            figure_local_paths,
            use_a11y_extras=use_a11y_extras,
            downgraded_math_ids=downgraded_math_ids,
            flatten_table_spans=True,
            strip_urls=strip_urls or None,
            strip_all_links=False,
        )
        if vp.is_compliant and vp.failed_checks == 0:
            return (pdf_path, vp, True, _stream_sha256(pdf_path))

    # Tier 3 Surgical Repair: veraPDF Clause 7.18 (links/annotations) -> isolate offending links only
    if _has_clause(vp, "7.18") and not strip_all_links:
        repair_used = True
        all_urls = _collect_ast_urls(ast)
        # First try stripping non-http/https links (e.g. unusual tel:/mailto:/#page edge cases)
        non_http_urls = {u for u in all_urls if not u.lower().startswith(("http://", "https://"))}
        if non_http_urls:
            strip_urls.update(non_http_urls)
            pdf_path, vp, _ = await _compile_and_validate(
                ast,
                work_dir,
                figure_local_paths,
                use_a11y_extras=use_a11y_extras,
                downgraded_math_ids=downgraded_math_ids,
                flatten_table_spans=flatten_table_spans,
                strip_urls=strip_urls,
                strip_all_links=False,
            )
            if vp.is_compliant and vp.failed_checks == 0:
                return (pdf_path, vp, True, _stream_sha256(pdf_path))

        # Binary-search HTTP(S) URLs to strip ONLY the failing half/URL without wiping healthy links
        suspects = [u for u in all_urls if u not in strip_urls]
        if len(suspects) >= 2:
            confirmed_bad: set[str] = set()
            candidates = list(suspects)
            for _ in range(6):
                if len(candidates) <= 1:
                    confirmed_bad.update(candidates)
                    break
                mid = len(candidates) // 2
                left, right = candidates[:mid], candidates[mid:]
                # Test stripping ONLY left half: if 7.18 clears, bad link(s) live in left half
                test_strip = strip_urls | confirmed_bad | set(left)
                pdf_path, vp_test, _ = await _compile_and_validate(
                    ast,
                    work_dir,
                    figure_local_paths,
                    use_a11y_extras=use_a11y_extras,
                    downgraded_math_ids=downgraded_math_ids,
                    flatten_table_spans=flatten_table_spans,
                    strip_urls=test_strip,
                    strip_all_links=False,
                )
                if not _has_clause(vp_test, "7.18"):
                    vp = vp_test
                    if len(left) == 1:
                        confirmed_bad.update(left)
                        break
                    candidates = left
                    continue
                # Otherwise test stripping ONLY right half
                test_strip_r = strip_urls | confirmed_bad | set(right)
                pdf_path, vp_test_r, _ = await _compile_and_validate(
                    ast,
                    work_dir,
                    figure_local_paths,
                    use_a11y_extras=use_a11y_extras,
                    downgraded_math_ids=downgraded_math_ids,
                    flatten_table_spans=flatten_table_spans,
                    strip_urls=test_strip_r,
                    strip_all_links=False,
                )
                if not _has_clause(vp_test_r, "7.18"):
                    vp = vp_test_r
                    if len(right) == 1:
                        confirmed_bad.update(right)
                        break
                    candidates = right
                    continue
                # Both halves contain failing URLs -> fall through to full strip
                break

            if confirmed_bad:
                strip_urls.update(confirmed_bad)
                pdf_path, vp, _ = await _compile_and_validate(
                    ast,
                    work_dir,
                    figure_local_paths,
                    use_a11y_extras=use_a11y_extras,
                    downgraded_math_ids=downgraded_math_ids,
                    flatten_table_spans=flatten_table_spans,
                    strip_urls=strip_urls,
                    strip_all_links=False,
                )
                if vp.is_compliant and vp.failed_checks == 0:
                    return (pdf_path, vp, True, _stream_sha256(pdf_path))

        # Only if 7.18 still fails after surgical isolation, strip all links as last resort
        strip_all_links = True
        pdf_path, vp, _ = await _compile_and_validate(
            ast,
            work_dir,
            figure_local_paths,
            use_a11y_extras=use_a11y_extras,
            downgraded_math_ids=downgraded_math_ids,
            flatten_table_spans=flatten_table_spans,
            strip_urls=None,
            strip_all_links=True,
        )
        if vp.is_compliant and vp.failed_checks == 0:
            return (pdf_path, vp, True, _stream_sha256(pdf_path))

    # Last-resort flagless fallback if a11y-extras triggered an unexpected veraPDF failure
    if use_a11y_extras and not (vp.is_compliant and vp.failed_checks == 0):
        repair_used = True
        pdf_path, vp, _ = await _compile_and_validate(
            ast,
            work_dir,
            figure_local_paths,
            use_a11y_extras=False,
            downgraded_math_ids=downgraded_math_ids,
            flatten_table_spans=True,
            strip_urls=strip_urls or None,
            strip_all_links=strip_all_links,
        )

    return (pdf_path, vp, repair_used, _stream_sha256(pdf_path))


def _encode_figure_jpeg(img_path: Path, max_width: int = 1200, quality: int = 82) -> bytes:
    with Image.open(img_path) as im:
        rgb = im.convert("RGB")
        if rgb.width > max_width:
            ratio = max_width / float(rgb.width)
            rgb = rgb.resize((max_width, max(1, int(round(rgb.height * ratio)))), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=quality, optimize=True)
        return buf.getvalue()


def build_bundle_zip(
    *,
    pdf_bytes: bytes,
    html_bytes: bytes,
    canvas_html_bytes: bytes,
    webform_html_bytes: bytes | None = None,
    figure_local_paths: dict[str, Path] | None = None,
) -> bytes:
    """
    Builds the complete downloadable `bundle.zip` inside container Python `zipfile`
    (0 MB Cloudflare Worker RAM!) including compressed `figures/{figId}.jpg` assets
    matching `canvas-snippet.html`.
    """
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        zf.writestr("accessible.pdf", pdf_bytes)
        zf.writestr("accessible.html", html_bytes)
        zf.writestr("canvas-snippet.html", canvas_html_bytes)
        if webform_html_bytes:
            zf.writestr("web-form.html", webform_html_bytes)
        for fig_id, fig_path in (figure_local_paths or {}).items():
            if fig_path.exists():
                try:
                    jpg_bytes = _encode_figure_jpeg(fig_path, max_width=1200, quality=82)
                    zf.writestr(f"figures/{fig_id}.jpg", jpg_bytes)
                except Exception:
                    zf.writestr(f"figures/{fig_id}.png", fig_path.read_bytes())
    return buf.getvalue()
