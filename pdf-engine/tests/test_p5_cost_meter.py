"""P5: every engine run reports what it really used.

The web app prices each run from the engine's meter: Gemini tokens from every
response's usage_metadata, and the container time (wall, CPU, which instance,
when it booted). These tests pin that the meter
  1. sums tokens per model, thinking included, and counts failed calls,
  2. reaches token usage recorded in worker threads and concurrent tasks,
  3. is a no-op outside a job and resets cleanly after one,
  4. rides the /audit response.
"""

from __future__ import annotations

import asyncio
from pathlib import Path
from types import SimpleNamespace

import app.main as engine_main
from app.metering import (
    current_meter,
    record_gemini_failure,
    record_gemini_usage,
    start_job_meter,
)
from app.schemas import AuditReport, AuditRequest, VeraPdfSummary


def _resp(prompt: int, out: int, thinking: int = 0, cached: int = 0) -> SimpleNamespace:
    return SimpleNamespace(
        usage_metadata=SimpleNamespace(
            prompt_token_count=prompt,
            candidates_token_count=out,
            thoughts_token_count=thinking,
            cached_content_token_count=cached,
        )
    )


def test_meter_sums_tokens_per_model_and_counts_failures() -> None:
    meter = start_job_meter("extract")
    try:
        record_gemini_usage("gemini-3.8-flash", _resp(1500, 2200, thinking=800, cached=0))
        record_gemini_usage("gemini-3.8-flash", _resp(1400, 1900, thinking=600, cached=300))
        record_gemini_usage("gemini-3.8-pro", _resp(1000, 500))
        record_gemini_failure("gemini-3.8-flash")
        # A response without usage metadata is ignored, not a crash.
        record_gemini_usage("gemini-3.8-flash", SimpleNamespace(usage_metadata=None))
        snap = meter.finish()
    finally:
        meter.close()

    rows = {row["model"]: row for row in snap["gemini"]}
    flash = rows["gemini-3.8-flash"]
    assert flash["calls"] == 2
    assert flash["errors"] == 1
    assert flash["input_tokens"] == 2900
    assert flash["output_tokens"] == 4100
    assert flash["thinking_tokens"] == 1400
    assert flash["cached_tokens"] == 300
    assert rows["gemini-3.8-pro"]["calls"] == 1

    assert snap["job"] == "extract"
    assert snap["wall_s"] >= 0
    assert snap["cpu_s"] >= 0
    assert snap["cpu_source"] in ("cgroup", "process")
    assert snap["ended_at"] >= snap["started_at"] >= snap["instance_started_at"] - 1
    assert snap["instance_id"]
    assert snap["peak_concurrency"] >= 1
    # finish() is idempotent: the callback and the response carry the same numbers.
    assert meter.finish() is snap


def test_meter_reaches_threads_and_concurrent_tasks() -> None:
    async def page(n: int) -> None:
        def _call() -> None:
            record_gemini_usage("gemini-3.8-flash", _resp(100 * n, 10 * n))

        await asyncio.to_thread(_call)

    async def job() -> dict:
        meter = start_job_meter("extract")
        try:
            await asyncio.gather(*[page(n) for n in range(1, 5)])
            return meter.finish()
        finally:
            meter.close()

    snap = asyncio.run(job())
    flash = snap["gemini"][0]
    assert flash["calls"] == 4
    assert flash["input_tokens"] == 100 * (1 + 2 + 3 + 4)
    assert flash["output_tokens"] == 10 * (1 + 2 + 3 + 4)


def test_meter_is_noop_outside_a_job_and_resets() -> None:
    assert current_meter() is None
    record_gemini_usage("gemini-3.8-flash", _resp(10, 10))  # no meter: nothing happens
    meter = start_job_meter("compile")
    assert current_meter() is meter
    meter.close()
    meter.close()  # closing twice is safe
    assert current_meter() is None


def test_audit_response_carries_the_meter(monkeypatch, tmp_path: Path) -> None:
    async def fake_download(url: str, dest: Path, max_bytes: int | None = None) -> None:
        dest.write_bytes(b"%PDF-1.7\n")

    async def fake_audit(path: Path, asset_upload_prefix_url: str | None = None) -> AuditReport:
        return AuditReport(
            page_count=1,
            file_size_bytes=9,
            sha256="0" * 64,
            verapdf=VeraPdfSummary(is_compliant=False, failed_checks=3),
        )

    monkeypatch.setattr(engine_main, "_download_to_file", fake_download)
    monkeypatch.setattr(engine_main, "audit_pdf_file", fake_audit)

    report = asyncio.run(
        engine_main.audit_endpoint(
            AuditRequest(document_id="doc-meter-test", source_url="http://x/source.pdf")
        )
    )
    assert report.meter is not None
    assert report.meter["job"] == "audit"
    assert report.meter["gemini"] == []
    assert "meter" in report.model_dump()
    assert current_meter() is None
