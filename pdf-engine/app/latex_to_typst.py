from __future__ import annotations

import re

# Complete LaTeX -> Typst symbol & operator table
_LATEX_SYMBOL_MAP: dict[str, str] = {
    # Lowercase Greek
    "alpha": "alpha", "beta": "beta", "gamma": "gamma", "delta": "delta",
    "epsilon": "epsilon", "varepsilon": "epsilon.alt", "zeta": "zeta", "eta": "eta",
    "theta": "theta", "vartheta": "theta.alt", "iota": "iota", "kappa": "kappa",
    "lambda": "lambda", "mu": "mu", "nu": "nu", "xi": "xi", "pi": "pi",
    "varpi": "pi.alt", "rho": "rho", "varrho": "rho.alt", "sigma": "sigma",
    "varsigma": "sigma.alt", "tau": "tau", "upsilon": "upsilon", "phi": "phi",
    "varphi": "phi.alt", "chi": "chi", "psi": "psi", "omega": "omega",
    # Uppercase Greek
    "Gamma": "Gamma", "Delta": "Delta", "Theta": "Theta", "Lambda": "Lambda",
    "Xi": "Xi", "Pi": "Pi", "Sigma": "Sigma", "Upsilon": "Upsilon",
    "Phi": "Phi", "Psi": "Psi", "Omega": "Omega",
    # Relations & Operators
    "leq": "<=", "le": "<=", "geq": ">=", "ge": ">=",
    "neq": "!=", "ne": "!=", "approx": "approx", "equiv": "equiv",
    "sim": "tilde.op", "simeq": "tilde.eq", "cong": "tilde.equiv", "propto": "prop",
    "ll": "lt.double", "gg": "gt.double", "subset": "subset", "subseteq": "subset.eq",
    "supset": "supset", "supseteq": "supset.eq", "in": "in", "notin": "in.not",
    "ni": "in.rev", "cup": "union", "cap": "inter", "emptyset": "emptyset",
    "varnothing": "emptyset", "forall": "forall", "exists": "exists", "neg": "not",
    "lnot": "not", "land": "and", "lor": "or", "wedge": "and", "vee": "or",
    "times": "times", "cdot": "dot.op", "ast": "ast.op", "star": "star.op",
    "circ": "circle.tiny", "bullet": "bullet", "pm": "plus.minus", "mp": "minus.plus",
    "div": "div", "oplus": "plus.o", "otimes": "times.o",
    # Calculus & Big Operators (names as Typst 0.15.1 knows them; `diff`, `sect`, `planck.reduce`,
    # `plus.circle`, `lbrace` were removed, and one of them fails the whole compile)
    "infty": "infinity", "partial": "partial", "nabla": "nabla",
    "sum": "sum", "prod": "product", "coprod": "product.co",
    "int": "integral", "iint": "integral.double", "iiint": "integral.triple",
    "oint": "integral.cont", "bigcup": "union.big", "bigcap": "inter.big",
    # Arrows
    "rightarrow": "->", "to": "->", "leftarrow": "<-", "gets": "<-",
    "leftrightarrow": "<->", "Rightarrow": "=>", "Leftarrow": "<=",
    "Leftrightarrow": "<=>", "iff": "<==>", "implies": "==>", "mapsto": "|->",
    "uparrow": "arrow.t", "downarrow": "arrow.b",
    # Dots & Misc
    "ldots": "dots.h", "cdots": "dots.c", "vdots": "dots.v", "ddots": "dots.down",
    "dots": "dots.h", "angle": "angle", "perp": "perp", "parallel": "parallel",
    "degree": "degree", "prime": "'", "ell": "ell", "hbar": "planck",
    "Re": "Re", "Im": "Im", "aleph": "aleph",
    # Standard Functions
    "sin": "sin", "cos": "cos", "tan": "tan", "cot": "cot", "sec": "sec", "csc": "csc",
    "arcsin": "arcsin", "arccos": "arccos", "arctan": "arctan",
    "sinh": "sinh", "cosh": "cosh", "tanh": "tanh", "coth": "coth",
    "log": "log", "ln": "ln", "exp": "exp", "lim": "lim", "limsup": "limsup",
    "liminf": "liminf", "max": "max", "min": "min", "sup": "sup", "inf": "inf",
    "det": "det", "dim": "dim", "gcd": "gcd", "arg": "arg", "deg": "deg",
    "ker": "ker", "Pr": "Pr", "mod": "mod", "bmod": "mod",
    # Spacing commands
    ",": "thin", ";": "med", ":": "med", "!": "", "quad": "quad", "qquad": "wide",
    " ": " ",
    # Delimiters
    "{": "brace.l", "}": "brace.r", "|": "bar.v.double",
    "langle": "chevron.l", "rangle": "chevron.r",
    "lfloor": "floor.l", "rfloor": "floor.r",
    "lceil": "ceil.l", "rceil": "ceil.r",
}

_KNOWN_FUNCS: frozenset[str] = frozenset({
    "sin", "cos", "tan", "cot", "sec", "csc",
    "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "coth",
    "log", "ln", "exp", "lim", "limsup", "liminf",
    "max", "min", "sup", "inf", "det", "dim", "gcd", "lcm", "arg", "deg", "ker", "Pr", "mod",
})

_UNARY_ACCENTS: dict[str, str] = {
    "hat": "hat",
    "widehat": "hat",
    "bar": "macron",
    "overline": "overline",
    "underline": "underline",
    "vec": "arrow",
    "tilde": "tilde",
    "widetilde": "tilde",
    "dot": "dot",
    "ddot": "dot.double",
    "mathbf": "bold",
    "boldsymbol": "bold",
    "bm": "bold",
    "mathrm": "upright",
    "mathit": "italic",
    "mathbb": "bb",
    "mathcal": "cal",
    "mathfrak": "frak",
    "mathsf": "sans",
    "mathtt": "mono",
}

_MATRIX_DELIMS: dict[str, str] = {
    "pmatrix": '"("',
    "bmatrix": '"["',
    "Bmatrix": '"{"',
    "vmatrix": '"|"',
    "Vmatrix": '"||"',
    "matrix": "#none",
    "smallmatrix": '"("',
}

_LATEX_TO_UNICODE: list[tuple[str, str]] = [
    (r"\alpha", "α"), (r"\beta", "β"), (r"\gamma", "γ"), (r"\delta", "δ"),
    (r"\epsilon", "ε"), (r"\varepsilon", "ε"), (r"\zeta", "ζ"), (r"\eta", "η"),
    (r"\theta", "θ"), (r"\lambda", "λ"), (r"\mu", "μ"), (r"\nu", "ν"),
    (r"\pi", "π"), (r"\rho", "ρ"), (r"\sigma", "σ"), (r"\tau", "τ"),
    (r"\phi", "φ"), (r"\varphi", "φ"), (r"\chi", "χ"), (r"\psi", "ψ"), (r"\omega", "ω"),
    (r"\Delta", "Δ"), (r"\Sigma", "Σ"), (r"\Omega", "Ω"), (r"\Pi", "Π"),
    (r"\Gamma", "Γ"), (r"\Lambda", "Λ"), (r"\Theta", "Θ"), (r"\Phi", "Φ"),
    (r"\leq", "≤"), (r"\le", "≤"), (r"\geq", "≥"), (r"\ge", "≥"),
    (r"\neq", "≠"), (r"\ne", "≠"), (r"\approx", "≈"), (r"\equiv", "≡"),
    (r"\times", "×"), (r"\cdot", "·"), (r"\pm", "±"), (r"\mp", "∓"),
    (r"\div", "÷"), (r"\infty", "∞"), (r"\partial", "∂"), (r"\nabla", "∇"),
    (r"\sum", "∑"), (r"\prod", "∏"), (r"\int", "∫"), (r"\sqrt", "√"),
    (r"\rightarrow", "→"), (r"\to", "→"), (r"\leftarrow", "←"),
    (r"\Rightarrow", "⇒"), (r"\Leftrightarrow", "⇔"),
    (r"\in", "∈"), (r"\notin", "∉"), (r"\subset", "⊂"), (r"\subseteq", "⊆"),
    (r"\cup", "∪"), (r"\cap", "∩"), (r"\forall", "∀"), (r"\exists", "∃"),
    (r"\degree", "°"), (r"\circ", "°"),
]


class _ConversionError(Exception):
    pass


def _escape_typst_quoted(text: str) -> str:
    return text.replace("\\", "\\\\").replace('"', '\\"')


class _LatexParser:
    """Pure-Python recursive-descent LaTeX math -> Typst math parser."""

    def __init__(self, src: str) -> None:
        self.src = src
        self.pos = 0
        self.n = len(src)

    def _skip_ws(self) -> None:
        while self.pos < self.n and self.src[self.pos].isspace():
            self.pos += 1

    def _peek(self) -> str:
        return self.src[self.pos] if self.pos < self.n else ""

    def _read_command(self) -> str:
        # Assumes self.src[self.pos] == '\\'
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
        """Reads `{...}` with nested brace balancing, returning inner raw string."""
        self._skip_ws()
        if self.pos >= self.n or self.src[self.pos] != "{":
            # Single token fallback (e.g. \frac 1 2 or x^2)
            if self.pos >= self.n:
                return ""
            if self.src[self.pos] == "\\":
                start = self.pos
                self._read_command()
                return self.src[start : self.pos]
            ch = self.src[self.pos]
            self.pos += 1
            return ch

        self.pos += 1  # consume '{'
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
        raise _ConversionError("Unbalanced braces in LaTeX expression")

    def _read_optional_bracket_raw(self) -> str | None:
        self._skip_ws()
        if self.pos < self.n and self.src[self.pos] == "[":
            self.pos += 1
            depth = 1
            start = self.pos
            while self.pos < self.n and depth > 0:
                ch = self.src[self.pos]
                if ch == "[":
                    depth += 1
                elif ch == "]":
                    depth -= 1
                    if depth == 0:
                        inner = self.src[start : self.pos]
                        self.pos += 1
                        return inner
                self.pos += 1
        return None

    def _read_environment(self, env_name: str) -> str:
        end_tag = f"\\end{{{env_name}}}"
        begin_tag = f"\\begin{{{env_name}}}"
        depth = 1
        start = self.pos
        while self.pos < self.n and depth > 0:
            if self.src.startswith(begin_tag, self.pos):
                depth += 1
                self.pos += len(begin_tag)
            elif self.src.startswith(end_tag, self.pos):
                depth -= 1
                if depth == 0:
                    body = self.src[start : self.pos]
                    self.pos += len(end_tag)
                    return body
                self.pos += len(end_tag)
            else:
                self.pos += 1
        raise _ConversionError(f"Unclosed environment \\begin{{{env_name}}}")

    def _split_env_rows(self, body: str) -> list[str]:
        rows: list[str] = []
        buf: list[str] = []
        depth = 0
        i = 0
        n = len(body)
        while i < n:
            if body.startswith("\\\\", i) and depth == 0:
                rows.append("".join(buf).strip())
                buf = []
                i += 2
                # Skip optional row spacing like \\[4pt]
                while i < n and body[i].isspace():
                    i += 1
                if i < n and body[i] == "[":
                    while i < n and body[i] != "]":
                        i += 1
                    if i < n:
                        i += 1
                continue
            ch = body[i]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth = max(0, depth - 1)
            buf.append(ch)
            i += 1
        tail = "".join(buf).strip()
        if tail:
            rows.append(tail)
        return rows

    def _split_row_cols(self, row: str) -> list[str]:
        cols: list[str] = []
        buf: list[str] = []
        depth = 0
        i = 0
        n = len(row)
        while i < n:
            ch = row[i]
            if ch == "\\" and i + 1 < n:
                buf.append(row[i : i + 2])
                i += 2
                continue
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth = max(0, depth - 1)
            elif ch == "&" and depth == 0:
                cols.append("".join(buf).strip())
                buf = []
                i += 1
                continue
            buf.append(ch)
            i += 1
        cols.append("".join(buf).strip())
        return cols

    def parse(self) -> str:
        tokens: list[str] = []
        while self.pos < self.n:
            ch = self.src[self.pos]

            if ch.isspace():
                self.pos += 1
                if tokens and tokens[-1] != " ":
                    tokens.append(" ")
                continue

            if ch == "\\":
                cmd = self._read_command()
                if cmd == "":
                    continue
                if cmd == "\\":
                    tokens.append(" \\ ")
                    continue
                if cmd in ("left", "right", "big", "Big", "bigg", "Bigg"):
                    self._skip_ws()
                    if self.pos < self.n:
                        nxt = self.src[self.pos]
                        if nxt == ".":
                            self.pos += 1  # invisible delimiter \left. / \right.
                        elif nxt == "\\":
                            d_cmd = self._read_command()
                            mapped = _LATEX_SYMBOL_MAP.get(d_cmd)
                            if mapped is None:
                                raise _ConversionError(f"Unknown delimiter \\{d_cmd}")
                            tokens.append(f" {mapped} ")
                        else:
                            self.pos += 1
                            tokens.append(nxt)
                    continue

                if cmd in ("frac", "dfrac", "tfrac"):
                    num = _LatexParser(self._read_group_raw()).parse()
                    den = _LatexParser(self._read_group_raw()).parse()
                    tokens.append(f"frac({num}, {den})")
                    continue

                if cmd == "binom":
                    top = _LatexParser(self._read_group_raw()).parse()
                    bot = _LatexParser(self._read_group_raw()).parse()
                    tokens.append(f"binom({top}, {bot})")
                    continue

                if cmd == "sqrt":
                    opt = self._read_optional_bracket_raw()
                    arg = _LatexParser(self._read_group_raw()).parse()
                    if opt is not None:
                        idx_expr = _LatexParser(opt).parse()
                        tokens.append(f"root({idx_expr}, {arg})")
                    else:
                        tokens.append(f"sqrt({arg})")
                    continue

                if cmd in ("text", "textrm", "textbf", "textit", "operatorname"):
                    raw_txt = self._read_group_raw()
                    tokens.append(f'"{_escape_typst_quoted(raw_txt)}"')
                    continue

                if cmd in _UNARY_ACCENTS:
                    arg = _LatexParser(self._read_group_raw()).parse()
                    fn = _UNARY_ACCENTS[cmd]
                    tokens.append(f"{fn}({arg})")
                    continue

                if cmd == "begin":
                    env_name = self._read_group_raw().strip()
                    body = self._read_environment(env_name)
                    if env_name in _MATRIX_DELIMS:
                        delim = _MATRIX_DELIMS[env_name]
                        rows_raw = self._split_env_rows(body)
                        row_strs = []
                        for r in rows_raw:
                            cols_raw = self._split_row_cols(r)
                            col_strs = [_LatexParser(c).parse() for c in cols_raw]
                            row_strs.append(", ".join(col_strs))
                        tokens.append(f"mat(delim: {delim}, " + "; ".join(row_strs) + ")")
                        continue
                    if env_name == "cases":
                        rows_raw = self._split_env_rows(body)
                        case_strs = []
                        for r in rows_raw:
                            cols_raw = self._split_row_cols(r)
                            col_strs = [_LatexParser(c).parse() for c in cols_raw]
                            case_strs.append(" & ".join(col_strs))
                        tokens.append("cases(" + ", ".join(case_strs) + ")")
                        continue
                    if env_name in ("aligned", "align", "align*", "gathered", "gather", "split"):
                        rows_raw = self._split_env_rows(body)
                        parsed_rows = []
                        for r in rows_raw:
                            cols_raw = self._split_row_cols(r)
                            col_strs = [_LatexParser(c).parse() for c in cols_raw]
                            parsed_rows.append(" & ".join(col_strs))
                        tokens.append(" \\ ".join(parsed_rows))
                        continue
                    raise _ConversionError(f"Unsupported LaTeX environment: {env_name}")

                if cmd in _LATEX_SYMBOL_MAP:
                    rep = _LATEX_SYMBOL_MAP[cmd]
                    if rep:
                        tokens.append(f" {rep} ")
                    continue

                raise _ConversionError(f"Unknown LaTeX macro: \\{cmd}")

            if ch in ("^", "_"):
                self.pos += 1
                arg = _LatexParser(self._read_group_raw()).parse()
                tokens.append(f"{ch}({arg})")
                continue

            if ch == "{":
                inner = _LatexParser(self._read_group_raw()).parse()
                tokens.append(f"({inner})")
                continue

            if ch == "}":
                raise _ConversionError("Unexpected closing brace '}'")

            if ch in ("$", "#"):
                raise _ConversionError(f"Disallowed character in math: {ch}")

            # Numbers: keep multi-digit numbers (and decimals) together; space before following letter
            if ch.isdigit():
                start = self.pos
                while self.pos < self.n and (self.src[self.pos].isdigit() or self.src[self.pos] == "."):
                    self.pos += 1
                num_str = self.src[start : self.pos]
                tokens.append(num_str)
                if self.pos < self.n and self.src[self.pos].isalpha():
                    tokens.append(" ")
                continue

            # Letters: preserve known functions (sin, cos, log, lim...), auto-space adjacent single-letter variables (mx -> m x, 4ac -> 4 a c)
            if ch.isalpha():
                start = self.pos
                while self.pos < self.n and self.src[self.pos].isalpha():
                    self.pos += 1
                word = self.src[start : self.pos]
                if len(word) == 1 or word in _KNOWN_FUNCS:
                    tokens.append(word)
                else:
                    # Auto-space multi-letter algebraic products: mx -> m x, ac -> a c, dx -> d x
                    tokens.append(" ".join(word))
                continue

            self.pos += 1
            tokens.append(ch)

        result = "".join(tokens)
        result = re.sub(r"[ \t]{2,}", " ", result).strip()
        return result


def latex_to_typst_math(latex: str) -> str | None:
    """
    Converts LaTeX math into native Typst math syntax using a pure-Python recursive-descent parser.
    Returns `None` if an unsupported macro/environment or syntax error is encountered so callers
    can safely fall back to clean Unicode text inside `#math.equation(alt: ...)`.
    """
    s = (latex or "").strip()
    if s.startswith("$$") and s.endswith("$$") and len(s) >= 4:
        s = s[2:-2].strip()
    elif s.startswith("$") and s.endswith("$") and len(s) >= 2:
        s = s[1:-1].strip()
    if not s:
        return None
    try:
        parsed = _LatexParser(s).parse()
    except _ConversionError:
        return None
    if not parsed:
        return None
    return parsed


def latex_to_clean_unicode(latex: str) -> str:
    """Deterministic fallback converting LaTeX to readable Unicode text."""
    s = (latex or "").strip().strip("$").strip()
    frac_re = re.compile(r"\\frac\{([^{}]+)\}\{([^{}]+)\}")
    for _ in range(5):
        new_s = frac_re.sub(r"(\1)/(\2)", s)
        if new_s == s:
            break
        s = new_s
    s = re.sub(r"\\(?:text|mathrm|mathbf|mathit)\{([^{}]+)\}", r"\1", s)
    s = s.replace(r"\left", "").replace(r"\right", "")
    for cmd, sym in _LATEX_TO_UNICODE:
        s = re.sub(re.escape(cmd) + r"(?![a-zA-Z])", sym, s)
    s = s.replace("{", "(").replace("}", ")")
    s = re.sub(r"\s+", " ", s).strip()
    return s
