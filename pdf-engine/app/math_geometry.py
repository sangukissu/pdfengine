"""Build fractions, radicals, overbars and limits from positions of tokens and bars."""
from __future__ import annotations

import re

from app.math_atoms import _Atom, _atoms_to_math_latex, _escape_token_to_latex, _looks_like_prose_phrase
from app.tex_fonts import BIG_OPERATORS

_BIG_OP_LATEX: dict[str, str] = {
    "∫": r"\int",
    "∬": r"\iint",
    "∮": r"\oint",
    "∑": r"\sum",
    "∏": r"\prod",
    "⋃": r"\bigcup",
    "⋂": r"\bigcap",
}


def _build_2d_nodes(atoms: list[_Atom], bars: list[tuple[float, float, float]]) -> list[_Atom]:
    """Collapse radicals, fractions, overbars, and big-operator limits into 2D _Atom nodes."""
    consumed: set[int] = set()
    used_bars: set[int] = set()
    nodes: list[_Atom] = []

    # 1. Radicals: '√' + optional horizontal vinculum bar to its right
    for idx, a in enumerate(atoms):
        if idx in consumed or a.text.strip() != "√":
            continue
        bar_idx = None
        for bi, (bx0, by, bx1) in enumerate(bars):
            if bi in used_bars:
                continue
            if -2.5 <= bx0 - a.x1 <= 3.5 and a.y0 - 4.0 <= by <= a.y1 + 2.0:
                bar_idx = bi
                break
        if bar_idx is not None:
            bx0, by, bx1 = bars[bar_idx]
            rad_idxs = [
                j for j, s in enumerate(atoms)
                if j != idx and j not in consumed
                and bx0 - 2.5 <= 0.5 * (s.x0 + s.x1) <= bx1 + 2.5
                and by - 3.0 <= s.y0 <= by + 14.0
                and s.y1 <= a.y1 + 14.0
            ]
            if rad_idxs:
                used_bars.add(bar_idx)
                consumed.add(idx)
                consumed.update(rad_idxs)
                rad_atoms = [atoms[j] for j in rad_idxs]
                rad_latex = _atoms_to_math_latex(rad_atoms)
                rx0 = min(a.x0, *(s.x0 for s in rad_atoms))
                ry0 = min(a.y0, by, *(s.y0 for s in rad_atoms))
                rx1 = max(a.x1, bx1, *(s.x1 for s in rad_atoms))
                ry1 = max(a.y1, *(s.y1 for s in rad_atoms))
                base_mid = sorted(s.mid_y for s in rad_atoms)[len(rad_atoms) // 2]
                base_sz = max(s.size for s in rad_atoms)
                nodes.append(_Atom(
                    kind="sqrt", x0=rx0, y0=ry0, x1=rx1, y1=ry1,
                    mid_y=base_mid, size=base_sz, latex=r"\sqrt{" + rad_latex + "}",
                ))

    # 2. Horizontal fraction bars (numerator above, denominator below)
    for bi, (bx0, by, bx1) in enumerate(bars):
        if bi in used_bars:
            continue
        bw = bx1 - bx0
        if bw > 260.0:
            continue
        num_idxs = [
            j for j, s in enumerate(atoms)
            if j not in consumed
            and bx0 - 3.5 <= 0.5 * (s.x0 + s.x1) <= bx1 + 3.5
            and s.x0 >= bx0 - 8.0 and s.x1 <= bx1 + 8.0
            and s.mid_y < by and (by - s.y1) <= 7.0 and (by - s.y0) <= 22.0
        ]
        den_idxs = [
            j for j, s in enumerate(atoms)
            if j not in consumed
            and bx0 - 3.5 <= 0.5 * (s.x0 + s.x1) <= bx1 + 3.5
            and s.x0 >= bx0 - 8.0 and s.x1 <= bx1 + 8.0
            and s.mid_y > by and (s.y0 - by) <= 7.0 and (s.y1 - by) <= 22.0
        ]
        if not num_idxs or not den_idxs:
            continue
        num_atoms = [atoms[j] for j in num_idxs]
        den_atoms = [atoms[j] for j in den_idxs]
        # Reject shaded-heading borders / prose boxes
        if _looks_like_prose_phrase(num_atoms) or _looks_like_prose_phrase(den_atoms):
            continue
        # Ensure tight hugging of numerator and denominator to the bar
        if by - max(s.y1 for s in num_atoms) > 5.5 or min(s.y0 for s in den_atoms) - by > 5.5:
            continue
        used_bars.add(bi)
        consumed.update(num_idxs)
        consumed.update(den_idxs)
        num_latex = _atoms_to_math_latex(num_atoms)
        den_latex = _atoms_to_math_latex(den_atoms)
        all_f = num_atoms + den_atoms
        fx0 = min(bx0, *(s.x0 for s in all_f))
        fy0 = min(s.y0 for s in all_f)
        fx1 = max(bx1, *(s.x1 for s in all_f))
        fy1 = max(s.y1 for s in all_f)
        frac_latex = r"\frac{" + num_latex + "}{" + den_latex + "}"
        # Absorb matching tall CMEX delimiters (e.g. \left(\frac{f(x)}{g(x)}\right)')
        left_d = next(
            (j for j, s in enumerate(atoms)
             if j not in consumed and s.is_big_delim and s.text.strip() in ("(", "[", "{")
             and -2.0 <= fx0 - s.x1 <= 12.0 and s.y0 <= fy1 + 4.0 and s.y1 >= fy0 - 4.0),
            None,
        )
        right_d = next(
            (j for j, s in enumerate(atoms)
             if j not in consumed and s.is_big_delim and s.text.strip() in (")", "]", "}")
             and -2.0 <= s.x0 - fx1 <= 12.0 and s.y0 <= fy1 + 4.0 and s.y1 >= fy0 - 4.0),
            None,
        )
        primes = 0
        sup_l = ""
        if left_d is not None and right_d is not None:
            ld, rd = atoms[left_d], atoms[right_d]
            consumed.add(left_d)
            consumed.add(right_d)
            fx0 = min(fx0, ld.x0)
            fy0 = min(fy0, ld.y0, rd.y0)
            fx1 = max(fx1, rd.x1)
            fy1 = max(fy1, ld.y1, rd.y1)
            l_tok = _escape_token_to_latex(ld.text, is_cmex=True)
            r_tok = _escape_token_to_latex(rd.text, is_cmex=True)
            frac_latex = f"{l_tok}{frac_latex}{r_tok}"
            # Check for prime or superscript immediately after the closing big delimiter
            for j, s in enumerate(atoms):
                if j in consumed:
                    continue
                if -1.0 <= s.x0 - rd.x1 <= 9.0 and fy0 - 6.0 <= s.y0 <= by:
                    st = s.text.strip()
                    if st and all(ch in ("′", "″") for ch in st):
                        consumed.add(j)
                        primes += sum(2 if ch == "″" else 1 for ch in st)
                        fx1 = max(fx1, s.x1)
                    elif s.size <= max(x.size for x in all_f) * 0.85 and re.fullmatch(r"[A-Za-z0-9+\-]+", st):
                        consumed.add(j)
                        sup_l = st
                        fx1 = max(fx1, s.x1)
        nodes.append(_Atom(
            kind="frac",
            x0=fx0, y0=fy0, x1=fx1, y1=fy1,
            mid_y=by,
            size=max(s.size for s in all_f),
            latex=frac_latex,
            primes=primes,
            sup_latex=sup_l,
        ))

    # 3. Overbars (\overline{A}) — short thin bar directly above a math/variable atom
    for bi, (bx0, by, bx1) in enumerate(bars):
        if bi in used_bars or (bx1 - bx0) > 36.0:
            continue
        under_idxs = [
            j for j, s in enumerate(atoms)
            if j not in consumed
            and 0.0 <= s.y0 - by <= 3.5
            and (min(s.x1, bx1) - max(s.x0, bx0)) >= 0.55 * min(s.x1 - s.x0, bx1 - bx0)
            and (s.is_math_font or s.is_italic or len(s.text.strip()) <= 2)
        ]
        if not under_idxs:
            continue
        # Reject if there is text sitting immediately above this bar (then it was an underline!)
        above_any = any(
            j not in consumed and j not in under_idxs
            and 0.0 <= by - s.y1 <= 4.0
            and (min(s.x1, bx1) - max(s.x0, bx0)) > 0
            for j, s in enumerate(atoms)
        )
        if above_any:
            continue
        used_bars.add(bi)
        consumed.update(under_idxs)
        u_atoms = [atoms[j] for j in under_idxs]
        inner = _atoms_to_math_latex(u_atoms)
        nodes.append(_Atom(
            kind="overline",
            x0=min(bx0, *(s.x0 for s in u_atoms)),
            y0=by,
            x1=max(bx1, *(s.x1 for s in u_atoms)),
            y1=max(s.y1 for s in u_atoms),
            mid_y=sorted(s.mid_y for s in u_atoms)[len(u_atoms) // 2],
            size=max(s.size for s in u_atoms),
            latex=r"\overline{" + inner + "}",
        ))

    # 4. Merge adjacent bare integrals (∫ ∫ -> \iint) and attach big-operator limits
    op_idxs = [j for j, a in enumerate(atoms) if j not in consumed and a.text.strip() in BIG_OPERATORS]
    op_idxs.sort(key=lambda j: (round(atoms[j].y0 / 4.0), atoms[j].x0))
    for idx in op_idxs:
        if idx in consumed:
            continue
        op = atoms[idx]
        sym = op.text.strip()
        # Check immediately adjacent second integral for \iint
        partner = None
        if sym == "∫":
            for j in op_idxs:
                if j != idx and j not in consumed and atoms[j].text.strip() == "∫":
                    if abs(atoms[j].y0 - op.y0) <= 3.0 and 0.0 < atoms[j].x0 - op.x0 <= 14.0:
                        partner = j
                        break
        if partner is not None:
            p_atom = atoms[partner]
            consumed.add(idx)
            consumed.add(partner)
            nodes.append(_Atom(
                kind="bigop",
                x0=min(op.x0, p_atom.x0), y0=min(op.y0, p_atom.y0),
                x1=max(op.x1, p_atom.x1), y1=max(op.y1, p_atom.y1),
                mid_y=op.mid_y + 2.0,
                size=op.size,
                latex=r"\iint",
            ))
            continue

        # Collect upper and lower limit clusters (smaller spans directly above/below or upper/lower-right)
        def _collect_limit(is_upper: bool) -> tuple[list[int], str]:
            seeds = []
            for j, s in enumerate(atoms):
                if j == idx or j in consumed or s.size > op.size * 0.88:
                    continue
                if not (op.x0 - 8.0 <= s.x0 <= op.x1 + 16.0):
                    continue
                if is_upper:
                    if op.y0 - 14.0 <= s.y0 <= op.y0 + 3.0 and s.y1 <= op.y1 + 2.0:
                        seeds.append(j)
                else:
                    if op.y1 - 2.0 <= s.y0 <= op.y1 + 14.0:
                        seeds.append(j)
            if not seeds:
                return [], ""
            seeds.sort(key=lambda j: atoms[j].x0)
            cluster = [seeds[0]]
            ref_y = atoms[seeds[0]].mid_y
            cur_x1 = atoms[seeds[0]].x1
            # Expand horizontally along the limit row
            cands = sorted(
                (j for j in range(len(atoms)) if j not in consumed and j != idx and j not in cluster),
                key=lambda j: atoms[j].x0,
            )
            for j in cands:
                s = atoms[j]
                if s.size <= op.size * 0.88 and abs(s.mid_y - ref_y) <= 3.2 and -1.5 <= s.x0 - cur_x1 <= 5.5:
                    cluster.append(j)
                    cur_x1 = max(cur_x1, s.x1)
            return cluster, _atoms_to_math_latex([atoms[j] for j in cluster])

        up_idxs, up_latex = _collect_limit(True)
        lo_idxs, lo_latex = _collect_limit(False)
        consumed.add(idx)
        consumed.update(up_idxs)
        consumed.update(lo_idxs)
        all_o = [op] + [atoms[j] for j in up_idxs + lo_idxs]
        op_cmd = _BIG_OP_LATEX.get(sym, r"\int")
        if lo_latex:
            op_cmd += "_{" + lo_latex + "}"
        if up_latex:
            op_cmd += "^{" + up_latex + "}"
        # Center alignment vertically with the adjacent integrand/equation baseline
        align_y = op.mid_y + (5.5 if sym == "∫" and op.is_cmex else 2.5)
        nodes.append(_Atom(
            kind="bigop",
            x0=min(s.x0 for s in all_o), y0=min(s.y0 for s in all_o),
            x1=max(s.x1 for s in all_o), y1=max(s.y1 for s in all_o),
            mid_y=align_y,
            size=op.size,
            latex=op_cmd,
        ))

    remaining = [a for j, a in enumerate(atoms) if j not in consumed]
    return remaining + nodes
