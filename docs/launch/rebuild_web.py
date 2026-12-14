"""Recompile web exports from the reviewed development structures without any model calls."""
import argparse
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "pdf-engine"))
from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.schemas import DocumentAST, FormFieldBlock


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.destination.resolve():
        parser.error("Choose a separate output directory to preserve the baseline")
    for case in json.loads((HERE / "acceptance.json").read_bytes()):
        if case["stage"] != "development" or case["id"] == "I4":
            continue
        code = case["id"]
        mode = "replay" if (args.source / "replay" / code / "reviewed.json").is_file() else "offline"
        folder = args.source / mode / code
        ast = DocumentAST.model_validate_json((folder / "reviewed.json").read_bytes())
        figures = {p.stem: p for p in (folder / "figures").glob("*") if p.is_file()}
        page, snippet = compile_wcag_html(ast, figure_local_paths=figures)
        files = {"accessible": page, "canvas-snippet": snippet}
        if ast.document_mode == "web_form" or any(isinstance(b, FormFieldBlock) for b in ast.blocks):
            files["web-form"] = compile_accessible_web_form(ast, figure_local_paths=figures)
        dest = args.destination / mode / code / "outputs/v1"
        dest.mkdir(parents=True, exist_ok=True)
        for name, source in files.items():
            (dest / f"{name}.html").write_text(source, encoding="utf-8")


if __name__ == "__main__":
    main()
