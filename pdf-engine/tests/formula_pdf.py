"""Read the printed text of tagged Typst equations independently of their /Alt labels."""
from collections import Counter
import unicodedata

import pikepdf
import pymupdf


def formulas(node):
    if isinstance(node, pikepdf.Array):
        for child in node:
            yield from formulas(child)
    elif isinstance(node, pikepdf.Dictionary):
        if str(node.get("/S")) == "/Formula":
            yield node
        else:
            yield from formulas(node.get("/K"))


def formula_labels(node):
    for formula in formulas(node):
        yield str(formula.get("/Alt", ""))


def _tagged_stream(page):
    """Keep graphics state and text positioning. Select visible text by marked content ID."""
    stack = [None]
    stream = []
    for instruction in pikepdf.parse_content_stream(page):
        op = str(instruction.operator)
        if op == "BDC":
            props = instruction.operands[1]
            stack.append(props.get("/MCID", stack[-1]) if isinstance(props, pikepdf.Dictionary) else stack[-1])
        elif op == "BMC":
            stack.append(stack[-1])
        elif op == "EMC":
            stack.pop()
        text = op in {"Tj", "TJ", "'", '"'}
        stream.append((stack[-1] if text else None, text, instruction))
    return stream


def _tokens(text):
    # Typography and placement differ between PDF and MathML, notably upper/lower limits.
    text = unicodedata.normalize("NFKC", text).replace("−", "-")
    return Counter(c for c in text if c.isalnum() or c in "+-=<>∪∩∈∅")


def pdf_differences(path, labels, expected):
    """Inspect each formula in isolation in memory. Never rewrite the file being tested."""
    issues = []
    with pikepdf.open(path) as pdf, pymupdf.open(path) as rendered:
        nodes = list(formulas(pdf.Root.StructTreeRoot))
        if [str(n.get("/Alt", "")) for n in nodes] != labels:
            issues.append("PDF formula tags or descriptions differ from review order")
        pages = {p.objgen: i for i, p in enumerate(pdf.pages)}
        streams = {}
        for index, (node, text) in enumerate(zip(nodes, expected), 1):
            pg = node.get("/Pg")
            if pg is None or pg.objgen not in pages:
                issues.append(f"PDF formula {index} has no page")
                continue
            number = pages[pg.objgen]
            if number not in streams:
                streams[number] = _tagged_stream(pdf.pages[number])
            kids = node.get("/K")
            ids = {k for k in (kids if isinstance(kids, pikepdf.Array) else [kids]) if isinstance(k, int)}
            page = rendered[number]
            contents = page.get_contents()
            if len(contents) != 1 or not ids:
                issues.append(f"PDF formula {index} needs manual content readback")
                continue
            selected = [op for mcid, is_text, op in streams[number] if not is_text or mcid in ids]
            rendered.update_stream(contents[0], pikepdf.unparse_content_stream(selected))
            printed = page.get_text()
            if not printed.strip() or _tokens(printed) != _tokens(text):
                issues.append(f"PDF formula {index} visible symbols differ from review")
    return issues
