"""Replay previously captured public development responses locally. No Gemini client or credentials."""
import argparse
import asyncio
from collections import Counter
import hashlib
import json
from pathlib import Path
from unittest.mock import patch

from run_full_document import ENGINE, benchmark, extractor, settings


async def replay(case, saved, output):
    source = ENGINE.parent / "launch-inputs/development" / (case["id"] + ".pdf")
    original = json.loads((saved / "report.json").read_bytes())
    if not (hashlib.sha256(source.read_bytes()).hexdigest() == original["sha256"] == case["sha256"]):
        raise ValueError("Source digest mismatch")
    reads = Counter()

    async def recorded(client, model, pnum, *args, **kwargs):
        path = saved / f"raw{pnum}-{reads[pnum]}.json"
        if not path.is_file():
            print(f"{case['id']} page {pnum} has no further recorded response")
            raise ValueError("No recorded response for this retry")
        reads[pnum] += 1
        return extractor.RawPageExtraction.model_validate_json(path.read_bytes())

    with (patch.object(settings, "GEMINI_API_KEY", "offline-replay"),
          patch.object(settings, "ENVIRONMENT", "production"),
          patch.object(extractor.genai, "Client", return_value=object()),
          patch.object(extractor, "_extract_page_with_gemini", recorded)):
        report = await benchmark(source, output)
    print(case["id"], dict(reads), report["verified"], report["flagged_pages"], flush=True)


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runs", type=Path)
    parser.add_argument("output", type=Path, help="New output directory")
    parser.add_argument("--candidate", action="store_true", help="Also run all offline development cases")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    cases = json.loads((ENGINE.parent / "docs/launch/acceptance.json").read_bytes())
    for case in cases:
        if case["stage"] != "development":
            continue
        if args.candidate and not case["live"]:
            source = ENGINE.parent / "launch-inputs/development" / (case["id"] + ".pdf")
            if hashlib.sha256(source.read_bytes()).hexdigest() != case["sha256"]:
                raise ValueError("Offline source digest mismatch")
            with (patch.object(settings, "GEMINI_API_KEY", ""),
                  patch.object(settings, "ENVIRONMENT", "development")):
                await benchmark(source, args.output / "offline" / case["id"])
        saved = args.runs / ("live" if case["live"] else "followup") / case["id"]
        if case["live"] or saved.exists():
            parent = args.output / "replay" if args.candidate else args.output
            await replay(case, saved, parent / case["id"])


if __name__ == "__main__":
    asyncio.run(main())
