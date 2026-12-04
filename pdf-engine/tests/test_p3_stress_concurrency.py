"""Layer 3 stress, concurrency & fault-injection tests for pdf-engine.

Covers:
  1. 56 MB chunked upload rejected mid-stream with HTTP 413 (`MAX_PDF_DOWNLOAD_BYTES` = 55 MiB)
  2. Per-container `asyncio.Semaphore(2)` heavy-job concurrency cap under burst load
  3. Gemini HTTP 429 exponential backoff retry recovering with 0 dropped pages
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import pytest
from fastapi import HTTPException

from app import extractor, main
from app.config import settings
from app.schemas import CompileRequest, CompileResponse, DocumentAST, HeadingBlock, ParagraphBlock, TextRun, VeraPdfSummary


def _run(coro):
    return asyncio.run(coro)


def test_layer3_56mb_chunked_upload_rejected_mid_stream_413(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert settings.MAX_PDF_DOWNLOAD_BYTES == 55 * 1024 * 1024
    chunks_yielded = 0

    class _Chunked56MbClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> "_Chunked56MbClient":
            return self

        async def __aexit__(self, *args: Any) -> None:
            return None

        def stream(self, method: str, url: str) -> Any:
            class _Resp:
                headers: dict[str, str] = {}  # Chunked transfer: no Content-Length header

                async def __aenter__(self) -> "_Resp":
                    return self

                async def __aexit__(self, *args: Any) -> None:
                    return None

                def raise_for_status(self) -> None:
                    return None

                async def aiter_bytes(self, chunk_size: int = 65536):
                    nonlocal chunks_yielded
                    one_mb = b"P" * (1024 * 1024)
                    for i in range(60):
                        chunks_yielded = i + 1
                        yield one_mb

            return _Resp()

    monkeypatch.setattr(main.httpx, "AsyncClient", _Chunked56MbClient)
    dest = tmp_path / "chunked_56mb.pdf"
    with pytest.raises(HTTPException) as exc:
        _run(main._download_to_file("https://example.test/56mb.pdf", dest))

    assert exc.value.status_code == 413
    assert chunks_yielded == 56, f"Must abort immediately on 56th MiB chunk, yielded {chunks_yielded}"
    assert not dest.exists(), "Partial file must be deleted on mid-stream 413 abort"


def test_layer3_heavy_job_semaphore_caps_concurrency_at_two(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    active = 0
    max_active = 0

    async def _fake_build(ast: DocumentAST, work_dir: Path, figure_local_paths: Any = None):
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        await asyncio.sleep(0.06)
        active -= 1
        pdf = work_dir / "accessible.pdf"
        pdf.write_bytes(b"%PDF-1.7\n%%EOF")
        vp = VeraPdfSummary(is_compliant=True, passed_rules=10, failed_rules_count=0, passed_checks=20, failed_checks=0)
        return pdf, vp, False, "a" * 64

    async def _fake_cert(**kwargs: Any) -> Path:
        p = Path(kwargs["work_dir"]) / "cert.pdf"
        p.write_bytes(b"%PDF-1.7\nCERT\n%%EOF")
        return p

    monkeypatch.setattr(main, "build_and_verify_zero_error_pdf", _fake_build)
    monkeypatch.setattr(main, "compile_compliance_certificate", _fake_cert)
    monkeypatch.setattr(main, "apply_pdf_ua1_postprocess", lambda p, l: None)

    async def _burst() -> list[CompileResponse]:
        # Re-bind a fresh Semaphore(2) inside this event loop
        monkeypatch.setattr(main, "_HEAVY_JOB_SEMAPHORE", asyncio.Semaphore(2))
        ast = DocumentAST(
            title="Concurrency Burst Test",
            lang="en",
            blocks=[
                HeadingBlock(id="h1", level=2, text="Intro"),
                ParagraphBlock(id="p1", runs=[TextRun(text="Body text.")]),
            ],
        )
        tasks = [
            main.compile_endpoint(CompileRequest(document_id=f"doc-sem-{i}", ast=ast))
            for i in range(6)
        ]
        return list(await asyncio.gather(*tasks))

    results = _run(_burst())
    assert len(results) == 6
    assert all(r.verified_zero_errors for r in results)
    assert max_active == 2, f"Expected max concurrent heavy jobs == 2, observed {max_active}"


def test_layer3_gemini_429_backoff_retry_recovers_zero_dropped_pages(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    attempts = 0
    slept: list[float] = []

    async def _fast_sleep(delay: float) -> None:
        slept.append(delay)

    monkeypatch.setattr(extractor.asyncio, "sleep", _fast_sleep)

    class _FlakyModels:
        def generate_content(self, **kwargs: Any) -> Any:
            nonlocal attempts
            attempts += 1
            if attempts <= 2:
                raise RuntimeError("429 RESOURCE_EXHAUSTED: rate limit exceeded")

            class _Resp:
                parsed = extractor.RawPageExtraction(
                    detected_title="Recovered Syllabus",
                    detected_lang="en",
                    blocks=[
                        extractor.RawPageBlock(
                            type="paragraph",
                            runs=[extractor.RawTextRun(text="Recovered cleanly after 429 backoff.")],
                        )
                    ],
                )
                text = ""

            return _Resp()

    class _FakeClient:
        models = _FlakyModels()

    res = _run(
        extractor._extract_page_with_gemini(
            _FakeClient(),
            "gemini-2.5-flash",
            1,
            b"\x89PNG\r\n\x1a\n",
            "Recovered cleanly after 429 backoff.",
            [],
        )
    )
    assert attempts == 3, f"Expected 2 retries on HTTP 429 before succeeding on attempt 3, got {attempts}"
    assert len(slept) == 2 and slept[1] > slept[0], f"Expected exponential backoff delays, got {slept}"
    assert len(res.blocks) == 1
    assert res.blocks[0].runs[0].text == "Recovered cleanly after 429 backoff."
