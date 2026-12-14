"""Decode standard Knuth TeX Math Extension (OMX) font glyph slots safely.

Legacy Type 1 TeX math extension fonts (CMEX*, EUEX*) often omit /ToUnicode CMaps,
causing PDF text extractors to expose integral signs as 'Z'/'R', big unions as '[',
big intersections as '\\', and large delimiters as ASCII control characters.

Decoding is strictly gated on the span's own PDF font name so ordinary prose fonts
containing literal 'Z', 'R', '[', or '\\' are never modified.
"""
from __future__ import annotations

import re

# Strip 6-letter PDF subset prefix like "FMNLKN+CMEX10" -> "CMEX10"
_SUBSET_PREFIX_RE = re.compile(r"^[A-Z]{6}\+")
_TEX_EXT_FONT_RE = re.compile(r"^(?:CMEX|EUEX|LMMathExtension)\d*$", re.IGNORECASE)
_TEX_MATH_FONT_RE = re.compile(
    r"^(?:CMEX|CMSY|CMMI|MSAM|MSBM|EUEX|EUSM|EURM|EUBM|MTExtra|LMMath|"
    r"CambriaMath|STIXMath|STIXGeneral|TeXGyre.*Math)",
    re.IGNORECASE,
)

# Standard Knuth TeX OMX encoding table (cmex10.tfm / euex10.tfm).
# Only raw ASCII/control codepoints emitted when /ToUnicode is absent are mapped;
# already-decoded Unicode symbols (ord >= 0x80) pass through unchanged.
_OMX_MAP: dict[str, str] = {
    # Large delimiters
    "\x00": "(", "\x01": ")", "\x02": "[", "\x03": "]",
    "\x04": "⌊", "\x05": "⌋", "\x06": "⌈", "\x07": "⌉",
    "\x08": "{", "\x09": "}", "\x0a": "⟨", "\x0b": "⟩",
    "\x10": "(", "\x11": ")", "\x12": "(", "\x13": ")",
    "\x14": "[", "\x15": "]", "\x16": "⌊", "\x17": "⌋",
    "\x18": "⌈", "\x19": "⌉", "\x1a": "{", "\x1b": "}",
    "\x1c": "⟨", "\x1d": "⟩",
    "\x20": "(", "\x21": ")", "\x22": "[", "\x23": "]",
    "\x24": "⌊", "\x25": "⌋", "\x26": "⌈", "\x27": "⌉",
    "\x28": "{", "\x29": "}", "\x2a": "⟨", "\x2b": "⟩",
    "\x30": "(", "\x31": ")", "\x32": "[", "\x33": "]",
    "\x34": "⌊", "\x35": "⌋", "\x36": "⌈", "\x37": "⌉",
    "\x38": "{", "\x39": "}", "\x3a": "⟨", "\x3b": "⟩",
    "h": "[", "i": "]", "n": "{", "o": "}",
    # Big n-ary operators (text-style and display-style pairs)
    "F": "⨆", "G": "⨆",  # bigsqcup
    "H": "∮", "I": "∮",  # oint
    "J": "⨀", "K": "⨀",  # bigodot
    "L": "⨁", "M": "⨁",  # bigoplus
    "N": "⨂", "O": "⨂",  # bigotimes
    "P": "∑", "X": "∑",  # sum
    "Q": "∏", "Y": "∏",  # prod
    "R": "∫", "Z": "∫",  # int
    "S": "⋃", "[": "⋃",  # bigcup
    "T": "⋂", "\\": "⋂",  # bigcap
    "U": "⊎", "]": "⊎",  # biguplus
    "V": "⋁", "^": "⋁",  # bigvee
    "W": "⋀", "_": "⋀",  # bigwedge
    "`": "∐", "a": "∐",  # coprod
    # Extensible radical signs
    "p": "√", "q": "√", "r": "√", "s": "√", "t": "√",
}

BIG_OPERATORS: frozenset[str] = frozenset("∫∮∑∏⋃⋂⨆⨀⨁⨂⊎⋁⋀∐")


def base_font_name(font: str) -> str:
    """Return the PostScript base font name without its 6-letter subset prefix."""
    return _SUBSET_PREFIX_RE.sub("", (font or "").strip())


def is_tex_math_extension_font(font: str) -> bool:
    """True only for TeX math-extension fonts (CMEX*, EUEX*) using Knuth OMX slots."""
    return bool(_TEX_EXT_FONT_RE.match(base_font_name(font)))


def is_tex_math_font(font: str) -> bool:
    """True for dedicated math symbol/italic/extension fonts."""
    return bool(_TEX_MATH_FONT_RE.match(base_font_name(font)))


def decode_tex_span(font: str, text: str) -> str:
    """Decode OMX glyph bytes for CMEX/EUEX spans; leave all other fonts untouched."""
    if not text or not is_tex_math_extension_font(font):
        return text
    out: list[str] = []
    for ch in text:
        out.append(_OMX_MAP.get(ch, ch))
    return "".join(out)
