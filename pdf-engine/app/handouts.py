"""Use consecutive page counters as independent evidence on multi-slide handouts."""
import re
from urllib.parse import urlsplit

from app.normalizer import extract_plain_text_from_blocks
from app.schemas import ParagraphBlock

_COUNTER = re.compile(r"(?<!\S)(\d{1,4})\s*/\s*(\d{1,4})(?!\S)")


def numbered_panels(text: str):
    pairs = [(int(n), int(total)) for n, total in _COUNTER.findall(text)]
    if len(pairs) < 2 or len({d for n, d in pairs}) != 1:
        return []
    nums = [n for n, d in pairs]
    if nums[0] < 1 or nums[-1] > pairs[0][1] or nums != list(range(nums[0], nums[0] + len(nums))):
        return []
    return pairs


def check_panels(text, blocks, links, meta):
    expected = numbered_panels(text)
    if not expected:
        return
    actual = numbered_panels(extract_plain_text_from_blocks(blocks))
    if actual != expected:
        meta.review_warnings.append("Compare the order of the numbered panels with the original page.")
    if not links:
        return
    runs = [r for b in blocks if isinstance(b, ParagraphBlock) for r in b.runs]
    targets = {uri for _, uri in links if uri.startswith(("http://", "https://", "mailto:"))}
    # Imposition can leave every link at its original, unscaled position. Require direct
    # evidence of a displaced literal before attempting to repair other labels.
    def key(value):
        return value.strip().rstrip(".,;").removeprefix("mailto:").casefold()

    literal = {uri: [r for r in runs if key(r.text) == key(uri)] for uri in targets}
    displaced = {uri for uri, hits in literal.items() if hits and not any(r.href == uri for r in hits)}
    if not displaced:
        return
    for r in runs:
        if r.href in displaced and key(r.text) != key(r.href):
            r.href = None
    for uri, hits in literal.items():
        for r in hits:
            if not r.href:
                r.href = uri
    # Only restore a unique, standalone site label for an otherwise unlinked domain.
    for uri in sorted(targets):
        if literal[uri] or any(r.href == uri for r in runs) or uri.startswith("mailto:"):
            continue
        host = urlsplit(uri).hostname or ""
        labels = {s for s in host.split(".")[:-1] if len(s) >= 5}
        candidates = [r for r in runs if not r.href and key(r.text) in labels]
        if len(candidates) == 1 and sum(host == urlsplit(t).hostname for t in targets) == 1:
            candidates[0].href = uri
    meta.review_warnings.append("Some link positions differed from their printed text. Verify the link destinations.")
