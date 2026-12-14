"""Run the same equation checks used by the container regression suite."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pdf-engine/tests"))
from equation_checks import check_equations, expressions, formula_labels  # noqa: E402,F401


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    blocks = json.loads((folder / "reviewed.json").read_bytes())["blocks"]
    errors = check_equations(folder, blocks, [1])
    if errors:
        raise SystemExit(errors)
    print(folder.name, len(list(expressions(blocks))), "descriptions in review order across PDF, HTML and Canvas")
