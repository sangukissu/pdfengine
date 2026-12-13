"""Exercise both engine handlers and the web editor schema with local storage."""
import argparse
import asyncio
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import pymupdf

ENGINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ENGINE))
from app import extractor, main
from app.config import settings
from app.schemas import CompileRequest, DocumentAST, ExtractRequest
from reading_order import verify_order

EDITOR = """
import fs from 'node:fs';
import { DocumentASTSchema, validateSlimAst } from './src/lib/a11y/ast-schema.ts';
const parsed = DocumentASTSchema.safeParse(JSON.parse(fs.readFileSync(process.argv[1], 'utf8')));
if (!parsed.success) {
  console.log(JSON.stringify({error:'schema', paths:parsed.error.issues.slice(0,5).map(i=>i.path)}));
} else {
  const result = validateSlimAst(parsed.data);
  if (result.ok) fs.writeFileSync(process.argv[2],result.serialized);
  console.log(JSON.stringify(result.ok ? {bytes:result.byteLength} : {error:result.code}));
}
"""


async def benchmark(source: Path, work: Path, *, recompile=False):
    work = work.resolve()
    work.mkdir(parents=True, exist_ok=recompile)
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    with pymupdf.open(source) as doc:
        pages = len(doc)
    report = dict(sha256=digest, pages=pages, status="extract")
    started = time.monotonic()

    def asset(key):
        path = (work / key).resolve()
        if work not in path.parents:
            raise ValueError("Invalid asset path")
        return path

    def key_of(url):
        return parse_qs(urlsplit(url).query)["subkey"][0]

    async def put(prefix_url, subkey, data, content_type):
        path = asset(subkey)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return True

    async def upload(url, data, content_type):
        await put(None, key_of(url), data, content_type)

    async def download(url, dest, *, max_bytes=None):
        path = source if url == "local:source" else asset(key_of(url))
        if max_bytes and path.stat().st_size > max_bytes:
            raise ValueError("Download exceeds engine limit")
        shutil.copyfile(path, dest)

    args = dict(document_id=digest[:16], source_url="local:source", filename=source.name,
                page_range_start=1, page_range_end=pages, asset_upload_prefix_url="local:store")
    try:
        with (patch.object(main, "_download_to_file", download),
              patch.object(main, "_upload_bytes", upload),
              patch.object(extractor, "_upload_asset", put)):
            if not recompile:
                response = await main.extract_endpoint(ExtractRequest(**args))
                report.update(recall=response.word_recall_min, figures=response.figures_extracted)
            report["status"] = "editor"
            editor = subprocess.run(
                ["node", "--experimental-strip-types", "--input-type=module", "-e", EDITOR,
                 str(asset("ast.json")), str(asset("reviewed.json"))],
                cwd=ENGINE.parent / "web", capture_output=True, text=True, check=True,
            )
            report["editor"] = json.loads(editor.stdout)
            if asset("ast.json").stat().st_size > main._MAX_AST_DOWNLOAD_BYTES:
                report["editor"]["error"] = "AST_TOO_LARGE"
            if "error" not in report["editor"]:
                original = DocumentAST.model_validate_json(asset("ast.json").read_bytes())
                reviewed = DocumentAST.model_validate_json(asset("reviewed.json").read_bytes())
                if original != reviewed:
                    raise ValueError("Editor serialization changed the document")
                if not reviewed.blocks:
                    raise ValueError("Empty editor document")
                report["flagged_pages"] = reviewed.flagged_pages
                report["status"] = "compile"
                compiled = await main.compile_endpoint(CompileRequest(
                    **args, source_sha256=digest, asset_read_prefix_url="local:store",
                    ast_read_url="local:store?subkey=reviewed.json",
                ))
                report.update(status="complete", verified=compiled.verified_zero_errors,
                              failed_checks=compiled.verapdf_after.failed_checks,
                              delivery=compiled.delivery_audit.model_dump() if compiled.delivery_audit else None)
                if compiled.verified_zero_errors:
                    report["order"] = verify_order(work)
    except Exception as ex:
        report["error"] = type(ex).__name__
        raise
    finally:
        report["seconds"] = round(time.monotonic() - started, 2)
        asset("report.json").write_text(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("sources", nargs="+", type=Path)
    opts = parser.parse_args()
    settings.GEMINI_API_KEY = ""
    settings.ENVIRONMENT = "development"
    failed = False
    for idx, path in enumerate(opts.sources):
        try:
            result = asyncio.run(benchmark(path, opts.output / str(idx)))
        except Exception as exc:
            print(idx, type(exc).__name__, file=sys.stderr)
            failed = True
            continue
        print(json.dumps(result), flush=True)
        failed |= not result.get("verified", False) or any(
            row["inversions"] or row.get("untagged_pages") or not row["comparable"]
            for row in result.get("order", {}).values()
        )
    sys.exit(int(failed))
