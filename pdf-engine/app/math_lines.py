"""Group visual lines and classify their spans as prose, inline math or display math."""
from __future__ import annotations

import re
from typing import Any

from app.latex_to_typst import latex_to_clean_unicode
from app.math_atoms import (
    _Atom, _attach_scripts, _atoms_to_math_latex, _DIFFERENTIALS, _LIST_MARKER_RE,
    _MATH_FUNCTIONS, _MATH_UNICODE_CHARS,
)
from app.math_speech import latex_to_spoken
from app.schemas import TextRun

def _group_visual_lines(atoms: list[_Atom]) -> list[list[_Atom]]:
    """Group atoms and 2D math nodes into horizontal reading lines."""
    if not atoms:
        return []
    # Anchor 2D nodes and tall CMEX delimiters cleanly to their visual baseline
    # First group non-big-delim atoms by vertical proximity
    sorted_atoms = sorted(atoms, key=lambda a: (a.mid_y, a.x0))
    lines: list[list[_Atom]] = []
    line_ys: list[float] = []
    line_y_spans: list[tuple[float, float]] = []

    # Place FractionNodes and normal body spans first so tall CMEX delims snap to their exact fraction
    ordered = sorted(
        sorted_atoms,
        key=lambda a: (0 if a.kind == "frac" else (2 if a.is_big_delim or a.text.strip() in ("′", "″") else 1), a.mid_y, a.x0),
    )

    for a in ordered:
        best_i = None
        best_dist = 1e9
        for li, (ly, (ly0, ly1)) in enumerate(zip(line_ys, line_y_spans)):
            if a.is_big_delim:
                # Tall CMEX paren matches a line containing a fraction/tall node whose y-range it overlaps
                if a.y0 <= ly1 + 3.0 and a.y1 >= ly0 - 3.0:
                    dist = abs(a.mid_y - ly)
                    if dist < best_dist and dist <= 18.0:
                        best_dist = dist
                        best_i = li
                continue
            line_max_sz = max((x.size for x in lines[li]), default=a.size)
            tol = max(5.2, 0.55 * max(a.size, line_max_sz))
            if a.kind == "bigop":
                tol = max(tol, 9.0)
            dist = abs(a.mid_y - ly)
            if dist <= tol and dist < best_dist:
                # Prevent merging two separate equations separated by a fraction height
                if any(x.kind == "frac" for x in lines[li]) and not (ly0 - 4.0 <= a.mid_y <= ly1 + 4.0):
                    continue
                best_dist = dist
                best_i = li
        if best_i is not None:
            lines[best_i].append(a)
            ly0, ly1 = line_y_spans[best_i]
            line_y_spans[best_i] = (min(ly0, a.y0), max(ly1, a.y1))
            if not a.is_big_delim and a.kind != "bigop" and a.size >= 8.5:
                # Re-center line y on body-sized elements
                body_ys = [x.mid_y for x in lines[best_i] if not x.is_big_delim and (x.kind == "frac" or x.size >= 8.5)]
                if body_ys:
                    line_ys[best_i] = sorted(body_ys)[len(body_ys) // 2]
        else:
            lines.append([a])
            line_ys.append(a.mid_y)
            line_y_spans.append((a.y0, a.y1))

    # Sort lines top-to-bottom and atoms left-to-right inside each line
    paired = sorted(zip(line_ys, lines), key=lambda pair: pair[0])
    return [sorted(line, key=lambda a: a.x0) for _, line in paired]


def _classify_atom(a: _Atom, idx: int, line: list[_Atom]) -> str:
    """Classify an atom (after script attachment) as MATH, PROSE, or NEUTRAL."""
    if a.is_2d or a.sup_latex or a.sub_latex or a.primes or a.is_big_delim:
        return "MATH"
    st = a.text.strip()
    if not st:
        return "NEUTRAL"
    # Leading list labels ("a)", "b)", "1)", "1.", "1" on Beamer bullets) stay prose
    if idx == 0 and (_LIST_MARKER_RE.match(st) or (st.isdigit() and len(line) > 1 and line[1].x0 - a.x1 >= 6.0)):
        return "PROSE"
    # Abbreviations like "E.g:", "e.g.", "i.e." or labels ending with ":" stay prose
    if re.fullmatch(r"[A-Za-z]\.[A-Za-z]\.?[:;]?", st):
        return "PROSE"
    if any(ch in _MATH_UNICODE_CHARS for ch in st):
        return "MATH"
    # Check if text contains ordinary multi-letter English prose words
    words = re.findall(r"[A-Za-z]{2,}", st)
    if words:
        non_math_words = [w for w in words if w not in _MATH_FUNCTIONS and w not in _DIFFERENTIALS]
        if non_math_words:
            return "PROSE"
        # Known math function ("sin", "cos", "ln") or differential ("dx", "dxdy")
        if any(w in _MATH_FUNCTIONS for w in words):
            # Must have parens or math neighbor
            if "(" in st or (idx + 1 < len(line) and line[idx + 1].text.strip().startswith("(")):
                return "MATH"
            return "PROSE"
        if all(w in _DIFFERENTIALS for w in words) and (a.is_italic or a.is_math_font):
            return "MATH"
        return "PROSE"
    # Single italic letter or math-font symbol
    if re.fullmatch(r"[A-Za-z]", st) and (a.is_italic or a.is_math_font):
        return "MATH"
    if a.is_math_font and re.search(r"[=<>+\-−/{}()\[\]]", st):
        return "MATH"
    return "NEUTRAL"


def _has_strong_math_content(group: list[_Atom], latex: str) -> bool:
    """Require real mathematical structure before emitting a <Formula> / MathML node."""
    if any(a.is_2d or a.sup_latex or a.sub_latex or a.primes for a in group):
        return True
    if re.search(r"\\(?:frac|sqrt|overline|int|iint|sum|prod|bigcup|bigcap|subset|subseteq|supset|cup|cap|in|notin|emptyset|leq|geq|neq|approx|Omega|cdots|sin|cos|tan|ln|log)", latex):
        return True
    # Binary algebraic relation/operation with terms on both sides (e.g. "0 < x < y < 1", "A = B", "8 + 2x")
    if re.search(r"[A-Za-z0-9)\]}]\s*[=<>+\-]\s*[A-Za-z0-9(\\[{]", latex):
        return True
    return False


def _split_prose_math_span(atom: _Atom) -> list[_Atom]:
    """Split a single PDF span that mixes trailing/leading math with prose, e.g. 'over an area like 0'."""
    if atom.is_2d or atom.sup_latex or atom.sub_latex or atom.primes:
        return [atom]
    txt = atom.text
    # Case 1: prose ending with a standalone number right before a math operator ("over an area like 0" before "<")
    m = re.match(r"^(.*\b[A-Za-z]{2,}\s+)(\d+(?:\.\d+)?)\s*$", txt)
    if m:
        left, num = m.group(1), m.group(2)
        frac = len(left) / max(len(txt), 1)
        split_x = atom.x0 + (atom.x1 - atom.x0) * frac
        return [
            _Atom(kind="span", x0=atom.x0, y0=atom.y0, x1=split_x, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=left, font=atom.font, is_italic=atom.is_italic, is_bold=atom.is_bold, href=atom.href),
            _Atom(kind="span", x0=split_x, y0=atom.y0, x1=atom.x1, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=num, font=atom.font, is_italic=atom.is_italic, is_bold=atom.is_bold, href=atom.href),
        ]
    # Case 2: leading math number/punctuation followed by sentence punctuation ("1." after "<")
    m2 = re.match(r"^(\s*\d+(?:\.\d+)?)([.,;:]\s*)$", txt)
    if m2:
        num, punct = m2.group(1), m2.group(2)
        split_x = atom.x0 + (atom.x1 - atom.x0) * 0.75
        return [
            _Atom(kind="span", x0=atom.x0, y0=atom.y0, x1=split_x, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=num, font=atom.font, is_italic=atom.is_italic, is_bold=atom.is_bold, href=atom.href),
            _Atom(kind="span", x0=split_x, y0=atom.y0, x1=atom.x1, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=punct, font=atom.font, is_italic=atom.is_italic, is_bold=atom.is_bold, href=atom.href),
        ]
    # Case 3: trailing sentence punctuation glued to math paren (")." in "8 ln(29x).")
    m3 = re.match(r"^(\s*\))([.,;:]\s*)$", txt)
    if m3:
        par, punct = m3.group(1), m3.group(2)
        split_x = atom.x0 + (atom.x1 - atom.x0) * 0.6
        return [
            _Atom(kind="span", x0=atom.x0, y0=atom.y0, x1=split_x, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=par, font=atom.font, is_math_font=atom.is_math_font, is_italic=atom.is_italic, is_bold=atom.is_bold),
            _Atom(kind="span", x0=split_x, y0=atom.y0, x1=atom.x1, y1=atom.y1, mid_y=atom.mid_y, size=atom.size,
                  text=punct, font=atom.font, is_italic=atom.is_italic, is_bold=atom.is_bold),
        ]
    return [atom]


def _render_line_to_runs_or_math(line: list[_Atom]) -> tuple[str, Any]:
    """Convert one visual line into either ('math', MathBlock_args) or ('runs', list[TextRun])."""
    expanded: list[_Atom] = []
    for a in _attach_scripts(line):
        expanded.extend(_split_prose_math_span(a))

    tags = [_classify_atom(a, idx, expanded) for idx, a in enumerate(expanded)]

    # Group contiguous math expressions (bridging NEUTRAL connectors between MATH atoms)
    segments: list[tuple[bool, list[_Atom]]] = []  # (is_math_group, atoms)
    i = 0
    n = len(expanded)
    while i < n:
        if tags[i] == "PROSE":
            start = i
            while i < n and tags[i] == "PROSE":
                i += 1
            segments.append((False, expanded[start:i]))
            continue
        # Start of NEUTRAL or MATH span: gather up to next PROSE (or trailing colon/period before PROSE)
        start = i
        while i < n and tags[i] != "PROSE":
            # Stop before a colon ":" that separates a math label from its English explanation ("B ⊂ A: Occurrence...")
            st = expanded[i].text.strip()
            if st in (":", "):", ";") and i + 1 < n and tags[i + 1] == "PROSE":
                if st == "):":
                    # Split ')' into math and ':' into prose
                    a = expanded[i]
                    expanded[i] = _Atom(kind="span", x0=a.x0, y0=a.y0, x1=a.x1 - 2, y1=a.y1, mid_y=a.mid_y, size=a.size, text=")", font=a.font)
                    expanded.insert(i + 1, _Atom(kind="span", x0=a.x1 - 2, y0=a.y0, x1=a.x1, y1=a.y1, mid_y=a.mid_y, size=a.size, text=":", font=a.font))
                    tags.insert(i + 1, "PROSE")
                    n += 1
                    i += 1
                elif i == start:
                    # Standalone separator token right before prose -> emit as prose and advance
                    segments.append((False, [expanded[i]]))
                    i += 1
                    start = i
                    continue
                break
            # Stop if a large horizontal gap separates distinct math and prose/list columns
            if i > start and expanded[i].x0 - expanded[i - 1].x1 > max(20.0, expanded[i].size * 2.2):
                break
            i += 1
        if i == start:
            segments.append((False, [expanded[i]]))
            i += 1
            continue
        chunk = expanded[start:i]
        # Trim leading/trailing neutral punctuation (like '.', ',', '(', ')') that doesn't belong to the formula
        lead_prose: list[_Atom] = []
        trail_prose: list[_Atom] = []
        while chunk and tags[start + len(lead_prose)] == "NEUTRAL" and chunk[0].text.strip() in (".", ",", ";", ":", "(", ")"):
            # Keep leading '(' only if a matching ')' is inside chunk
            if chunk[0].text.strip() == "(" and any(")" in x.text for x in chunk[1:]):
                break
            lead_prose.append(chunk.pop(0))
        while chunk and not chunk[-1].is_2d and not chunk[-1].sup_latex and not chunk[-1].sub_latex and chunk[-1].text.strip() in (".", ",", ";", ":"):
            trail_prose.insert(0, chunk.pop())
        # Also trim trailing unbalanced ')' if opening '(' was in preceding prose (e.g. "(or \overline{A}):")
        while chunk and not chunk[-1].is_2d and chunk[-1].text.strip() == ")":
            opens = sum(x.text.count("(") for x in chunk)
            closes = sum(x.text.count(")") for x in chunk)
            if closes > opens:
                trail_prose.insert(0, chunk.pop())
            else:
                break

        if lead_prose:
            segments.append((False, lead_prose))
        if chunk:
            latex = _atoms_to_math_latex(chunk)
            if any(t == "MATH" for t in tags[start + len(lead_prose) : start + len(lead_prose) + len(chunk)]) and _has_strong_math_content(chunk, latex):
                segments.append((True, chunk))
            else:
                segments.append((False, chunk))
        if trail_prose:
            segments.append((False, trail_prose))

    # Standalone display MathBlock when the entire visual line is one math expression
    if len(segments) == 1 and segments[0][0]:
        latex = _atoms_to_math_latex(segments[0][1])
        spoken = latex_to_spoken(latex) or f"Mathematical expression: {latex}"
        return "math", (latex, spoken)

    # Otherwise assemble mixed prose + inline math TextRuns
    runs: list[TextRun] = []
    prev_x1: float | None = None
    for is_math, grp in segments:
        if is_math:
            prev_txt = (runs[-1].text or "") if runs else ""
            needs_sp = (
                prev_x1 is not None
                and (
                    grp[0].x0 - prev_x1 > 1.2
                    or grp[0].text.startswith(" ")
                    or (grp[0].is_2d and prev_txt and prev_txt[-1].isalnum())
                )
            )
            if needs_sp and runs and not prev_txt.endswith((" ", "(", "[")):
                runs.append(TextRun(text=" "))
            latex = _atoms_to_math_latex(grp)
            spoken = latex_to_spoken(latex) or f"Mathematical expression: {latex}"
            uni = re.sub(r"[\u0300-\u036f]", "", latex_to_clean_unicode(latex) or latex)
            runs.append(TextRun(text=uni, math_latex=latex, math_spoken=spoken))
            prev_x1 = grp[-1].x1
        else:
            for a in grp:
                raw_t = a.text
                if prev_x1 is not None and a.x0 - prev_x1 > 1.2:
                    if not raw_t.startswith((" ", ".", ",", ";", ":", ")")) and runs and not (runs[-1].text or "").endswith((" ", "(")):
                        runs.append(TextRun(text=" "))
                runs.append(TextRun(text=raw_t, bold=a.is_bold, italic=a.is_italic, href=a.href))
                prev_x1 = a.x1
    return "runs", runs
