"""Run the frozen final tasks locally, with paid extraction disabled."""
import argparse
import asyncio
from hashlib import sha256
import json
from pathlib import Path
import sys
import traceback

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "pdf-engine/tests"))
from run_full_document import benchmark, settings
import pymupdf


def sources():
    manifest = (HERE / "acceptance.json").read_bytes().replace(b"\r\n", b"\n")
    if sha256(manifest).hexdigest() != "3d58c553de4c4e14f4147d28ae151ffa51d771948ce5804bf80795575bc25010":
        raise ValueError("Frozen manifest changed")
    for item in json.loads(manifest):
        if item["stage"] != "final":
            continue
        path = ROOT / "launch-inputs/final" / (item["id"] + ".pdf")
        with pymupdf.open(path) as pdf:
            if len(pdf) != item["pages"] or sha256(path.read_bytes()).hexdigest() != item["sha256"]:
                raise ValueError(f"Source changed: {path.name}")
        yield path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    out = parser.parse_args().destination
    settings.GEMINI_API_KEY = ""
    settings.ENVIRONMENT = "development"
    paths = list(sources())
    out.mkdir(parents=True, exist_ok=False)
    failed = False
    for path in paths:
        try:
            result = asyncio.run(benchmark(path, out / "offline" / path.stem))
            print(path.stem, result["status"], result.get("verified"), result.get("editor"), flush=True)
            failed |= not result.get("verified") or any(
                row["inversions"] or row.get("untagged_pages") or not row["comparable"]
                for row in result.get("order", {}).values()
            )
        except Exception:
            traceback.print_exc()
            failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
