import pytest

from app.passage_fidelity import check_passages
from app.schemas import PageMeta, ParagraphBlock, TextRun

START = "The following conditions apply to all members of this association."
END = "The rest of this agreement remains unchanged throughout the year."
ORIGINAL = f"{START} Las solicitudes deben presentarse por escrito. {END}"
CHANGED = f"{START} All applications must be submitted in writing. {END}"


def check(source=ORIGINAL, *, trust="high", **attrs):
    run = TextRun(text=CHANGED, **attrs)
    meta = PageMeta(page=1, text_layer_trust=trust)
    check_passages([ParagraphBlock(id="test", runs=[run])], meta, source)
    return run.text, meta.review_warnings


def test_unique_plain_passage_restores_source_and_requests_review():
    result, warnings = check(lang="es")
    assert result == ORIGINAL and len(warnings) == 1


def test_ambiguous_untrusted_and_linked_text_never_rewritten():
    assert check(ORIGINAL + " " + ORIGINAL) == (CHANGED, [])
    assert check(trust="untrusted_dirty_ocr") == (CHANGED, [])
    assert check(href="https://example.org") == (CHANGED, [])
    assert check(CHANGED) == (CHANGED, [])


@pytest.mark.parametrize("source", [
    ORIGINAL.replace("deben", "deben 15"),
    ORIGINAL.replace("por escrito", "por\nescrito"),
])
def test_numbers_and_column_boundaries_require_confirmation(source):
    assert check(source)[0] == CHANGED
    assert len(check(source)[1]) == 1
