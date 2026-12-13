"""Keep useful content when a second reading corrects only part of a page."""
from app.column_layout import COLUMN_INVERSION_THRESHOLD, ColumnLayout, compute_column_inversion_rate
from app.normalizer import extract_plain_text_from_blocks
from app.schemas import Block, FormFieldBlock, ParagraphBlock, TableBlock


def retains_structure(current: list[Block], candidate: list[Block], layout: ColumnLayout | None) -> bool:
    for kind in (FormFieldBlock, TableBlock):
        if sum(isinstance(b, kind) for b in current) > sum(isinstance(b, kind) for b in candidate):
            return False
    if not layout:
        return True
    return compute_column_inversion_rate(layout, candidate) <= max(
        COLUMN_INVERSION_THRESHOLD, compute_column_inversion_rate(layout, current)
    )


def confirmed_prefix(native: str, current: list[Block], retry: list[Block]) -> ParagraphBlock | None:
    """Require independent evidence for both the missing line and its placement."""
    if not current or not retry or not isinstance(retry[0], ParagraphBlock):
        return None
    candidate = retry[0]
    if len(candidate.runs) != 1 or any(
        (r.href or r.math_latex or r.footnote_text) for r in candidate.runs
    ):
        return None
    lines = [" ".join(line.split()) for line in native.splitlines() if line.strip()]
    leading = " ".join(candidate.runs[0].text.split())
    if len(lines) < 2 or leading != lines[0] or not any(c.isdigit() for c in leading):
        return None
    if lines.count(leading) != 1 or lines.count(lines[1]) != 1:
        return None
    following = " ".join(extract_plain_text_from_blocks(current[:1]).split())
    if following != lines[1] or leading in " ".join(extract_plain_text_from_blocks(current).split()):
        return None
    return candidate.model_copy(update={"id": f"{candidate.id}-prefix"})
