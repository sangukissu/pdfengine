"""
Per-job cost meter.

Every engine job (audit, preview, extract, compile) runs inside a JobMeter. The
meter records what the job actually used, so the web app can price each run:

* Gemini: every response's usage_metadata (prompt, output, thinking and cached
  tokens), summed per model, plus how many calls failed.
* Container time: wall seconds and CPU seconds for the job, and which container
  instance served it (its kernel boot id) with that instance's boot time, so the
  web app can charge the cold start and the idle tail before the instance sleeps.

The meter rides a ContextVar, so code deep inside extraction records tokens
without passing the meter around. asyncio tasks and asyncio.to_thread copy the
context, so pages extracted concurrently or in worker threads all land in the
meter of the request that started them.
"""

from __future__ import annotations

import contextvars
import os
import threading
import time
import uuid
from pathlib import Path
from typing import Any

_PROCESS_STARTED_AT = time.time()
_FALLBACK_INSTANCE_ID = f"proc-{uuid.uuid4().hex}"

_CURRENT_METER: contextvars.ContextVar["JobMeter | None"] = contextvars.ContextVar(
    "a11y_job_meter", default=None
)

_STATE_LOCK = threading.Lock()
_ACTIVE_JOBS = 0
_JOBS_SERVED = 0


def _read_text(path: str) -> str | None:
    try:
        return Path(path).read_text(encoding="utf-8").strip()
    except OSError:
        return None


def instance_id() -> str:
    """The kernel boot id: one value per container boot (each instance is its own VM)."""
    return _read_text("/proc/sys/kernel/random/boot_id") or _FALLBACK_INSTANCE_ID


def instance_started_at() -> float:
    """
    Epoch seconds when this container started: when its PID 1 started, which
    holds whether the instance has its own kernel or shares one. Falls back to
    when this Python process started.
    """
    uptime_raw = _read_text("/proc/uptime")
    stat_raw = _read_text("/proc/1/stat")
    if uptime_raw and stat_raw:
        try:
            uptime_s = float(uptime_raw.split()[0])
            # Field 22 (starttime) comes after the parenthesised command name.
            after_comm = stat_raw.rsplit(")", 1)[1].split()
            start_ticks = int(after_comm[19])
            hz = os.sysconf("SC_CLK_TCK") if hasattr(os, "sysconf") else 100
            pid1_age_s = uptime_s - start_ticks / float(hz or 100)
            if 0 <= pid1_age_s <= uptime_s + 1:
                return time.time() - pid1_age_s
        except (ValueError, IndexError, OSError):
            pass
    return _PROCESS_STARTED_AT


def cpu_seconds() -> tuple[float, str]:
    """
    CPU seconds used so far by the whole container (cgroup v2, then v1), which
    includes Typst, veraPDF and every other process. Falls back to this
    process and its waited-for children.
    """
    stat = _read_text("/sys/fs/cgroup/cpu.stat")
    if stat:
        for line in stat.splitlines():
            parts = line.split()
            if len(parts) == 2 and parts[0] == "usage_usec":
                try:
                    return int(parts[1]) / 1_000_000.0, "cgroup"
                except ValueError:
                    break
    usage_ns = _read_text("/sys/fs/cgroup/cpuacct/cpuacct.usage")
    if usage_ns:
        try:
            return int(usage_ns) / 1_000_000_000.0, "cgroup"
        except ValueError:
            pass
    t = os.times()
    return t.user + t.system + t.children_user + t.children_system, "process"


def _token(value: Any) -> int:
    try:
        return max(0, int(value or 0))
    except (TypeError, ValueError):
        return 0


class JobMeter:
    def __init__(self, job: str) -> None:
        global _ACTIVE_JOBS, _JOBS_SERVED
        self.job = job
        self._lock = threading.Lock()
        self._gemini: dict[str, dict[str, int]] = {}
        self._finished: dict[str, Any] | None = None
        self._ctx_token: contextvars.Token[JobMeter | None] | None = None
        self._closed = False

        with _STATE_LOCK:
            self.cold_start = _JOBS_SERVED == 0
            _JOBS_SERVED += 1
            _ACTIVE_JOBS += 1
            self.peak_concurrency = _ACTIVE_JOBS

        self.instance_id = instance_id()
        self.instance_started_at = instance_started_at()
        self.started_at = time.time()
        self._started_perf = time.perf_counter()
        self._started_cpu, self.cpu_source = cpu_seconds()

    # Gemini ---------------------------------------------------------------
    def record_gemini(self, model: str, usage: Any) -> None:
        entry_key = model or "unknown"
        prompt = _token(getattr(usage, "prompt_token_count", 0))
        output = _token(getattr(usage, "candidates_token_count", 0))
        thinking = _token(getattr(usage, "thoughts_token_count", 0))
        cached = _token(getattr(usage, "cached_content_token_count", 0))
        tool_prompt = _token(getattr(usage, "tool_use_prompt_token_count", 0))
        with self._lock:
            row = self._gemini.setdefault(
                entry_key,
                {"calls": 0, "errors": 0, "input_tokens": 0, "output_tokens": 0,
                 "thinking_tokens": 0, "cached_tokens": 0},
            )
            row["calls"] += 1
            row["input_tokens"] += prompt + tool_prompt
            row["output_tokens"] += output
            row["thinking_tokens"] += thinking
            row["cached_tokens"] += cached

    def record_gemini_error(self, model: str) -> None:
        entry_key = model or "unknown"
        with self._lock:
            row = self._gemini.setdefault(
                entry_key,
                {"calls": 0, "errors": 0, "input_tokens": 0, "output_tokens": 0,
                 "thinking_tokens": 0, "cached_tokens": 0},
            )
            row["errors"] += 1

    def note_concurrency(self) -> None:
        with _STATE_LOCK:
            self.peak_concurrency = max(self.peak_concurrency, _ACTIVE_JOBS)

    # Lifecycle ------------------------------------------------------------
    def finish(self) -> dict[str, Any]:
        """Stops the clocks (once) and returns the meter as a JSON-safe dict."""
        if self._finished is not None:
            return self._finished
        self.note_concurrency()
        wall_s = time.perf_counter() - self._started_perf
        cpu_now, _ = cpu_seconds()
        with self._lock:
            gemini = [
                {"model": model, **counts}
                for model, counts in sorted(self._gemini.items())
            ]
        self._finished = {
            "job": self.job,
            "instance_id": self.instance_id,
            "instance_started_at": round(self.instance_started_at, 3),
            "started_at": round(self.started_at, 3),
            "ended_at": round(self.started_at + wall_s, 3),
            "wall_s": round(wall_s, 3),
            "cpu_s": round(max(0.0, cpu_now - self._started_cpu), 3),
            "cpu_source": self.cpu_source,
            "cold_start": self.cold_start,
            "peak_concurrency": self.peak_concurrency,
            "gemini": gemini,
        }
        return self._finished

    def close(self) -> None:
        global _ACTIVE_JOBS
        if self._closed:
            return
        self._closed = True
        if self._finished is None:
            self.finish()
        with _STATE_LOCK:
            _ACTIVE_JOBS = max(0, _ACTIVE_JOBS - 1)
        if self._ctx_token is not None:
            try:
                _CURRENT_METER.reset(self._ctx_token)
            except ValueError:
                # Reset from a different context (e.g. a copied task): clear instead.
                _CURRENT_METER.set(None)
            self._ctx_token = None


def start_job_meter(job: str) -> JobMeter:
    """Starts a meter and makes it current for this request's context."""
    meter = JobMeter(job)
    meter._ctx_token = _CURRENT_METER.set(meter)
    return meter


def current_meter() -> JobMeter | None:
    return _CURRENT_METER.get()


def record_gemini_usage(model: str, response: Any) -> None:
    """Called after each Gemini response; a no-op outside a metered job."""
    meter = _CURRENT_METER.get()
    if meter is None:
        return
    usage = getattr(response, "usage_metadata", None)
    if usage is None:
        return
    meter.record_gemini(model, usage)


def record_gemini_failure(model: str) -> None:
    meter = _CURRENT_METER.get()
    if meter is not None:
        meter.record_gemini_error(model)
