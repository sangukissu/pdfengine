"""Objective geometric descriptions for single-curve 2D vector function plots.

Inspects coordinate axes and a single traced curve inside a detected plot frame
and summarizes constant, linear, or curved behavior (sign relative to the
horizontal axis, crossings, monotonic intervals, and local extrema) purely from
PDF vector geometry. Declines multi-curve, non-function, or ambiguous drawings.
"""
from __future__ import annotations

import math
import pymupdf as fitz


def _color_name(color: tuple[float, ...] | None) -> str:
    if not color or len(color) < 3:
        return ""
    r, g, b = float(color[0]), float(color[1]), float(color[2])
    if max(r, g, b) - min(r, g, b) < 0.25:
        return ""
    if b > 0.6 and r < 0.35 and g < 0.45:
        return "blue"
    if r > 0.6 and g < 0.35 and b < 0.35:
        return "red"
    if g > 0.55 and r < 0.35 and b < 0.35:
        return "green"
    if r > 0.7 and g > 0.35 and b < 0.25:
        return "orange"
    if r > 0.45 and b > 0.45 and g < 0.35:
        return "purple"
    return ""


def _is_monochrome(color: tuple[float, ...] | None) -> bool:
    if color is None or len(color) == 0:
        return True
    if len(color) == 1:
        return True
    return max(color[:3]) - min(color[:3]) <= 0.15


def _rect_near_frame(r: fitz.Rect, frame: fitz.Rect, tol: float = 2.5) -> bool:
    return (
        r.x1 >= frame.x0 - tol
        and r.x0 <= frame.x1 + tol
        and r.y1 >= frame.y0 - tol
        and r.y0 <= frame.y1 + tol
    )


def _clip_segment(
    p0: tuple[float, float], p1: tuple[float, float], frame: fitz.Rect
) -> list[tuple[float, float]]:
    """Liang-Barsky segment clip to frame, preserving exact boundary entry/exit."""
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    t0, t1 = 0.0, 1.0
    for p, q in (
        (-dx, x0 - frame.x0),
        (dx, frame.x1 - x0),
        (-dy, y0 - frame.y0),
        (dy, frame.y1 - y0),
    ):
        if abs(p) < 1e-9:
            if q < 0:
                return []
        else:
            t = q / p
            if p < 0:
                if t > t1:
                    return []
                if t > t0:
                    t0 = t
            else:
                if t < t0:
                    return []
                if t < t1:
                    t1 = t
    if t0 > t1:
        return []
    return [(x0 + t0 * dx, y0 + t0 * dy), (x0 + t1 * dx, y0 + t1 * dy)]


def _extract_curve_points(drawing: dict, frame: fitz.Rect) -> list[tuple[float, float]]:
    raw_segments: list[tuple[tuple[float, float], tuple[float, float]]] = []
    for item in drawing.get("items") or []:
        op = item[0]
        if op == "l":
            raw_segments.append(((item[1].x, item[1].y), (item[2].x, item[2].y)))
        elif op == "c":
            # Sample cubic Bezier at 4 steps for accurate monotonicity and extrema
            p0, p1, p2, p3 = item[1], item[2], item[3], item[4]
            prev = (p0.x, p0.y)
            for k in range(1, 5):
                t = k / 4.0
                mt = 1.0 - t
                x = mt**3 * p0.x + 3 * mt**2 * t * p1.x + 3 * mt * t**2 * p2.x + t**3 * p3.x
                y = mt**3 * p0.y + 3 * mt**2 * t * p1.y + 3 * mt * t**2 * p2.y + t**3 * p3.y
                raw_segments.append((prev, (x, y)))
                prev = (x, y)
    pts: list[tuple[float, float]] = []
    for a, b in raw_segments:
        clipped = _clip_segment(a, b, frame)
        for pt in clipped:
            if not pts or math.hypot(pt[0] - pts[-1][0], pt[1] - pts[-1][1]) > 0.15:
                pts.append(pt)
    return pts


def _u_pos(u: float) -> str:
    if abs(u) <= 0.09:
        return "on the vertical axis"
    if u < -0.62:
        return "near the left side"
    if u < -0.09:
        return "left of the vertical axis"
    if u > 0.62:
        return "near the right side"
    return "right of the vertical axis"


def _v_pos(v: float) -> str:
    if abs(v) <= 0.04:
        return "on the horizontal axis"
    return "above the horizontal axis" if v > 0 else "below the horizontal axis"


def _point_phrase(u: float, v: float) -> str:
    if abs(u) <= 0.09 and abs(v) <= 0.04:
        return "at the origin"
    return f"{_u_pos(u)} {_v_pos(v)}"


def describe_vector_plot(frame: fitz.Rect, drawings: list[dict]) -> str | None:
    """Return an objective geometric description of a single-curve coordinate plot, or None."""
    if frame.width < 30 or frame.height < 30:
        return None

    h_axes: list[float] = []
    v_axes: list[float] = []
    curves: list[tuple[tuple[float, ...] | None, list[tuple[float, float]]]] = []

    for d in drawings:
        r = d["rect"]
        if not _rect_near_frame(r, frame):
            continue
        items = d.get("items") or []
        if not items:
            continue
        col = d.get("color")
        lw = float(d.get("width") or 0.0)
        mono = _is_monochrome(col)

        if len(items) == 1 and items[0][0] == "l":
            is_h = r.height < 1.5 and r.width >= frame.width * 0.65
            is_v = r.width < 1.5 and r.height >= frame.height * 0.55
            on_h_border = is_h and (abs(r.y0 - frame.y0) <= 2.5 or abs(r.y0 - frame.y1) <= 2.5)
            on_v_border = is_v and (abs(r.x0 - frame.x0) <= 2.5 or abs(r.x0 - frame.x1) <= 2.5)
            if on_h_border or on_v_border:
                continue
            if mono and lw <= 0.9 and (is_h or is_v):
                if is_h and frame.y0 + 4 < r.y0 < frame.y1 - 4:
                    h_axes.append(0.5 * (r.y0 + r.y1))
                    continue
                if is_v and frame.x0 + 4 < r.x0 < frame.x1 - 4:
                    v_axes.append(0.5 * (r.x0 + r.x1))
                    continue

        # Candidate plotted curve (chromatic, thick, or multi-segment stroke inside frame)
        if d.get("type") == "f" and not d.get("color"):
            continue
        if not mono or lw >= 1.0 or len(items) >= 4:
            pts = _extract_curve_points(d, frame)
            if len(pts) >= 2:
                curves.append((col, pts))

    # Require unambiguous coordinate axes and exactly one plotted curve
    if len(h_axes) != 1 or len(v_axes) != 1 or len(curves) != 1:
        return None

    x_axis_y = h_axes[0]
    y_axis_x = v_axes[0]
    col, pts = curves[0]

    # Verify single-valued function of x (monotonic in x, spanning >= 50% of frame width)
    xs = [p[0] for p in pts]
    if max(xs) - min(xs) < frame.width * 0.48:
        return None
    inc = sum(1 for a, b in zip(xs, xs[1:]) if b >= a - 1.0)
    dec = sum(1 for a, b in zip(xs, xs[1:]) if b <= a + 1.0)
    n_steps = len(xs) - 1
    if max(inc, dec) < n_steps * 0.95:
        return None
    if dec > inc:
        pts = list(reversed(pts))

    hw = max(frame.width / 2.0, 1.0)
    hh = max(frame.height / 2.0, 1.0)
    uv = [((x - y_axis_x) / hw, (x_axis_y - y) / hh) for x, y in pts]
    # Deduplicate near-identical u values while keeping order
    cleaned: list[tuple[float, float]] = [uv[0]]
    for u, v in uv[1:]:
        if u > cleaned[-1][0] + 1e-4:
            cleaned.append((u, v))
    if len(cleaned) < 2:
        return None

    vs = [v for _, v in cleaned]
    v_min, v_max = min(vs), max(vs)
    v_span = v_max - v_min
    color_word = _color_name(col)
    curve_noun = f"{color_word} curve" if color_word else "curve"
    line_noun = f"{color_word} line" if color_word else "line"

    # 1. Constant horizontal line
    if v_span <= 0.03:
        level = _v_pos(0.5 * (v_min + v_max))
        return (
            f"Coordinate graph with horizontal and vertical axes showing a horizontal {line_noun} "
            f"at a constant level {level}."
        )

    # 2. Sloped straight line
    u0, v0 = cleaned[0]
    u1, v1 = cleaned[-1]
    if abs(u1 - u0) > 1e-4:
        slope = (v1 - v0) / (u1 - u0)
        intercept = v0 - slope * u0
        max_err = max(abs(v - (slope * u + intercept)) for u, v in cleaned)
        if max_err <= 0.03:
            direction = "rising steadily" if slope > 0 else "falling steadily"
            if abs(intercept) <= 0.05:
                cross = "passing through the origin"
            else:
                parts = [f"crossing the vertical axis {_v_pos(intercept)}"]
                if abs(slope) > 1e-4:
                    uz = -intercept / slope
                    if -1.0 <= uz <= 1.0:
                        parts.append(f"crossing the horizontal axis {_u_pos(uz)}")
                cross = " and ".join(parts)
            return (
                f"Coordinate graph with horizontal and vertical axes showing a straight {line_noun} "
                f"{direction} from left to right, {cross}."
            )

    # 3. General curved graph: find zero crossings and significant turning points
    zeros: list[float] = []
    for (ua, va), (ub, vb) in zip(cleaned, cleaned[1:]):
        if va * vb < 0:
            uz = ua - va * (ub - ua) / (vb - va)
            if not zeros or abs(uz - zeros[-1]) > 0.08:
                zeros.append(uz)
        elif abs(va) <= 0.008 and abs(vb) > 0.008:
            if not zeros or abs(ua - zeros[-1]) > 0.08:
                # Only count as crossing if sign differs across neighborhood
                pass

    # Smooth gently on dense polylines for turning-point stability
    if len(cleaned) >= 9:
        smoothed = [cleaned[0]]
        for i in range(1, len(cleaned) - 1):
            lo, hi = max(0, i - 1), min(len(cleaned), i + 2)
            smoothed.append((cleaned[i][0], sum(cleaned[k][1] for k in range(lo, hi)) / (hi - lo)))
        smoothed.append(cleaned[-1])
    else:
        smoothed = cleaned

    # Extract alternating prominent local extrema (minimum prominence = 0.025)
    prom_tol = 0.025
    extrema: list[tuple[str, float, float]] = []
    direction = 0  # +1 rising, -1 falling
    cand_u, cand_v = smoothed[0]
    for u, v in smoothed[1:]:
        if direction == 0:
            if v >= cand_v + prom_tol:
                direction = 1
                cand_u, cand_v = u, v
            elif v <= cand_v - prom_tol:
                direction = -1
                cand_u, cand_v = u, v
        elif direction == 1:
            if v > cand_v:
                cand_u, cand_v = u, v
            elif v <= cand_v - prom_tol:
                extrema.append(("max", cand_u, cand_v))
                direction = -1
                cand_u, cand_v = u, v
        else:
            if v < cand_v:
                cand_u, cand_v = u, v
            elif v >= cand_v + prom_tol:
                extrema.append(("min", cand_u, cand_v))
                direction = 1
                cand_u, cand_v = u, v

    start_desc = f"starts {_v_pos(cleaned[0][1])} on the left"
    segments: list[str] = [start_desc]
    prev_v = cleaned[0][1]
    for kind, eu, ev in extrema:
        verb = "rises to a local maximum" if kind == "max" else "decreases to a local minimum"
        if len(extrema) == 1:
            verb = "rises to a single maximum" if kind == "max" else "decreases to a single minimum"
        loc = _point_phrase(eu, ev)
        if abs(ev) <= 0.04 and kind == "min":
            loc = "touching the origin" if abs(eu) <= 0.09 else f"touching the horizontal axis {_u_pos(eu)}"
        elif abs(ev) <= 0.04 and kind == "max":
            loc = "touching the origin" if abs(eu) <= 0.09 else f"touching the horizontal axis {_u_pos(eu)}"
        segments.append(f"{verb} {loc}")
        prev_v = ev

    end_v = cleaned[-1][1]
    if abs(end_v) <= 0.04:
        if end_v > prev_v + 0.02:
            segments.append("then rises back to the horizontal axis on the right")
        elif end_v < prev_v - 0.02:
            segments.append("then falls back to the horizontal axis on the right")
        else:
            segments.append("ending on the horizontal axis on the right")
    elif end_v > prev_v + 0.02:
        segments.append(f"then rises {_v_pos(end_v)} on the right")
    elif end_v < prev_v - 0.02:
        segments.append(f"then falls {_v_pos(end_v)} on the right")
    else:
        segments.append(f"ending {_v_pos(end_v)} on the right")

    # Summarize horizontal-axis sign / crossings clearly
    if v_min >= -0.025:
        if v_min <= 0.03:
            sign_note = "The curve stays at or above the horizontal axis."
        else:
            sign_note = "The curve remains above the horizontal axis."
    elif v_max <= 0.025:
        if v_max >= -0.03:
            sign_note = "The curve stays at or below the horizontal axis."
        else:
            sign_note = "The curve remains below the horizontal axis."
    elif zeros:
        locs = ["at the origin" if abs(uz) <= 0.09 else _u_pos(uz) for uz in zeros]
        if len(locs) == 1:
            sign_note = f"It crosses the horizontal axis {locs[0]}."
        elif len(locs) == 2:
            sign_note = f"It crosses the horizontal axis twice: {locs[0]} and {locs[1]}."
        else:
            sign_note = (
                f"It crosses the horizontal axis {len(locs)} times: "
                + ", ".join(locs[:-1])
                + f", and {locs[-1]}."
            )
    else:
        sign_note = ""

    body = ", ".join(segments) + "."
    full = f"Coordinate graph with horizontal and vertical axes showing a {curve_noun} that {body}"
    return f"{full} {sign_note}".strip()
