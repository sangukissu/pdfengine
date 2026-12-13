import asyncio
from dataclasses import replace
from pathlib import Path

import pikepdf
import pymupdf
import pytest

from app import extractor
from app.column_layout import ColumnLayout, ColumnZone, _reading_order, compute_column_inversion_rate
from app.retry_quality import confirmed_prefix, retains_structure
from app.schemas import FormFieldBlock, ParagraphBlock, TextRun
from reading_order import compare


def paragraph(text):
    return ParagraphBlock(id="p", runs=[TextRun(text=text)])


def test_rtl_columns_and_mixed_bands():
    left = ColumnZone("column", 0, 0, 0, 0, .5, 1, tuple("ستة سبعة ثمانية تسعة عشرة نهاية".split()))
    right = ColumnZone("column", 0, 1, .5, 0, 1, 1, tuple("واحد اثنان ثلاثة أربعة خمسة بداية".split()))
    assert _reading_order([left, right]) == [right, left]
    english = replace(left, words=("one", "two", "three", "1234"))
    assert _reading_order([english, right]) == [english, right]
    assert _reading_order([left]) == [left]
    layout = ColumnLayout(2, (.5,), (replace(right, col_index=0), replace(left, col_index=1)))
    ordered = [paragraph(" ".join(z.words)) for z in (right, left)]
    assert compute_column_inversion_rate(layout, ordered) == 0
    assert compute_column_inversion_rate(layout, ordered[::-1]) == 1
    assert not retains_structure(ordered, ordered[::-1], layout)


def test_confirmed_line_requires_both_source_anchors_and_no_duplicates():
    first = paragraph("Section 27")
    second = paragraph("Instructions")
    source = "Section 27\nInstructions\nRead carefully."
    assert confirmed_prefix(source, [second], [first]).id != first.id
    assert confirmed_prefix(source, [first, second], [first]) is None
    assert confirmed_prefix(source, [second], [paragraph("Section 29")]) is None
    assert confirmed_prefix(source, [paragraph("Unrelated")], [first]) is None
    assert confirmed_prefix(source + "\nInstructions", [second], [first]) is None
    assert not retains_structure([FormFieldBlock(id="f", field_name="test", label="Name")], [first], None)


def test_retry_cannot_replace_body_with_only_a_reference_number(tmp_path, monkeypatch):
    source = tmp_path / "input.pdf"
    line = "Participants must submit the application with all supporting documents before the deadline."
    with pymupdf.open() as pdf:
        page = pdf.new_page()
        page.insert_text((50, 60), "Section 27")
        page.insert_text((50, 95), line, fontsize=9)
        pdf.save(source)
    calls = []

    async def read(*args, **kwargs):
        calls.append(kwargs)
        text = line if len(calls) == 1 else "Section 27"
        return extractor.RawPageExtraction(blocks=[
            extractor.RawPageBlock(type="paragraph", runs=[extractor.RawTextRun(text=text)])
        ])

    monkeypatch.setattr(extractor.settings, "GEMINI_API_KEY", "placeholder")
    monkeypatch.setattr(extractor.settings, "GEMINI_FALLBACK_MODEL", "retry")
    monkeypatch.setattr(extractor.genai, "Client", lambda api_key: object())
    monkeypatch.setattr(extractor, "_extract_page_with_gemini", read)
    ast, _, _ = asyncio.run(extractor.extract_pdf_to_ast(source, work_dir=tmp_path, filename=source.name))
    assert len(calls) == 2
    assert ast.pages_meta[0].word_recall == ast.pages_meta[0].numeric_recall == 1
    assert line in extractor.extract_plain_text_from_blocks(ast.blocks)


def test_missing_or_repeated_anchors_are_not_positive_evidence():
    seq = [("a", "firstreadableline"), ("b", "secondreadableline")]
    assert compare(seq, "second readable line first readable line")["inversions"] == 1
    assert not compare(seq, "first readable line first readable line")["comparable"]
    incomplete = seq + [("c", "thirdreadableline"), ("d", "fourthreadableline")]
    assert not compare(incomplete, "first readable line second readable line")["comparable"]


def test_tag_reordering_is_detected_with_unchanged_paint_order(tmp_path):
    web = Path(__file__).resolve().parents[2] / "web"
    if not (web / "node_modules/pdfjs-dist").exists():
        pytest.skip("Requires the web workspace's PDF.js installation")
    from app.schemas import DocumentAST
    from app.postprocess import build_and_verify_zero_error_pdf
    from reading_order import verify_order

    ast = DocumentAST(title="Travel instructions", blocks=[
        paragraph("First take the train from the station."),
        paragraph("Next walk up the hill to the castle.").model_copy(update={"id": "q"}),
    ])
    (tmp_path / "reviewed.json").write_text(ast.model_dump_json(), encoding="utf8")
    out = tmp_path / "outputs/v1"
    out.mkdir(parents=True)
    for name in ("accessible.html", "canvas-snippet.html"):
        (out / name).write_text("".join(f"<p>{b.runs[0].text}</p>" for b in ast.blocks))
    original, *_ = asyncio.run(build_and_verify_zero_error_pdf(ast, work_dir=tmp_path))
    target = out / "accessible.pdf"
    target.write_bytes(original.read_bytes())
    assert verify_order(tmp_path)["pdf"]["matched"] == 2
    with pikepdf.open(original) as pdf:
        doc = pdf.Root.StructTreeRoot.K
        if isinstance(doc, pikepdf.Array):
            doc = doc[0]
        doc.K = pikepdf.Array(list(doc.K)[::-1])
        pdf.save(target)
    assert verify_order(tmp_path)["pdf"]["inversions"] == 1
