"""Deterministic, unambiguous spoken-English descriptions for LaTeX math expressions.

Produces clear screen-reader speech with explicit scope boundaries for compound
fractions, powers, roots, integrals, big operators, overbars, and set notation.
"""
from __future__ import annotations

import re

from app.math_environments import speak_grids, split_aligned_latex

_SYMBOLS: dict[str, str] = {
    # Greek lowercase
    "alpha": "alpha", "beta": "beta", "gamma": "gamma", "delta": "delta",
    "epsilon": "epsilon", "varepsilon": "epsilon", "zeta": "zeta", "eta": "eta",
    "theta": "theta", "vartheta": "theta", "iota": "iota", "kappa": "kappa",
    "lambda": "lambda", "mu": "mu", "nu": "nu", "xi": "xi", "pi": "pi",
    "varpi": "pi", "rho": "rho", "varrho": "rho", "sigma": "sigma",
    "varsigma": "sigma", "tau": "tau", "upsilon": "upsilon", "phi": "phi",
    "varphi": "phi", "chi": "chi", "psi": "psi", "omega": "omega",
    # Greek uppercase
    "Gamma": "capital Gamma", "Delta": "capital Delta", "Theta": "capital Theta",
    "Lambda": "capital Lambda", "Xi": "capital Xi", "Pi": "capital Pi",
    "Sigma": "capital Sigma", "Upsilon": "capital Upsilon", "Phi": "capital Phi",
    "Psi": "capital Psi", "Omega": "capital Omega",
    # Relations & set operators
    "leq": "less than or equal to", "le": "less than or equal to",
    "geq": "greater than or equal to", "ge": "greater than or equal to",
    "neq": "not equal to", "ne": "not equal to",
    "approx": "approximately equal to", "equiv": "equivalent to",
    "sim": "distributed as", "simeq": "asymptotically equal to",
    "cong": "congruent to", "propto": "proportional to",
    "subset": "is a subset of", "subseteq": "is a subset of or equal to",
    "supset": "is a superset of", "supseteq": "is a superset of or equal to",
    "in": "is an element of", "notin": "is not an element of",
    "cup": "union", "cap": "intersection",
    "emptyset": "the empty set", "varnothing": "the empty set",
    "forall": "for all", "exists": "there exists",
    "neg": "not", "lnot": "not", "land": "and", "lor": "or",
    "times": "times", "cdot": "times", "pm": "plus or minus",
    "mp": "minus or plus", "div": "divided by",
    # Calculus & misc
    "infty": "infinity", "partial": "partial", "nabla": "del",
    "rightarrow": "arrow right", "to": "to", "leftarrow": "arrow left",
    "Rightarrow": "implies", "implies": "implies", "iff": "if and only if",
    "Leftrightarrow": "if and only if",
    "ldots": "dot dot dot", "cdots": "dot dot dot", "dots": "dot dot dot",
    "prime": "prime", "degree": "degrees",
    # Delimiters
    "{": "open brace", "}": "close brace",
    "langle": "left angle bracket", "rangle": "right angle bracket",
    "lfloor": "floor of", "rfloor": "end floor",
    "lceil": "ceiling of", "rceil": "end ceiling",
    # Spacing
    ",": "", ";": "", ":": "", "!": "", "quad": "", "qquad": "", " ": "",
}

_FUNCTIONS: dict[str, str] = {
    "sin": "sine", "cos": "cosine", "tan": "tangent",
    "cot": "cotangent", "sec": "secant", "csc": "cosecant",
    "arcsin": "inverse sine", "arccos": "inverse cosine", "arctan": "inverse tangent",
    "sinh": "hyperbolic sine", "cosh": "hyperbolic cosine", "tanh": "hyperbolic tangent",
    "log": "log", "ln": "natural log", "exp": "exponential",
    "lim": "limit", "max": "max", "min": "min", "sup": "supremum", "inf": "infimum",
    "det": "determinant", "Pr": "probability",
}

_BIG_OPS: dict[str, str] = {
    "int": "integral",
    "iint": "double integral",
    "iiint": "triple integral",
    "oint": "contour integral",
    "sum": "sum",
    "prod": "product",
    "bigcup": "union",
    "bigcap": "intersection",
}

_UNICODE_TO_SPEECH: dict[str, str] = {
    "−": "minus",
    "-": "minus",
    "+": "plus",
    "=": "equals",
    "<": "less than",
    ">": "greater than",
    "≤": "less than or equal to",
    "≥": "greater than or equal to",
    "≠": "not equal to",
    "≈": "approximately equal to",
    "×": "times",
    "·": "times",
    "÷": "divided by",
    "±": "plus or minus",
    "⊂": "is a subset of",
    "⊆": "is a subset of or equal to",
    "⊃": "is a superset of",
    "⊇": "is a superset of or equal to",
    "∪": "union",
    "∩": "intersection",
    "∈": "is an element of",
    "∉": "is not an element of",
    "∅": "the empty set",
    "∞": "infinity",
    "Ω": "capital Omega",
    "Ω": "capital Omega",
}


class _SpeechParser:
    def __init__(self, src: str) -> None:
        self.src = src
        self.pos = 0
        self.n = len(src)

    def _skip_ws(self) -> None:
        while self.pos < self.n and self.src[self.pos].isspace():
            self.pos += 1

    def _read_command(self) -> str:
        self.pos += 1
        if self.pos >= self.n:
            return ""
        ch = self.src[self.pos]
        if not ch.isalpha():
            self.pos += 1
            return ch
        start = self.pos
        while self.pos < self.n and self.src[self.pos].isalpha():
            self.pos += 1
        return self.src[start : self.pos]

    def _read_group_raw(self) -> str:
        self._skip_ws()
        if self.pos >= self.n:
            return ""
        if self.src[self.pos] != "{":
            if self.src[self.pos] == "\\":
                start = self.pos
                self._read_command()
                return self.src[start : self.pos]
            ch = self.src[self.pos]
            self.pos += 1
            return ch
        self.pos += 1
        depth = 1
        start = self.pos
        while self.pos < self.n and depth > 0:
            ch = self.src[self.pos]
            if ch == "\\" and self.pos + 1 < self.n:
                self.pos += 2
                continue
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    inner = self.src[start : self.pos]
                    self.pos += 1
                    return inner
            self.pos += 1
        return self.src[start : self.pos]

    def _read_optional_bracket(self) -> str | None:
        self._skip_ws()
        if self.pos < self.n and self.src[self.pos] == "[":
            self.pos += 1
            depth = 1
            start = self.pos
            while self.pos < self.n and depth > 0:
                if self.src[self.pos] == "[":
                    depth += 1
                elif self.src[self.pos] == "]":
                    depth -= 1
                    if depth == 0:
                        inner = self.src[start : self.pos]
                        self.pos += 1
                        return inner
                self.pos += 1
        return None

    def _read_paren_group(self) -> str | None:
        """If next char is '(', read balanced (...) and return inner string."""
        saved = self.pos
        self._skip_ws()
        if self.pos >= self.n or self.src[self.pos] != "(":
            self.pos = saved
            return None
        self.pos += 1
        depth = 1
        start = self.pos
        while self.pos < self.n and depth > 0:
            ch = self.src[self.pos]
            if ch == "\\" and self.pos + 1 < self.n:
                self.pos += 2
                continue
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
                if depth == 0:
                    inner = self.src[start : self.pos]
                    self.pos += 1
                    return inner
            self.pos += 1
        self.pos = saved
        return None

    def _consume_primes(self) -> int:
        count = 0
        while True:
            self._skip_ws()
            if self.pos < self.n and self.src[self.pos] in ("'", "′"):
                count += 1
                self.pos += 1
            elif self.pos < self.n and self.src[self.pos] == "″":
                count += 2
                self.pos += 1
            else:
                break
        return count

    @staticmethod
    def _is_simple_atom(raw: str) -> bool:
        s = raw.strip()
        return bool(re.fullmatch(r"[A-Za-z0-9]{1,3}|[A-Za-z]_[A-Za-z0-9]", s))

    def _speak_power(self, exp_raw: str) -> str:
        clean = exp_raw.strip()
        if clean == "2":
            return "squared"
        if clean == "3":
            return "cubed"
        if clean == "-1":
            return "to the negative 1"
        if re.fullmatch(r"\d+/\d+", clean):
            num, den = clean.split("/", 1)
            return f"to the power of {num} over {den}"
        spoken_exp = latex_to_spoken(clean)
        if " " in spoken_exp:
            return f"to the power of {spoken_exp}, end power"
        return f"to the {spoken_exp}"

    def parse(self) -> str:
        out: list[str] = []
        while self.pos < self.n:
            ch = self.src[self.pos]
            if ch.isspace():
                self.pos += 1
                continue

            if ch == "\\":
                cmd = self._read_command()
                if not cmd:
                    continue
                if cmd in ("left", "right", "big", "Big", "bigg", "Bigg"):
                    self._skip_ws()
                    if self.pos < self.n:
                        nxt = self.src[self.pos]
                        if nxt == ".":
                            self.pos += 1
                        elif nxt == "(":
                            self.pos += 1
                            out.append("open parenthesis")
                        elif nxt == ")":
                            self.pos += 1
                            out.append("close parenthesis")
                        elif nxt == "[":
                            self.pos += 1
                            out.append("open bracket")
                        elif nxt == "]":
                            self.pos += 1
                            out.append("close bracket")
                        elif nxt == "\\":
                            d = self._read_command()
                            if d in _SYMBOLS and _SYMBOLS[d]:
                                out.append(_SYMBOLS[d])
                        else:
                            self.pos += 1
                            out.append(nxt)
                    continue

                if cmd in ("frac", "dfrac", "tfrac"):
                    num_raw = self._read_group_raw()
                    den_raw = self._read_group_raw()
                    num_sp = latex_to_spoken(num_raw)
                    den_sp = latex_to_spoken(den_raw)
                    if self._is_simple_atom(num_raw) and self._is_simple_atom(den_raw):
                        out.append(f"{num_sp} over {den_sp}")
                    else:
                        out.append(f"start fraction {num_sp} over {den_sp} end fraction")
                    continue

                if cmd == "sqrt":
                    opt = self._read_optional_bracket()
                    arg_raw = self._read_group_raw()
                    arg_sp = latex_to_spoken(arg_raw)
                    if opt is not None:
                        opt_clean = opt.strip()
                        if opt_clean == "3":
                            prefix = "cube root of"
                        else:
                            prefix = f"{latex_to_spoken(opt_clean)} root of"
                    else:
                        prefix = "square root of"
                    if self._is_simple_atom(arg_raw):
                        out.append(f"{prefix} {arg_sp}")
                    else:
                        out.append(f"{prefix} {arg_sp}, end root")
                    continue

                if cmd in ("overline", "bar"):
                    arg_sp = latex_to_spoken(self._read_group_raw())
                    out.append(f"{arg_sp} bar")
                    continue

                if cmd in ("hat", "widehat"):
                    arg_sp = latex_to_spoken(self._read_group_raw())
                    out.append(f"{arg_sp} hat")
                    continue

                if cmd in ("vec",):
                    arg_sp = latex_to_spoken(self._read_group_raw())
                    out.append(f"vector {arg_sp}")
                    continue

                if cmd in ("text", "textrm", "textbf", "textit", "mathrm", "mathbf", "mathit", "mathsf", "operatorname"):
                    out.append(self._read_group_raw().strip())
                    continue

                if cmd in _BIG_OPS:
                    op_name = _BIG_OPS[cmd]
                    lower_raw = None
                    upper_raw = None
                    for _ in range(2):
                        self._skip_ws()
                        if self.pos < self.n and self.src[self.pos] == "_":
                            self.pos += 1
                            lower_raw = self._read_group_raw()
                        elif self.pos < self.n and self.src[self.pos] == "^":
                            self.pos += 1
                            upper_raw = self._read_group_raw()
                        else:
                            break
                    parts = [op_name]
                    if lower_raw and upper_raw:
                        parts.append(f"from {latex_to_spoken(lower_raw)} to {latex_to_spoken(upper_raw)}")
                    elif lower_raw:
                        parts.append(f"over {latex_to_spoken(lower_raw)}")
                    elif upper_raw:
                        parts.append(f"to {latex_to_spoken(upper_raw)}")
                    parts.append("of")
                    out.append(" ".join(parts))
                    continue

                if cmd in _FUNCTIONS:
                    fn_name = _FUNCTIONS[cmd]
                    # Check optional power right on function, e.g. \sin^2(x) or \tan^{-1}(5x)
                    self._skip_ws()
                    pow_str = ""
                    if self.pos < self.n and self.src[self.pos] == "^":
                        self.pos += 1
                        exp_raw = self._read_group_raw().strip()
                        if exp_raw == "-1":
                            fn_name = f"inverse {fn_name}"
                        else:
                            pow_str = self._speak_power(exp_raw)
                    arg = self._read_paren_group()
                    if arg is not None:
                        arg_sp = latex_to_spoken(arg)
                        if pow_str:
                            out.append(f"{fn_name} {pow_str} of {arg_sp}")
                        else:
                            out.append(f"{fn_name} of {arg_sp}")
                    else:
                        out.append(f"{fn_name} {pow_str}".strip())
                    continue

                if cmd in _SYMBOLS:
                    if _SYMBOLS[cmd]:
                        out.append(_SYMBOLS[cmd])
                    continue

                out.append(cmd)
                continue

            if ch == "^":
                self.pos += 1
                exp_raw = self._read_group_raw()
                out.append(self._speak_power(exp_raw))
                continue

            if ch == "_":
                self.pos += 1
                sub_raw = self._read_group_raw()
                out.append(f"sub {latex_to_spoken(sub_raw)}")
                continue

            if ch in ("'", "′", "″"):
                primes = self._consume_primes()
                if primes == 1:
                    out.append("prime")
                elif primes == 2:
                    out.append("double prime")
                else:
                    out.append(" ".join(["prime"] * primes))
                continue

            if ch == "(":
                self.pos += 1
                out.append("open parenthesis")
                continue

            if ch == ")":
                self.pos += 1
                out.append("close parenthesis")
                continue

            if ch == "[":
                self.pos += 1
                out.append("open bracket")
                continue

            if ch == "]":
                self.pos += 1
                out.append("close bracket")
                continue

            if ch == ",":
                self.pos += 1
                if out:
                    out[-1] = out[-1] + ","
                continue

            if ch == "/":
                self.pos += 1
                out.append("divided by")
                continue

            if ch == "{":
                inner = self._read_group_raw()
                out.append(latex_to_spoken(inner))
                continue

            if ch in _UNICODE_TO_SPEECH:
                self.pos += 1
                out.append(_UNICODE_TO_SPEECH[ch])
                continue

            if ch.isdigit():
                start = self.pos
                while self.pos < self.n and (self.src[self.pos].isdigit() or self.src[self.pos] == "."):
                    self.pos += 1
                out.append(self.src[start : self.pos])
                continue

            if ch.isalpha():
                start = self.pos
                while self.pos < self.n and self.src[self.pos].isalpha():
                    self.pos += 1
                word = self.src[start : self.pos]
                if word in _FUNCTIONS:
                    fn_name = _FUNCTIONS[word]
                    arg = self._read_paren_group()
                    if arg is not None:
                        out.append(f"{fn_name} of {latex_to_spoken(arg)}")
                    else:
                        out.append(fn_name)
                    continue
                if len(word) == 1:
                    # Single-letter function call f(x), g'(x), g(a), f(x, y)
                    primes = self._consume_primes()
                    prime_sp = ""
                    if primes == 1:
                        prime_sp = " prime"
                    elif primes == 2:
                        prime_sp = " double prime"
                    elif primes > 2:
                        prime_sp = " " + " ".join(["prime"] * primes)
                    arg = self._read_paren_group()
                    if arg is not None:
                        out.append(f"{word}{prime_sp} of {latex_to_spoken(arg)}")
                    else:
                        out.append(f"{word}{prime_sp}")
                    continue
                # Multi-letter differential or algebraic product (dx -> d x, dxdy -> d x d y)
                out.append(" ".join(word))
                continue

            self.pos += 1
            out.append(ch)

        return re.sub(r"\s+", " ", " ".join(p for p in out if p)).strip()


def latex_to_spoken(latex: str) -> str:
    """Convert a LaTeX math expression into natural, unambiguous spoken English."""
    s = (latex or "").strip()
    if s.startswith("$$") and s.endswith("$$") and len(s) >= 4:
        s = s[2:-2].strip()
    elif s.startswith("$") and s.endswith("$") and len(s) >= 2:
        s = s[1:-1].strip()
    if not s:
        return ""
    if r"\begin{" in s:
        grid = speak_grids(s, latex_to_spoken)
        if grid:
            return grid
    return _SpeechParser(s).parse()


_BIG_OP_LIMIT_RE = re.compile(
    r"(\\(?:bigcup|bigcap|sum|prod|iiint|iint|int|oint))((?:\s*[_^]\s*(?:\{[^{}]*\}|[A-Za-z0-9]))+)"
)


def canonicalize_latex(latex: str) -> str:
    """Normalize equivalent LaTeX encodings into canonical forms for MathML, Typst, and speech.

    - Consecutive bare integrals (`\\int \\int` -> `\\iint`, `\\int \\int \\int` -> `\\iiint`).
    - Accent overbar (`\\bar{A}` -> `\\overline{A}`) for stretchy MathML/Typst overbars without precomposed diacritics.
    - Braced single-character big-operator limits (`\\bigcup_{i=1}^n` -> `\\bigcup_{i=1}^{n}`).
    """
    s = (latex or "").strip()
    if not s:
        return ""
    s = re.sub(r"\\int\s*\\int\s*\\int(?![A-Za-z])", r"\\iiint", s)
    s = re.sub(r"\\int\s*\\int(?![A-Za-z])", r"\\iint", s)
    s = re.sub(r"\\bar\s*\{([^{}]+)\}", r"\\overline{\1}", s)
    s = re.sub(r"\\bar\s+([A-Za-z0-9])(?![A-Za-z0-9])", r"\\overline{\1}", s)

    def _brace_big_op(m: re.Match[str]) -> str:
        op, scripts = m.group(1), m.group(2)
        scripts = re.sub(r"([_^])\s*([A-Za-z0-9])(?![A-Za-z0-9])", r"\1{\2}", scripts)
        return op + scripts

    s = _BIG_OP_LIMIT_RE.sub(_brace_big_op, s)
    return s


def ensure_clear_math_speech(latex: str, spoken: str | None) -> str:
    """Guarantee unambiguous spoken English for extracted math (especially compound fractions).

    Called during initial extraction only so human Review Studio edits are never overwritten.
    Upgrades empty/placeholder speech or compound fractions missing explicit ClearSpeak
    start/end fraction boundaries using deterministic `latex_to_spoken`.
    """
    clean_latex = canonicalize_latex(latex)
    clean_spoken = re.sub(r"\s+", " ", (spoken or "")).strip()
    det = latex_to_spoken(clean_latex) if clean_latex else ""
    if not clean_spoken or re.match(r"^Mathematical (?:formula|expression)\s*:", clean_spoken, re.I):
        return det or clean_spoken or (f"Mathematical expression: {clean_latex}" if clean_latex else "")
    if det and "start fraction" in det.casefold() and "start fraction" not in clean_spoken.casefold():
        return det
    return clean_spoken


_ORDINAL_SUP_RE = re.compile(r"^(?:st|nd|rd|th|o|a|er|re|e|eme|ème)$", re.I)
_MATH_SUP_RE = re.compile(r"^[+\-−]?(?:[A-Za-z0-9()]+(?:/[A-Za-z0-9()]+)?)$")
_PROSE_WORD_RE = re.compile(r"[A-Za-z]{3,}")
_MATH_FN_WORDS = frozenset(_FUNCTIONS.keys()) | frozenset({"dx", "dy", "dt", "dz", "du", "dv", "ds", "dr"})
_MATH_FN_CALL_RE = re.compile(r"\b(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|ln|log|exp)\s*\(", re.I)
_PRIME_VAR_RE = re.compile(r"^[A-Za-z]\s*['′″’”]{1,3}$")
_LEGACY_FONT_MOJIBAKE_RE = re.compile(r"[¼½¾ðþÞÐÆØß]|(?<!\\)_")
_VALID_SCRIPT_BASE_RE = re.compile(r"[A-Za-z0-9)\]}]$")
_ALGEBRAIC_SUB_INDEX_RE = re.compile(r"^(?:[0-9]{1,3}|[ijkmnprst](?:[+-][0-9]+)?)$")
_TRAILING_SINGLE_VAR_RE = re.compile(r"(.*?)(?<![A-Za-z0-9])([A-Za-z])$", re.S)
_CHAINED_INEQ_RE = re.compile(
    r"(?:^|(?<=[\s,(]))"
    r"((?:-?\d+(?:\.\d+)?|[A-Za-z])"
    r"(?:\s*(?:<=|>=|≤|≥|<|>)\s*(?:-?\d+(?:\.\d+)?|[A-Za-z])){2,})"
    r"(?=$|[\s,.;:)])"
)


def _slice_plain_runs(group: list, start: int, end: int) -> list:
    """Slice a subrange [start, end) out of a list of plain runs, preserving each run's attributes."""
    out = []
    pos = 0
    for r in group:
        txt = r.text or ""
        r_end = pos + len(txt)
        lo = max(start, pos)
        hi = min(end, r_end)
        if lo < hi:
            out.append(r.model_copy(update={"text": txt[lo - pos : hi - pos]}))
        pos = r_end
    return out


def _has_non_math_prose_word(text: str) -> bool:
    for w in _PROSE_WORD_RE.findall(text or ""):
        if w.lower() not in _MATH_FN_WORDS:
            return True
    return False


def _plain_math_to_latex(text: str) -> str:
    s = text.replace("−", "-").replace("′", "'").replace("″", "''").replace("’", "'").replace("”", "''")
    s = re.sub(r"\s+(')", r"\1", s)
    s = re.sub(r"\b(sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|ln|log|exp)\b(?=\s*\()", r"\\\1", s)
    return re.sub(r"\s+", " ", s).strip()


def promote_algebraic_runs(runs: list) -> list:
    """Promote Gemini-emitted `sup`/`sub` algebraic runs and pure-math runs into `math_latex`.

    Handles cases where vision extraction represents expressions like `9x^7`, `7x^{11} + x^{3/2}`,
    `5e^x + 2e^{3x}`, `3 sin(5x) + 7 cos(11x)`, or `f'` as plain TextRuns with `sup=True` rather
    than structured `math_latex`. Strictly leaves prose footnotes (`competitions^1`), ordinals
    (`2nd`), links, code, and prose sentences untouched.
    """
    if not runs:
        return runs
    from app.latex_to_typst import latex_to_clean_unicode

    # Fast check: only run when there is an eligible sup/sub, prime var, or pure math-function run
    def _eligible_plain(r) -> bool:
        return not (r.href or r.code or r.footnote_text or r.math_latex)

    def _is_math_script_run(r) -> bool:
        if not (_eligible_plain(r) and (r.sup or r.sub)):
            return False
        t = (r.text or "").strip()
        if not t or len(t) > 12 or _ORDINAL_SUP_RE.match(t):
            return False
        return bool(_MATH_SUP_RE.match(t))

    # Case A: Entire run sequence is a single algebraic expression containing at least one math_latex,
    # algebraic superscript, math function call, or subscript alongside math operators (and zero prose words,
    # links, or code) — e.g. list item `7x^11 + x^{3/2}` or `\frac{1}{x} + ln(x) + e^{5x}`.
    # Pure chemical-style tokens (`H_2O`, `CO_2`) have no superscript/operator and stay plain text.
    all_eligible = all(not (r.href or r.code or r.footnote_text) for r in runs)
    has_sup = any(_is_math_script_run(r) and r.sup for r in runs)
    has_sub = any(_is_math_script_run(r) and r.sub for r in runs)
    has_fn_call = any(_eligible_plain(r) and _MATH_FN_CALL_RE.search(r.text or "") for r in runs)
    has_existing_math = any(bool(r.math_latex) for r in runs)
    joined_plain = "".join((r.text or "") for r in runs if not r.math_latex)
    has_math_op = bool(re.search(r"[+\-−=<>≤≥/()]", joined_plain))
    has_algebraic_signal = has_sup or has_fn_call or (has_sub and (has_math_op or has_existing_math))
    if (
        all_eligible
        and has_algebraic_signal
        and not _has_non_math_prose_word(joined_plain)
        and not _LEGACY_FONT_MOJIBAKE_RE.search(joined_plain)
    ):
        # Verify every script attaches to a valid operand base (identifier/digit/closing bracket), never an operator.
        parts: list[str] = []
        trailing_period = False
        valid = True
        for idx, r in enumerate(runs):
            if r.math_latex:
                parts.append(r.math_latex.strip())
                continue
            raw = r.text or ""
            if _is_math_script_run(r):
                if not parts or not _VALID_SCRIPT_BASE_RE.search(parts[-1].rstrip()):
                    valid = False
                    break
                op = "^" if r.sup else "_"
                parts[-1] = parts[-1].rstrip() + f"{op}{{{raw.strip()}}}"
            else:
                if idx == len(runs) - 1 and raw.rstrip().endswith(".") and not re.search(r"\d\.$", raw.rstrip()):
                    raw = raw.rstrip()[:-1]
                    trailing_period = True
                piece = _plain_math_to_latex(raw)
                if piece:
                    if parts and not parts[-1].endswith(("(", "[", "{")) and not piece.startswith((")", "]", "}", ",", "'")):
                        parts.append(" ")
                    parts.append(piece)
        latex = re.sub(r"\s+", " ", "".join(parts)).strip()
        if valid and latex:
            spoken = latex_to_spoken(latex) or latex_to_clean_unicode(latex)
            cls = type(runs[0])
            out = [cls(text=latex_to_clean_unicode(latex), math_latex=latex, math_spoken=spoken)]
            if trailing_period:
                out.append(cls(text="."))
            return out

    # Case B: Promote isolated derivative prime runs (`f ′`, `f ′′`, `f'`) AND single-letter
    # algebraic variable subscripts (`A` + `sub('i')` -> `A_{i}`, guarded against `H_2O` / `CO_2` / words)
    # inside prose paragraphs/list items.
    changed = False
    out_runs = []
    i = 0
    while i < len(runs):
        r = runs[i]
        if _eligible_plain(r) and not r.sup and not r.sub and _PRIME_VAR_RE.match((r.text or "").strip()):
            raw = r.text or ""
            lead = " " if raw.startswith(" ") else ""
            trail = " " if raw.endswith(" ") else ""
            latex = _plain_math_to_latex(raw.strip())
            spoken = latex_to_spoken(latex)
            cls = type(r)
            if lead:
                out_runs.append(cls(text=lead))
            out_runs.append(cls(text=latex_to_clean_unicode(latex), math_latex=latex, math_spoken=spoken))
            if trail:
                out_runs.append(cls(text=trail))
            changed = True
            i += 1
            continue
        if (
            i + 1 < len(runs)
            and _eligible_plain(r)
            and not r.sup
            and not r.sub
            and _eligible_plain(runs[i + 1])
            and runs[i + 1].sub
            and not runs[i + 1].sup
        ):
            sub_txt = (runs[i + 1].text or "").strip()
            m_var = _TRAILING_SINGLE_VAR_RE.match(r.text or "")
            nxt_txt = (runs[i + 2].text or "") if i + 2 < len(runs) else ""
            # Block chemical formulas like H_2O where a letter immediately follows the subscript
            followed_by_letter = bool(nxt_txt and nxt_txt[0].isalpha())
            if m_var and _ALGEBRAIC_SUB_INDEX_RE.match(sub_txt) and not followed_by_letter:
                prefix, var = m_var.group(1), m_var.group(2)
                if prefix:
                    out_runs.append(r.model_copy(update={"text": prefix}))
                latex = f"{var}_{{{sub_txt}}}"
                spoken = latex_to_spoken(latex)
                cls = type(r)
                out_runs.append(cls(text=latex_to_clean_unicode(latex), math_latex=latex, math_spoken=spoken))
                changed = True
                i += 2
                continue
        out_runs.append(r)
        i += 1

    # Case C: Promote inline chained mathematical inequalities (`0 < x < y < 1`, `a ≤ x ≤ b`)
    # spanning contiguous plain runs inside prose, requiring >= 2 relational operators.
    final_runs = []
    idx = 0
    while idx < len(out_runs):
        if not (_eligible_plain(out_runs[idx]) and not out_runs[idx].sup and not out_runs[idx].sub):
            final_runs.append(out_runs[idx])
            idx += 1
            continue
        end = idx
        while end < len(out_runs) and _eligible_plain(out_runs[end]) and not out_runs[end].sup and not out_runs[end].sub:
            end += 1
        group = out_runs[idx:end]
        joined = "".join(g.text or "" for g in group)
        matches = list(_CHAINED_INEQ_RE.finditer(joined))
        if not matches:
            final_runs.extend(group)
        else:
            cursor = 0
            cls = type(group[0])
            for m in matches:
                s_pos, e_pos = m.span(1)
                if s_pos > cursor:
                    final_runs.extend(_slice_plain_runs(group, cursor, s_pos))
                expr = re.sub(r"\s+", " ", m.group(1)).strip()
                latex = (
                    expr.replace("<=", r"\le")
                    .replace(">=", r"\ge")
                    .replace("≤", r"\le")
                    .replace("≥", r"\ge")
                )
                spoken = latex_to_spoken(latex)
                final_runs.append(cls(text=latex_to_clean_unicode(latex), math_latex=latex, math_spoken=spoken))
                cursor = e_pos
            if cursor < len(joined):
                final_runs.extend(_slice_plain_runs(group, cursor, len(joined)))
            changed = True
        idx = end

    return final_runs if changed else runs
