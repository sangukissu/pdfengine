"""Isolated HTTP burst for the CI container. All storage and callbacks stay on loopback."""
import asyncio
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading
import time
from urllib.parse import parse_qs, urlsplit

import httpx
import pymupdf

JOBS = 6
PAGES = 3
files = {}
events = {}


class LocalStore(BaseHTTPRequestHandler):
    def key(self):
        url = urlsplit(self.path)
        return url.path, parse_qs(url.query).get("subkey", ["source.pdf"])[0]

    def do_GET(self):
        data = files.get(self.key())
        if data is None:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_PUT(self):
        files[self.key()] = self.rfile.read(int(self.headers["Content-Length"]))
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        event = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if event["event"] != "progress":
            events.setdefault(event["document_id"], []).append(event)
        self.send_response(200)
        self.end_headers()

    def log_message(self, *args):
        pass


async def exercise(client, store, index):
    started = time.monotonic()
    identifier = f"batch{index}"
    key = f"/{identifier}"
    url = store + key
    with pymupdf.open() as doc:
        for n in range(PAGES):
            page = doc.new_page()
            for row in range(12):
                page.insert_text((48, 60 + row * 45),
                                 f"Section {n + 1} reading {row + 1}. Reference {identifier} item {row + 12}.")
        source = doc.tobytes()
    files[key, "source.pdf"] = source
    common = dict(document_id=identifier, source_url=url, callback_url=url,
                  asset_upload_prefix_url=url, page_range_start=1, page_range_end=PAGES)

    async def submit(stage, **extra):
        response = await client.post(f"/jobs/{stage}", json={**common, **extra})
        assert response.status_code == 202 and response.json()["accepted"]
        count = 1 if stage == "extract" else 2
        while len(events.get(identifier, [])) < count:
            await asyncio.sleep(0.1)
        result = events[identifier][count - 1]
        assert result["event"] == stage + "_complete", (identifier, stage, result.get("error"))
        return result

    extraction = await submit("extract")
    assert extraction["page_count"] == PAGES
    result = await submit("compile", ast_read_url=url + "?subkey=ast.json", asset_read_prefix_url=url,
                          source_sha256=hashlib.sha256(source).hexdigest())
    assert result["verified_zero_errors"] and result["verapdf_after"]["failed_checks"] == 0
    assert result["delivery_audit"]["pages_compared"] == PAGES
    assert not result["delivery_audit"]["findings"], result["delivery_audit"]
    for name in ("accessible.pdf", "accessible.html", "canvas-snippet.html", "bundle.zip"):
        assert files[key, "outputs/v1/" + name]
    pdf = files[key, "outputs/v1/accessible.pdf"]
    assert hashlib.sha256(pdf).hexdigest() == result["pdf_sha256"]
    with pymupdf.open(stream=pdf, filetype="pdf") as doc:
        text = "".join(page.get_text() for page in doc)
        assert identifier in text and all(f"batch{i}" not in text for i in range(JOBS) if i != index)
    return round(time.monotonic() - started, 2)


async def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalStore) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        store = f"http://127.0.0.1:{server.server_port}"
        try:
            async with httpx.AsyncClient(base_url="http://127.0.0.1:8080", timeout=30) as client:
                durations = await asyncio.wait_for(asyncio.gather(
                    *(exercise(client, store, i) for i in range(JOBS))
                ), timeout=180)
                assert len(events) == JOBS and all(len(group) == 2 for group in events.values())
                print("Container burst passed", dict(jobs=JOBS, pages=JOBS * PAGES, seconds=durations))
        finally:
            server.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
