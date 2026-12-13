"""Compare selected original pages with actual exports. Never store document text in the report."""
from __future__ import annotations

import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import pymupdf as fitz

from app.config import settings
from app.export_inventory import ExportIntegrityError, choices, link_key, read_html, read_pdf
from app.normalizer import UNICODE_WORD_RE
from app.pac_checks import audit_and_heal_pac_wcag_pdf
from app.schemas import DeliveryAudit, DeliveryFinding, DocumentAST, FigureBlock, FormFieldBlock, TableBlock
from app.source_layer import prepare_page_widgets_in_memory
from app.text_quality import analyze_page_text_quality, strip_repeated_headers_footers_and_watermarks

# Keep signs, leading zeroes, currency, decimal separators and percentage units.
_NUMBER = re.compile(r"(?:(?<!\w)[+\-][ \t]*)?(?:[$€£¥₹][ \t]*(?:[+\-][ \t]*)?)?\d+(?:[.,]\d+)*%?")


def _tokens(text: str) -> tuple[Counter, Counter]:
    text = unicodedata.normalize("NFKC", text).replace("−", "-").replace("\xad", "")
    words = Counter(w.casefold() for w in UNICODE_WORD_RE.findall(text) if not w.isdecimal())
    numbers = Counter("".join(n.split()) for n in _NUMBER.findall(text))
    return words, numbers


def _table_signature(rows):
    """A document-wide match cannot detect values switched between columns."""
    def signature(colspan, rowspan, text):
        words, numbers = _tokens(text)
        return colspan, rowspan, words, numbers
    return [[signature(*cell) for cell in row] for row in rows]


def audit_delivery(
    source: Path, pdf: Path, html: str, canvas: str, form: str, ast: DocumentAST,
    *, start: int = 1, end: int | None = None,
) -> DeliveryAudit:
    """Reflow can change page boundaries. Compare multisets over the selected range,
    identifying all possible source pages when an occurrence is ambiguous."""
    outputs = {"pdf": read_pdf(pdf), "html": read_html(html), "canvas": read_html(canvas)}
    if form:
        outputs["form"] = read_html(form)
    warnings = defaultdict(set)

    def flag(code, pages, formats):
        for fmt in formats:
            warnings[code, fmt].update(pages)

    expected = [b for b in ast.blocks if isinstance(b, FormFieldBlock) and not b.source_field]
    figures = [b for b in ast.blocks if isinstance(b, FigureBlock) and not b.is_decorative]
    tables = [b for b in ast.blocks if isinstance(b, TableBlock) and b.rows]
    for fmt, output in outputs.items():
        if fmt in ("pdf", "form") and output.fields < len(expected):
            raise ExportIntegrityError("Some requested form controls are missing from the saved output.")
        if fmt != "canvas" and output.images < len(figures):
            flag("figures", [b.page for b in figures], [fmt])
    if tables:
        if audit_and_heal_pac_wcag_pdf(pdf, heal=False).tables_count < len(tables):
            flag("tables", [b.page for b in tables], ["pdf"])
        for index, table in enumerate(tables):
            expected_rows = _table_signature([
                [(c.colspan, c.rowspan, "".join(r.text for r in c.runs) if c.runs else c.text)
                 for c in row] for row in table.rows
            ])
            for fmt, output in outputs.items():
                if fmt == "pdf":
                    continue
                if index >= len(output.tables) or _table_signature(output.tables[index]) != expected_rows:
                    flag("tables", [table.page], [fmt])

    source_tokens = {}
    field_pages = []
    dropdowns = defaultdict(list)
    seen = set()
    blank = 0
    skipped = []
    with fitz.open(source) as doc:
        last = end if end is not None else len(doc)
        if not 1 <= start <= last <= len(doc) or last - start + 1 > settings.MAX_PAGES_V1:
            raise ExportIntegrityError("The selected page range could not be checked against the original.")
        pages = list(range(start, last + 1))
        fields = prepare_page_widgets_in_memory(doc, pages)
        text, _ = strip_repeated_headers_footers_and_watermarks(doc, [p - 1 for p in pages])
        for p in pages:
            page = doc[p - 1]
            for _, spec in fields[p]:
                if spec["name"] and spec["name"] in seen:
                    continue
                seen.add(spec["name"])
                field_pages.append(p)
                if spec["type"] == "select" and spec["options"]:
                    dropdowns[choices(spec["options"])].append(p)
            links = {link_key(l["uri"]) for l in page.get_links() if l.get("uri")} - {""}
            for fmt, output in outputs.items():
                if links - output.links:
                    flag("links", [p], [fmt])
            quality = analyze_page_text_quality(doc, page, p)
            if quality.trust == "blank":
                blank += 1
            elif quality.trust == "high" and text[p]:
                source_tokens[p] = _tokens(text[p])
            else:
                skipped.append(p)

    # An untrusted source cannot support a text match claim, even if OCR looks convincing.
    findings = []
    if skipped:
        findings.append(DeliveryFinding(code="unreadable", pages=skipped, outputs=[]))

    for fmt in ("pdf", "form"):
        if not field_pages:
            break
        if fmt not in outputs or outputs[fmt].fields < len(field_pages):
            flag("fields", field_pages, [fmt])
        actual = Counter(outputs[fmt].selects) if fmt in outputs else Counter()
        for options, origins in dropdowns.items():
            if actual[options] < len(origins):
                flag("choices", origins, [fmt])

    words, numbers = Counter(), Counter()
    for w, n in source_tokens.values():
        words.update(w)
        numbers.update(n)
    for fmt, output in outputs.items():
        actual_words, actual_numbers = _tokens(("\n" if fmt == "pdf" else "").join(output.text))
        missing_words, missing_numbers = words - actual_words, numbers - actual_numbers
        for page, (w, n) in source_tokens.items():
            if sum(min(count, missing_words[token]) for token, count in w.items()) > (
                sum(w.values()) * (1 - settings.WORD_RECALL_THRESHOLD)
            ):
                flag("text", [page], [fmt])
            if n.keys() & missing_numbers.keys():
                flag("numbers", [page], [fmt])

    grouped = defaultdict(list)
    for (code, fmt), origins in warnings.items():
        grouped[code, tuple(sorted(origins))].append(fmt)
    findings.extend(DeliveryFinding(code=code, pages=list(origins), outputs=formats)
                    for (code, origins), formats in grouped.items())
    return DeliveryAudit(pages_compared=len(source_tokens), pages_blank=blank, findings=findings)
