"""Separate TeX alignment tabs from meaningful matrix and piecewise cells."""
import re
from collections.abc import Callable

_ALIGNED = re.compile(
    r"\\begin\{(aligned|align\*?|gather\*?|eqnarray\*?|split)\}(.*?)\\end\{\1\}", re.S
)
_GRID = re.compile(r"\\begin\{([pbBvV]?matrix|smallmatrix|cases)\}")
_DELIMITERS = re.compile(r"\\(?:begin|end)\{[^{}]+\}|\\\\(?:\[[^\]]*\])?|\\.|[{}&]")


def grid_rows(body: str) -> list[list[str]]:
    """Split outer rows and cells only. Keep escaped characters and nested environments."""
    rows = []
    cells = []
    depth = start = 0
    for match in _DELIMITERS.finditer(body):
        token = match[0]
        if token == "{" or token.startswith(r"\begin{"):
            depth += 1
        elif token == "}" or token.startswith(r"\end{"):
            depth = max(0, depth - 1)
        elif not depth and (token == "&" or token.startswith(r"\\")):
            cells.append(body[start:match.start()].strip())
            start = match.end()
            if token != "&":
                rows.append(cells)
                cells = []
    if cells or body[start:].strip():
        rows.append([*cells, body[start:].strip()])
    return rows


def split_aligned_latex(latex: str) -> list[str]:
    """Only alignment environments have disposable tabs. Retain nested grids."""
    s = (latex or "").strip()
    match = _ALIGNED.fullmatch(s)
    if not match:
        return [s] if s else []
    lines = [" ".join(c for c in row if c) for row in grid_rows(match[2])]
    return [line for line in lines if line] or [s]


def speak_grids(source: str, speak: Callable[[str], str]) -> str | None:
    """Read a grid in row order, including a preceding definition such as f(x) =."""
    match = _GRID.search(source)
    if not match:
        return None
    depth = 1
    for token in _DELIMITERS.finditer(source, match.end()):
        if token[0] == match[0]:
            depth += 1
        elif token[0] == r"\end{" + match[1] + "}":
            depth -= 1
        if depth == 0:
            break
    if depth:
        return None
    rows = grid_rows(source[match.end():token.start()])
    if not rows:
        return None
    cases = match[1] == "cases"
    name = "cases" if cases else "matrix"
    parts = [speak(source[:match.start()]), f"start {name}"]
    for i, row in enumerate(rows, 1):
        contents = ", ".join(speak(cell) if cell else "blank" for cell in row)
        parts.append(f"{'case' if cases else 'row'} {i}, {contents}")
    parts.extend([f"end {name}", speak(source[token.end():])])
    return ". ".join(part for part in parts if part)
