"""Read outside the media box so clipped text cannot hide behind a perfect AST score."""
from __future__ import annotations

import asyncio

import pymupdf as fitz

from app.compiler_html import compile_wcag_html
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.postprocess import build_and_verify_zero_error_pdf
from app.schemas import DocumentAST, ParagraphBlock, TextRun


def test_page_audit_detects_hidden_text(tmp_path):
    path = tmp_path / "overflow.pdf"
    with fitz.open() as doc:
        page = doc.new_page(width=200, height=200)
        page.insert_text((15, 50), "Visible text")
        page.insert_text((220, 50), "Entirely off page")
        doc.save(path)
    audit = audit_and_heal_pac_wcag_pdf(path, heal=False)
    assert any(issue.code == "TEXT_OUTSIDE_PAGE" for issue in audit.issues)


def test_nonbreaking_prose_and_dot_leaders_reflow_without_changing_code(tmp_path):
    body = "Every word in this very long line should still be visible " * 5
    ast = DocumentAST(title="Guide", blocks=[
        ParagraphBlock(id="leader", runs=[TextRun(text="Overview" + "…" * 140 + "7812")]),
        ParagraphBlock(id="line", runs=[TextRun(text=body.replace(" ", "\u00a0") + "EndMarker")]),
        ParagraphBlock(id="literal", runs=[TextRun(text="........", code=True)]),
    ])
    html, _ = compile_wcag_html(ast)
    assert "…" * 10 not in html and "........" in html
    pdf, vp, _, _ = asyncio.run(build_and_verify_zero_error_pdf(ast, tmp_path))
    assert vp.is_compliant
    with fitz.open(pdf) as doc:
        text = " ".join(page.get_text() for page in doc)
        assert "7812" in text and "EndMarker" in text
        for page in doc:
            assert all(w[2] <= page.rect.width for w in page.get_text("words", clip=fitz.INFINITE_RECT()))
