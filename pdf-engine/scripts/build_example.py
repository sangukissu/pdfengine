"""Builds one /examples entry from a saved reading, with no model calls.

Takes a document's saved `ast.json` (from a real run of the engine) and its source PDF, then runs the
same steps a paid job runs after reading: the PDF/UA build checked by veraPDF, the web page, the web
form for forms, and the certificate with its word and number counts. Writes everything the gallery
serves into web/public/examples/<slug>/ and the card's numbers into web/src/data/examples.json.

Usage (from pdf-engine/):
  [THUMB_PAGE=n] .venv/Scripts/python.exe scripts/build_example.py SLUG SOURCE_PDF AST_JSON "Kind" "Where it's from" [FIGURES_DIR]
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import fitz  # noqa: E402

from app.compiler_html import compile_accessible_web_form, compile_wcag_html  # noqa: E402
from app.compiler_typst import compile_compliance_certificate  # noqa: E402
from app.fidelity import fidelity_sentence, fidelity_summary, recount_fidelity  # noqa: E402
from app.postprocess import apply_pdf_ua1_postprocess, build_and_verify_zero_error_pdf  # noqa: E402
from app.schemas import DocumentAST, FigureBlock, FormFieldBlock  # noqa: E402
from app.text_quality import strip_repeated_headers_footers_and_watermarks  # noqa: E402
from app.verapdf_client import validate_pdf_ua1  # noqa: E402

WEB = Path(__file__).resolve().parents[2] / "web"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def thumb(pdf: Path, out: Path, page_number: int, width: int = 640) -> None:
    doc = fitz.open(pdf)
    page = doc[min(page_number, doc.page_count) - 1]
    zoom = width / page.rect.width
    page.get_pixmap(matrix=fitz.Matrix(zoom, zoom)).save(out)


def recount(ast: DocumentAST, src: fitz.Document) -> None:
    """Counts each readable page again the way a job does now (`recount_fidelity`)."""
    cleaned, _ = strip_repeated_headers_footers_and_watermarks(src)
    first = min((m.page for m in ast.pages_meta), default=1)
    recount_fidelity(ast.pages_meta, ast.blocks, cleaned, ast.title, first)


async def main() -> None:
    slug, src_arg, ast_arg, kind, origin = sys.argv[1:6]
    figs_dir = Path(sys.argv[6]) if len(sys.argv) > 6 else None
    src = Path(src_arg).resolve()
    ast = DocumentAST.model_validate_json(Path(ast_arg).read_text(encoding="utf-8"))
    out = WEB / "public" / "examples" / slug
    out.mkdir(parents=True, exist_ok=True)

    src_doc = fitz.open(src)
    recount(ast, src_doc)
    fidelity = fidelity_summary(ast.pages_meta)

    before = await validate_pdf_ua1(src)
    figs: dict[str, Path] = {}
    if figs_dir:
        for b in ast.blocks:
            if isinstance(b, FigureBlock) and b.local_path:
                p = figs_dir / Path(b.local_path).name
                if p.exists():
                    figs[b.id] = p

    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        pdf_path, after, _, _ = await build_and_verify_zero_error_pdf(ast, work_dir=work, figure_local_paths=figs)
        if not (after.is_compliant and after.failed_checks == 0):
            raise SystemExit(f"{slug}: the build didn't pass veraPDF ({after.failed_checks} failed checks)")
        shutil.copyfile(pdf_path, out / "accessible.pdf")
        html, _ = compile_wcag_html(ast, figure_local_paths=figs)
        (out / "page.html").write_text(html, encoding="utf-8")
        has_form = any(isinstance(b, FormFieldBlock) for b in ast.blocks)
        if has_form:
            (out / "web-form.html").write_text(compile_accessible_web_form(ast), encoding="utf-8")
        cert = await compile_compliance_certificate(
            work_dir=work,
            document_title=ast.title,
            source_sha256=sha256(src),
            remediated_sha256=sha256(out / "accessible.pdf"),
            before_failed_checks=before.failed_checks,
            after_verapdf=after,
            source_filename=src.name if not ast.source_filename else ast.source_filename,
            page_count=src_doc.page_count,
            document_lang=ast.lang,
            output_version=1,
            fidelity_text=fidelity_sentence(fidelity),
        )
        apply_pdf_ua1_postprocess(cert, "en")
        shutil.copyfile(cert, out / "certificate.pdf")

    shutil.copyfile(src, out / "original.pdf")
    # The card shows one page side by side; THUMB_PAGE picks the one that tells the story (a scan).
    show = int(os.environ.get("THUMB_PAGE", "1"))
    thumb(out / "original.pdf", out / "original.png", show)
    thumb(out / "accessible.pdf", out / "accessible.png", show)

    entry = {
        "slug": slug,
        "title": ast.title,
        "kind": kind,
        "origin": origin,
        "pages": src_doc.page_count,
        "scannedPages": sum(1 for m in ast.pages_meta if m.is_scanned),
        "before": {"failedChecks": before.failed_checks},
        "after": {"failedChecks": after.failed_checks, "passedChecks": after.passed_checks},
        "fidelity": None
        if fidelity is None
        else {
            "wordsMatched": fidelity.words_matched,
            "wordsTotal": fidelity.words_total,
            "numbersMatched": fidelity.numbers_matched,
            "numbersTotal": fidelity.numbers_total,
            "pagesCompared": fidelity.pages_compared,
            "pagesTotal": fidelity.pages_total,
        },
        "files": {"webForm": has_form},
        "shownPage": show,
    }
    index_path = WEB / "src" / "data" / "examples.json"
    entries = json.loads(index_path.read_text(encoding="utf-8")) if index_path.exists() else []
    entries = [e for e in entries if e.get("slug") != slug] + [entry]
    index_path.write_text(json.dumps(entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(entry, indent=1))


if __name__ == "__main__":
    asyncio.run(main())
