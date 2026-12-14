"""Geometry, classification hints and LaTeX transcription of individual math tokens."""
from __future__ import annotations

from dataclasses import dataclass
import re

_MATH_FUNCTIONS = frozenset({
    "sin", "cos", "tan", "cot", "sec", "csc",
    "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh",
    "log", "ln", "exp", "lim", "max", "min", "sup", "inf", "det", "Pr",
})
_DIFFERENTIALS = frozenset({"dx", "dy", "dt", "dz", "du", "dv", "ds", "dr", "dxdy", "dydx", "dxdydz"})
_MATH_UNICODE_CHARS = frozenset("∫∮∑∏√⊂⊆⊃⊇∪∩∈∉∅∇∂≤≥≠≈−±×÷∞ΩΩ·⋃⋂⨆⨀⨁⨂⊎⋁⋀")
_LIST_MARKER_RE = re.compile(r"^(?:[a-zA-Z]\)|\(\w{1,3}\)|\d{1,3}[.)]|[•▪◦])$")

_UNICODE_TO_LATEX: dict[str, str] = {
    "−": "-",
    "⊂": r"\subset",
    "⊆": r"\subseteq",
    "⊃": r"\supset",
    "⊇": r"\supseteq",
    "∪": r"\cup",
    "∩": r"\cap",
    "∈": r"\in",
    "∉": r"\notin",
    "∅": r"\emptyset",
    "≤": r"\leq",
    "≥": r"\geq",
    "≠": r"\neq",
    "≈": r"\approx",
    "±": r"\pm",
    "×": r"\times",
    "÷": r"\div",
    "∞": r"\infty",
    "Ω": r"\Omega",
    "Ω": r"\Omega",
    "α": r"\alpha", "β": r"\beta", "γ": r"\gamma", "δ": r"\delta",
    "ε": r"\epsilon", "θ": r"\theta", "λ": r"\lambda", "μ": r"\mu",
    "π": r"\pi", "ρ": r"\rho", "σ": r"\sigma", "τ": r"\tau",
    "φ": r"\phi", "ψ": r"\psi", "ω": r"\omega",
    "Δ": r"\Delta", "Σ": r"\Sigma", "Π": r"\Pi", "Γ": r"\Gamma",
    "∫": r"\int", "∮": r"\oint", "∑": r"\sum", "∏": r"\prod",
    "⋃": r"\bigcup", "⋂": r"\bigcap",
}


@dataclass
class _Atom:
    kind: str  # "span" | "frac" | "sqrt" | "overline" | "bigop"
    x0: float
    y0: float
    x1: float
    y1: float
    mid_y: float
    size: float
    text: str = ""
    latex: str = ""
    font: str = ""
    is_cmex: bool = False
    is_math_font: bool = False
    is_italic: bool = False
    is_bold: bool = False
    href: str | None = None
    color: str | None = None
    sup_latex: str = ""
    sub_latex: str = ""
    primes: int = 0
    is_big_delim: bool = False

    @property
    def is_2d(self) -> bool:
        return self.kind in ("frac", "sqrt", "overline", "bigop")


def _looks_like_prose_phrase(atoms: list[_Atom]) -> bool:
    """True if atoms look like prose/headings/labels rather than a math numerator or denominator."""
    for a in atoms:
        if a.is_2d:
            continue
        st = a.text.strip()
        if ":" in st or _LIST_MARKER_RE.match(st):
            return True
        if a.is_math_font:
            continue
        for w in re.findall(r"[A-Za-z]{4,}", st):
            if w not in _MATH_FUNCTIONS and w not in _DIFFERENTIALS:
                return True
    return False


def _escape_token_to_latex(raw: str, *, is_cmex: bool = False) -> str:
    """Convert a single math token's characters into clean LaTeX."""
    s = raw.strip()
    if not s:
        return ""
    if is_cmex and s in ("(", ")", "[", "]", "{", "}"):
        if s in ("{", "}"):
            return r"\left\\" + s if s == "{" else r"\right\\" + s
        return (r"\left" if s in ("(", "[") else r"\right") + s
    # Replace · · · ellipsis first
    s = re.sub(r"·\s*·\s*·", r" \\cdots ", s)
    out: list[str] = []
    i = 0
    n = len(s)
    while i < n:
        ch = s[i]
        if ch in ("{", "}"):
            out.append("\\" + ch)
            i += 1
        elif ch in _UNICODE_TO_LATEX:
            out.append(f" {_UNICODE_TO_LATEX[ch]} ")
            i += 1
        elif ch in ("′", "'"):
            out.append("'")
            i += 1
        elif ch == "″":
            out.append("''")
            i += 1
        elif ch.isalpha():
            start = i
            while i < n and s[i].isalpha():
                i += 1
            word = s[start:i]
            if word in _MATH_FUNCTIONS:
                out.append(f"\\{word}")
            elif word in _DIFFERENTIALS:
                # Split dxdy -> \,dx\,dy
                parts = [word[k : k + 2] for k in range(0, len(word), 2)]
                out.append("".join(f"\\,{p}" for p in parts))
            else:
                out.append(word)
        else:
            out.append(ch)
            i += 1
    return re.sub(r"\s+", " ", "".join(out)).strip()


def _atom_to_latex(a: _Atom) -> str:
    base = a.latex if a.is_2d else _escape_token_to_latex(a.text, is_cmex=a.is_cmex)
    if a.primes:
        base += "'" * a.primes
    if a.sub_latex:
        base += "_{" + a.sub_latex + "}"
    if a.sup_latex:
        base += "^{" + a.sup_latex + "}"
    return base


def _attach_scripts(line_atoms: list[_Atom]) -> list[_Atom]:
    """Attach geometric superscripts, subscripts, and primes to their base atom."""
    if not line_atoms:
        return []
    ordered = sorted(line_atoms, key=lambda a: a.x0)
    # Determine baseline font size and mid_y from normal-sized non-prime atoms
    normal_sizes = [a.size for a in ordered if not a.is_2d and a.text.strip() not in ("′", "″")]
    if not normal_sizes:
        return ordered
    max_sz = max(normal_sizes)
    body_atoms = [a for a in ordered if not a.is_2d and a.size >= max_sz * 0.88 and a.text.strip() not in ("′", "″")]
    if not body_atoms:
        body_atoms = ordered
    base_size = sorted(a.size for a in body_atoms)[len(body_atoms) // 2]
    base_mid_y = sorted(a.mid_y for a in body_atoms)[len(body_atoms) // 2]

    result: list[_Atom] = []
    i = 0
    while i < len(ordered):
        cur = ordered[i]
        st = cur.text.strip()
        # Leading small circle/item number on left margin is NOT a script
        if not result:
            result.append(cur)
            i += 1
            continue
        prev = result[-1]
        # Primes attach to preceding math/variable/delimiter/fraction atom
        if not cur.is_2d and st and all(ch in ("′", "″") for ch in st):
            prev.primes += sum(2 if ch == "″" else 1 for ch in st)
            prev.x1 = max(prev.x1, cur.x1)
            i += 1
            continue

        is_small = (not cur.is_2d) and (cur.size <= base_size * 0.85)
        is_raised = is_small and (cur.mid_y < base_mid_y - 0.10 * base_size)
        is_lowered = is_small and (cur.mid_y > base_mid_y + 0.10 * base_size)
        gap = cur.x0 - prev.x1
        # Never treat ordinary upright prose words or URLs as mathematical bases or scripts
        prev_is_prose = (
            not prev.is_2d
            and not prev.is_math_font
            and not prev.is_italic
            and bool(re.search(r"[A-Za-z]{4,}", prev.text))
            and prev.text.strip() not in _MATH_FUNCTIONS
        )

        def _is_script_token(atom: _Atom) -> bool:
            raw = atom.text.strip()
            if not raw or len(raw) > 20 or "http" in raw.lower() or "www." in raw.lower():
                return False
            if not atom.is_math_font and not atom.is_italic and re.search(r"[A-Za-z]{5,}", raw):
                return raw in _MATH_FUNCTIONS
            return True

        # Attach only when horizontally close to a math-compatible base atom
        if (is_raised or is_lowered) and gap <= base_size * 0.85 and not prev_is_prose and _is_script_token(cur):
            script_parts = [_escape_token_to_latex(cur.text)]
            end_x1 = cur.x1
            j = i + 1
            while j < len(ordered):
                nxt = ordered[j]
                if nxt.is_2d or nxt.size > base_size * 0.85 or not _is_script_token(nxt):
                    break
                nxt_raised = nxt.mid_y < base_mid_y - 0.10 * base_size
                nxt_lowered = nxt.mid_y > base_mid_y + 0.10 * base_size
                if (is_raised and not nxt_raised) or (is_lowered and not nxt_lowered):
                    break
                if nxt.x0 - end_x1 > base_size * 0.55:
                    break
                candidate = "".join(script_parts).replace(" ", "") + _escape_token_to_latex(nxt.text).replace(" ", "")
                if len(candidate) > 24:
                    break
                script_parts.append(_escape_token_to_latex(nxt.text))
                end_x1 = max(end_x1, nxt.x1)
                j += 1
            joined_script = "".join(script_parts).replace(" ", "")
            if is_raised:
                prev.sup_latex = (prev.sup_latex + joined_script) if prev.sup_latex else joined_script
            else:
                prev.sub_latex = (prev.sub_latex + joined_script) if prev.sub_latex else joined_script
            prev.x1 = max(prev.x1, end_x1)
            i = j
            continue

        result.append(cur)
        i += 1
    return result


def _atoms_to_math_latex(atoms: list[_Atom]) -> str:
    attached = _attach_scripts(atoms)
    parts: list[str] = []
    for idx, a in enumerate(attached):
        piece = _atom_to_latex(a)
        if not piece:
            continue
        if parts:
            prev = attached[idx - 1]
            # Preserve subtle space between separate tokens when not punctuation/parens
            if not (parts[-1].endswith(("(", "[", "{", r"\left(")) or piece.startswith((")", "]", "}", ",", "'"))):
                comma_sep = parts[-1].endswith(",") and not (len(piece) == 3 and piece.isdigit())
                if comma_sep or a.x0 - prev.x1 > 1.8 or (parts[-1][-1].isalpha() and piece[0].isalpha()):
                    parts.append(" ")
        parts.append(piece)
    return re.sub(r"\s+", " ", "".join(parts)).strip()
