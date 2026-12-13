"""Re-read damaged tokens in place, without substituting OCR for the page's layout."""
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from pathlib import Path
import re

import pymupdf as fitz

from app.schemas import ParagraphBlock, QuoteBlock

# Internal breaks in words or numeric runs. Avoid ordinary dates, IDs, fractions and URLs.
_WORD = re.compile(r"[a-zA-Z]{2,}[);|\\(0-9][a-zA-Z]{2,}")
_NUMBER = re.compile(r"(\d+(?:[-.:]\d*)?)(\([A-Za-z]{0,2}\)?)(\d*)")
_TRAILING = ".,;!?"
_BROKEN = re.compile(r"[a-zA-Z][\\|;:^~()\d][a-zA-Z]|[a-z][A-Z][a-z]|[a-zA-Z][\\|]|[\\|][a-z]")


def widespread_damage(blocks):
    """Screen the actual reading for clusters of damaged words, even without an OCR layer."""
    tokens = [word for block in blocks if isinstance(block, (ParagraphBlock, QuoteBlock))
              for run in block.runs if not (run.code or run.href or run.math_latex)
              for word in (run.text or "").split()]
    hits = sum(bool(_BROKEN.search(word)) for word in tokens)
    return hits >= 10 and hits >= .035 * len(tokens)


def _compatible(old, new):
    """All existing digits and separators must survive. Never change one valid number to another."""
    if not new or old == new:
        return False
    match = _NUMBER.fullmatch(old)
    if match:
        start, _, end = match.groups()
        return bool(re.fullmatch(re.escape(start) + r"[0-9]{1,2}" + end, new))
    return bool(_WORD.fullmatch(old) and new.isascii() and new.isalpha()
                and old[:2] == new[:2] and old[-2:] == new[-2:]
                and SequenceMatcher(None, old, new).ratio() >= .75)


def _read(page, box, dpi, data):
    # Include context for line recognition, but accept only the word at the original position.
    clip = (box + (-118, -5, 118, 5)) & page.rect
    pix = page.get_pixmap(dpi=dpi, clip=clip, colorspace=fitz.csRGB, annots=False)
    with fitz.open("pdf", pix.pdfocr_tobytes(language="eng", tessdata=data)) as local:
        hits = []
        for x0, y0, x1, y1, text, *_ in local[0].get_text("words"):
            rect = fitz.Rect(x0, y0, x1, y1) + (clip.x0, clip.y0, clip.x0, clip.y0)
            if (abs(rect.x0 - box.x0) <= max(4, box.width * .15)
                    and abs(rect.x1 - box.x1) <= max(4, box.width * .15)
                    and (rect & box).height >= .6 * min(rect.height, box.height)
                    and abs((rect.y0 + rect.y1) - (box.y0 + box.y1)) < box.height):
                hits.append(text.rstrip(_TRAILING))
        return hits[0] if len(hits) == 1 else None


class ScanReadback:
    """Per-document CPU cap. Two scales share the same recognizer and cannot establish truth."""

    def __init__(self):
        self.remaining = 64
        self.data = None

    def check(self, page, blocks, meta):
        if not meta.is_scanned:
            return
        if widespread_damage(blocks):
            meta.low_recall_warning = True
            meta.review_warnings.append(
                "Many words on this page appear damaged. Compare the entire page with the original. "
                "Correct the text or use a clearer scan before publishing."
            )
        if (meta.text_layer_trust != "untrusted_dirty_ocr"
                or meta.was_two_up_split or meta.rotation_applied or page.rotation):
            return
        candidates = defaultdict(list)
        for block in blocks:
            if not isinstance(block, (ParagraphBlock, QuoteBlock)):
                continue
            for run in block.runs:
                if run.href or run.code or run.math_latex or run.lang or run.footnote_text:
                    continue
                for match in re.finditer(r"\S+", run.text or ""):
                    token = match.group().rstrip(_TRAILING)
                    if len(token) <= 32 and (_WORD.fullmatch(token) or _NUMBER.fullmatch(token)):
                        candidates[token].append((run, match.start()))
        if not candidates:
            return
        fixes = []
        try:
            if self.remaining and self.data is None:
                self.data = str(fitz.get_tessdata())
                if not (Path(self.data) / "eng.traineddata").is_file():
                    self.remaining = 0
            if self.remaining:
                words = page.get_text("words")
                counts = Counter(w[4].rstrip(_TRAILING) for w in words)
                attempts = 0
                for word in words:
                    token = word[4].rstrip(_TRAILING)
                    if counts[token] != 1 or len(candidates.get(token, ())) != 1:
                        continue
                    box = fitz.Rect(word[:4])
                    if not (4 <= box.height <= 35 and 6 <= box.width <= 190 and page.rect.contains(box)):
                        continue
                    self.remaining -= 1
                    attempts += 1
                    new = _read(page, box, 190, self.data)
                    if _compatible(token, new) and new == _read(page, box, 270, self.data):
                        run, offset = candidates[token][0]
                        fixes.append((run, offset, token, new))
                    if not self.remaining or attempts >= 4:
                        break
        except Exception:
            # Missing language data or an unsupported renderer must not discard extracted content.
            self.remaining = 0
        for run, offset, old, new in sorted(fixes, key=lambda f: -f[1]):
            run.text = run.text[:offset] + new + run.text[offset + len(old):]
        pending = sum(map(len, candidates.values())) - len(fixes)
        if fixes:
            meta.review_warnings.append(
                "Compare the local OCR readings with the scan before publishing: "
                + ", ".join(f"“{old}” → “{new}”" for _, _, old, new in fixes) + "."
            )
        if pending:
            examples = [k for k in candidates if k not in {f[2] for f in fixes}]
            meta.review_warnings.append(
                f"Check {pending} suspicious {'word' if pending == 1 else 'words'} against the scan. Look for "
                + ", ".join(f"“{k}”" for k in examples[:3]) + "."
            )
