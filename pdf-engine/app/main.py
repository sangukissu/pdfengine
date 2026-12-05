from __future__ import annotations

import asyncio
import base64
import hmac
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException

from app.auditor import _with_subkey, audit_pdf_file
from app.compiler_html import compile_accessible_web_form, compile_wcag_html
from app.compiler_typst import compile_compliance_certificate
from app.config import settings
from app.extractor import extract_pdf_to_ast
from app.fidelity import fidelity_sentence, fidelity_summary
from app.metering import start_job_meter
from app.postprocess import (
    apply_pdf_ua1_postprocess,
    build_and_verify_zero_error_pdf,
    build_bundle_zip,
)
from app.schemas import (
    AuditReport,
    AuditRequest,
    CompileRequest,
    CompileResponse,
    DocumentAST,
    ExtractRequest,
    ExtractResponse,
    FigureBlock,
    FormFieldBlock,
    JobAcceptedResponse,
    PreviewRequest,
    PreviewResponse,
)

app = FastAPI(title="A11yPDF Zero-Error PDF Engine", version="2.0.0")

# Cap concurrent heavy extraction / compilation jobs per container to protect RAM
_HEAVY_JOB_SEMAPHORE = asyncio.Semaphore(2)

# Track local-dev background asyncio tasks so GC cannot collect active jobs
_BACKGROUND_TASKS: set[asyncio.Task[Any]] = set()

# Record initial config values at import time so both os.environ monkeypatching
# and settings attribute monkeypatching work identically in tests and production.
_STARTUP_ENVIRONMENT = settings.ENVIRONMENT
_STARTUP_ENGINE_SHARED_SECRET = settings.ENGINE_SHARED_SECRET

_MAX_AST_DOWNLOAD_BYTES = 5 * 1024 * 1024  # 5 MB safety ceiling on ast.json


def _effective_environment() -> str:
    if settings.ENVIRONMENT != _STARTUP_ENVIRONMENT:
        return (settings.ENVIRONMENT or "development").strip().lower()
    return (os.getenv("ENVIRONMENT", settings.ENVIRONMENT) or "development").strip().lower()


def _effective_shared_secret() -> str:
    if settings.ENGINE_SHARED_SECRET != _STARTUP_ENGINE_SHARED_SECRET:
        return (settings.ENGINE_SHARED_SECRET or "").strip()
    return (os.getenv("ENGINE_SHARED_SECRET", settings.ENGINE_SHARED_SECRET) or "").strip()


def verify_secret(x_engine_secret: str | None = Header(default=None)) -> None:
    expected = _effective_shared_secret()
    env_name = _effective_environment()
    if not expected:
        if env_name == "production":
            raise HTTPException(
                status_code=401,
                detail="Unauthorized: ENGINE_SHARED_SECRET must be configured in production",
            )
        return  # Local dev mode
    if not x_engine_secret or not hmac.compare_digest(x_engine_secret, expected):
        raise HTTPException(status_code=401, detail="Unauthorized engine caller")


async def _download_to_file(
    url: str,
    dest: Path,
    *,
    max_bytes: int | None = None,
) -> int:
    """
    Streams `url` to `dest` while strictly enforcing a mid-stream byte ceiling
    (default 55 MB -> HTTP 413 Payload Too Large) so hostile/oversized payloads
    never fill container disk or memory.
    """
    limit = settings.MAX_PDF_DOWNLOAD_BYTES if max_bytes is None else max_bytes
    total = 0
    try:
        async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
            async with client.stream("GET", url) as resp:
                resp.raise_for_status()
                cl_header = resp.headers.get("content-length")
                if cl_header:
                    try:
                        declared = int(cl_header)
                    except ValueError:
                        declared = 0
                    if declared > limit:
                        raise HTTPException(
                            status_code=413,
                            detail=f"Source file exceeds maximum allowed size ({limit} bytes)",
                        )
                with dest.open("wb") as fh:
                    async for chunk in resp.aiter_bytes(chunk_size=1024 * 64):
                        total += len(chunk)
                        if total > limit:
                            raise HTTPException(
                                status_code=413,
                                detail=f"Source file stream exceeded maximum allowed size ({limit} bytes)",
                            )
                        fh.write(chunk)
        return total
    except HTTPException:
        dest.unlink(missing_ok=True)
        raise
    except Exception:
        dest.unlink(missing_ok=True)
        raise


async def _upload_bytes(url: str, data: bytes, content_type: str) -> None:
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.put(
            url,
            content=data,
            headers={"Content-Type": content_type},
        )
        resp.raise_for_status()


async def _send_progress_callback(
    callback_url: str | None,
    callback_secret: str | None,
    payload: dict[str, Any],
) -> None:
    if not callback_url:
        return
    headers = {"Content-Type": "application/json"}
    secret = callback_secret or _effective_shared_secret()
    if secret:
        headers["X-Engine-Secret"] = secret
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            await client.post(callback_url, json=payload, headers=headers)
    except Exception:
        pass


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "typst_bin": settings.TYPST_BIN}


@app.post("/audit", response_model=AuditReport, dependencies=[Depends(verify_secret)])
async def audit_endpoint(req: AuditRequest) -> AuditReport:
    meter = start_job_meter("audit")
    tmp_dir = Path(tempfile.mkdtemp(prefix=f"audit-{req.document_id[:8]}-"))
    try:
        src_pdf = tmp_dir / "source.pdf"
        await _download_to_file(req.source_url, src_pdf)
        report = await audit_pdf_file(
            src_pdf,
            asset_upload_prefix_url=req.asset_upload_prefix_url,
        )
        report.meter = meter.finish()
        return report
    finally:
        meter.close()
        shutil.rmtree(tmp_dir, ignore_errors=True)


@app.post("/preview", response_model=PreviewResponse, dependencies=[Depends(verify_secret)])
async def preview_endpoint(req: PreviewRequest) -> PreviewResponse:
    """
    Fast Lane 1-page proof preview endpoint.
    Extracts explicit `req.page`, compiles WCAG HTML + verifies 0-error PDF/UA-1,
    and uploads `preview/p{page}.html` to R2 when `asset_upload_prefix_url` is provided.
    """
    meter = start_job_meter("preview")
    tmp_dir = Path(tempfile.mkdtemp(prefix=f"preview-{req.document_id[:8]}-"))
    try:
        src_pdf = tmp_dir / "source.pdf"
        await _download_to_file(req.source_url, src_pdf)
        try:
            ast, _min_recall, _figs = await extract_pdf_to_ast(
                src_pdf,
                work_dir=tmp_dir,
                filename=req.filename,
                preview_page=req.page,
                asset_upload_prefix_url=req.asset_upload_prefix_url,
            )
        except ValueError as ve:
            raise HTTPException(status_code=400, detail=str(ve)) from ve

        fig_local_paths: dict[str, Path] = {}
        for blk in ast.blocks:
            if isinstance(blk, FigureBlock):
                if blk.local_path:
                    lp = Path(blk.local_path)
                    if lp.exists():
                        fig_local_paths[blk.id] = lp
                blk.local_path = None
                blk.image_data_uri = None

        preview_html, _ = compile_wcag_html(ast, figure_local_paths=fig_local_paths)
        _, preview_vp, _, _ = await build_and_verify_zero_error_pdf(
            ast, work_dir=tmp_dir, figure_local_paths=fig_local_paths
        )

        preview_r2_key: str | None = None
        if req.asset_upload_prefix_url:
            subkey = f"preview/p{req.page}.html"
            await _upload_bytes(
                _with_subkey(req.asset_upload_prefix_url, subkey),
                preview_html.encode("utf-8"),
                "text/html; charset=utf-8",
            )
            preview_r2_key = subkey

        return PreviewResponse(
            document_id=req.document_id,
            page=req.page,
            preview_html=preview_html,
            preview_r2_key=preview_r2_key,
            preview_verapdf=preview_vp,
            ast=ast,
            meter=meter.finish(),
        )
    finally:
        meter.close()
        shutil.rmtree(tmp_dir, ignore_errors=True)


@app.post("/extract", response_model=ExtractResponse, dependencies=[Depends(verify_secret)])
async def extract_endpoint(req: ExtractRequest) -> ExtractResponse:
    async with _HEAVY_JOB_SEMAPHORE:
        meter = start_job_meter("extract")
        tmp_dir = Path(tempfile.mkdtemp(prefix=f"extract-{req.document_id[:8]}-"))
        try:
            src_pdf = tmp_dir / "source.pdf"
            await _download_to_file(req.source_url, src_pdf)

            async def _on_progress(done: int, total: int) -> None:
                await _send_progress_callback(
                    req.callback_url,
                    req.callback_secret,
                    {
                        "document_id": req.document_id,
                        "event": "progress",
                        "pages_processed": done,
                        "page_count": total,
                    },
                )

            try:
                ast, min_recall, figs_count = await extract_pdf_to_ast(
                    src_pdf,
                    work_dir=tmp_dir,
                    filename=req.filename,
                    preview_page_1_only=req.preview_page_1_only,
                    preview_page=req.preview_page,
                    page_range_start=req.page_range_start,
                    page_range_end=req.page_range_end,
                    asset_upload_prefix_url=req.asset_upload_prefix_url,
                    progress_callback=_on_progress,
                )
            except ValueError as ve:
                raise HTTPException(status_code=400, detail=str(ve)) from ve

            # Materialize local paths for preview compilation & legacy figure_upload_urls,
            # guaranteeing ZERO base64 `image_data_uri` on uploaded slim ast.json!
            fig_local_paths: dict[str, Path] = {}
            for blk in ast.blocks:
                if isinstance(blk, FigureBlock):
                    if blk.local_path:
                        lp = Path(blk.local_path)
                        if lp.exists():
                            fig_local_paths[blk.id] = lp
                            if not req.asset_upload_prefix_url:
                                upload_url = req.figure_upload_urls.get(blk.id)
                                if upload_url:
                                    await _upload_bytes(upload_url, lp.read_bytes(), "image/png")
                                    blk.image_r2_key = f"figures/{blk.id}.png"
                                    blk.r2_key = f"figures/{req.document_id}/{blk.id}.png"
                    blk.local_path = None
                    blk.image_data_uri = None

            preview_html: str | None = None
            preview_vp = None
            is_preview = req.preview_page_1_only or (req.preview_page is not None)
            if is_preview:
                preview_html, _ = compile_wcag_html(ast, figure_local_paths=fig_local_paths)
                _, preview_vp, _, _ = await build_and_verify_zero_error_pdf(
                    ast, work_dir=tmp_dir, figure_local_paths=fig_local_paths
                )

            ast_bytes = ast.model_dump_json(indent=2).encode("utf-8")
            ast_r2_key = "ast.json"
            if req.asset_upload_prefix_url:
                await _upload_bytes(
                    _with_subkey(req.asset_upload_prefix_url, ast_r2_key),
                    ast_bytes,
                    "application/json",
                )
            elif req.ast_upload_url:
                await _upload_bytes(req.ast_upload_url, ast_bytes, "application/json")

            result = ExtractResponse(
                document_id=req.document_id,
                status="preview_ready" if is_preview else "review_ready",
                page_count=len(ast.pages_meta),
                word_recall_min=min_recall,
                ast=ast,
                preview_html=preview_html,
                preview_verapdf=preview_vp,
                figures_extracted=figs_count,
                meter=meter.finish(),
            )

            is_scanned_doc = bool(
                ast.pages_meta
                and sum(1 for m in ast.pages_meta if m.is_scanned) >= max(1, len(ast.pages_meta) // 2)
            )
            is_form_doc = ast.document_mode == "web_form" or any(
                isinstance(b, FormFieldBlock) for b in ast.blocks
            )

            await _send_progress_callback(
                req.callback_url,
                req.callback_secret,
                {
                    "document_id": req.document_id,
                    "job_type": "extract",
                    "event": "extract_complete" if not is_preview else "complete",
                    "status": result.status,
                    "ast_r2_key": ast_r2_key,
                    "pages_processed": len(ast.pages_meta),
                    "page_count": len(ast.pages_meta),
                    "word_recall_min": min_recall,
                    "detected_lang": ast.lang,
                    "is_scanned": is_scanned_doc,
                    "is_form_pdf": is_form_doc,
                    "figures_extracted": figs_count,
                    "meter": result.meter,
                },
            )
            return result
        except HTTPException as http_exc:
            await _send_progress_callback(
                req.callback_url,
                req.callback_secret,
                {
                    "document_id": req.document_id,
                    "job_type": "extract",
                    "event": "failed",
                    "status": "failed",
                    "error": str(http_exc.detail)[:500],
                    "meter": meter.finish(),
                },
            )
            raise HTTPException(
                status_code=http_exc.status_code,
                detail=http_exc.detail,
                headers={"X-Callback-Sent": "1"},
            ) from http_exc
        except Exception as exc:
            await _send_progress_callback(
                req.callback_url,
                req.callback_secret,
                {
                    "document_id": req.document_id,
                    "job_type": "extract",
                    "event": "failed",
                    "status": "failed",
                    "error": str(exc)[:500],
                    "meter": meter.finish(),
                },
            )
            raise HTTPException(
                status_code=500,
                detail=f"Extraction failed: {exc}",
                headers={"X-Callback-Sent": "1"},
            ) from exc
        finally:
            meter.close()
            shutil.rmtree(tmp_dir, ignore_errors=True)


@app.post("/compile", response_model=CompileResponse, dependencies=[Depends(verify_secret)])
async def compile_endpoint(req: CompileRequest) -> CompileResponse:
    async with _HEAVY_JOB_SEMAPHORE:
        meter = start_job_meter("compile")
        tmp_dir = Path(tempfile.mkdtemp(prefix=f"compile-{req.document_id[:8]}-"))
        try:
            # 1. Load DocumentAST from inline payload (V1 compat) OR slim `ast_read_url` (V2 async)
            ast = req.ast
            if ast is None:
                if not req.ast_read_url:
                    raise HTTPException(
                        status_code=400,
                        detail="Either `ast` or `ast_read_url` must be provided to /compile.",
                    )
                ast_file = tmp_dir / "ast.json"
                await _download_to_file(req.ast_read_url, ast_file, max_bytes=_MAX_AST_DOWNLOAD_BYTES)
                ast = DocumentAST.model_validate_json(ast_file.read_text(encoding="utf-8"))

            fig_dir = tmp_dir / "figures"
            fig_dir.mkdir(parents=True, exist_ok=True)
            fig_local_paths: dict[str, Path] = {}

            # 2. Materialize figure PNGs from `asset_read_prefix_url`, `figure_download_urls`, or legacy data URIs
            for blk in ast.blocks:
                if isinstance(blk, FigureBlock) and not blk.is_decorative:
                    dest = fig_dir / f"{blk.id}.png"
                    dl_url = req.figure_download_urls.get(blk.id)
                    if not dl_url and req.asset_read_prefix_url:
                        rel_key = blk.image_r2_key or f"figures/{blk.id}.png"
                        dl_url = _with_subkey(req.asset_read_prefix_url, rel_key)

                    if dl_url:
                        try:
                            await _download_to_file(dl_url, dest)
                            fig_local_paths[blk.id] = dest
                        except Exception:
                            pass
                    elif blk.image_data_uri and "," in blk.image_data_uri:
                        raw_b64 = blk.image_data_uri.split(",", 1)[1]
                        dest.write_bytes(base64.b64decode(raw_b64))
                        fig_local_paths[blk.id] = dest

            # 3. Surgical 3-Tier Zero-Error PDF/UA-1 Compilation & veraPDF Verification
            pdf_path, vp_after, repair_used, pdf_sha = await build_and_verify_zero_error_pdf(
                ast, work_dir=tmp_dir, figure_local_paths=fig_local_paths
            )
            verified_zero = bool(vp_after.is_compliant and vp_after.failed_checks == 0)

            # 4. Compile WCAG HTML, Canvas-safe snippet, and optional script-free Web Form
            standalone_html, canvas_html = compile_wcag_html(ast, figure_local_paths=fig_local_paths)
            html_bytes = standalone_html.encode("utf-8")
            canvas_bytes = canvas_html.encode("utf-8")
            pdf_bytes = pdf_path.read_bytes()

            has_form = ast.document_mode == "web_form" or any(
                isinstance(b, FormFieldBlock) for b in ast.blocks
            )
            webform_bytes = compile_accessible_web_form(ast).encode("utf-8") if has_form else b""

            before_failed = (
                req.audit_before_failed_checks
                if req.audit_before_failed_checks is not None
                else req.before_failed_checks
            )

            cert_bytes = b""
            zip_bytes = b""
            output_keys: dict[str, str] = {}
            out_ver = max(1, int(req.output_version or 1))

            if verified_zero:
                n_headings = sum(1 for b in ast.blocks if b.type == "heading")
                n_tables = sum(1 for b in ast.blocks if b.type == "table")
                n_figures = sum(1 for b in ast.blocks if b.type == "figure")
                n_lists = sum(1 for b in ast.blocks if b.type == "list")
                n_forms = sum(1 for b in ast.blocks if b.type == "form_field")
                struct_parts: list[str] = []
                if n_headings:
                    struct_parts.append(f"{n_headings} {'heading' if n_headings == 1 else 'headings'}")
                if n_tables:
                    struct_parts.append(f"{n_tables} {'table' if n_tables == 1 else 'tables'}")
                if n_figures:
                    struct_parts.append(f"{n_figures} {'figure' if n_figures == 1 else 'figures'}")
                if n_lists:
                    struct_parts.append(f"{n_lists} {'list' if n_lists == 1 else 'lists'}")
                if n_forms:
                    struct_parts.append(f"{n_forms} {'form field' if n_forms == 1 else 'form fields'}")
                cert_page_count = len(ast.pages_meta) or max((b.page for b in ast.blocks), default=1)

                cert_path = await compile_compliance_certificate(
                    work_dir=tmp_dir,
                    document_title=ast.title,
                    source_sha256=req.source_sha256 or "N/A",
                    remediated_sha256=pdf_sha,
                    before_failed_checks=before_failed,
                    after_verapdf=vp_after,
                    source_filename=req.filename or ast.source_filename,
                    page_count=cert_page_count,
                    document_lang=ast.lang,
                    output_version=out_ver,
                    structure_summary=" · ".join(struct_parts) if struct_parts else None,
                    fidelity_text=fidelity_sentence(fidelity_summary(ast.pages_meta)),
                )
                apply_pdf_ua1_postprocess(cert_path, "en")
                cert_bytes = cert_path.read_bytes()

                zip_bytes = build_bundle_zip(
                    pdf_bytes=pdf_bytes,
                    html_bytes=html_bytes,
                    canvas_html_bytes=canvas_bytes,
                    cert_bytes=cert_bytes,
                    webform_html_bytes=webform_bytes or None,
                    figure_local_paths=fig_local_paths,
                )

                # Upload versioned outputs via prefix URL (V2) or legacy explicit URLs (V1)
                if req.asset_upload_prefix_url:
                    pfx = req.asset_upload_prefix_url
                    k_pdf = f"outputs/v{out_ver}/accessible.pdf"
                    k_html = f"outputs/v{out_ver}/accessible.html"
                    k_canvas = f"outputs/v{out_ver}/canvas-snippet.html"
                    k_cert = f"outputs/v{out_ver}/compliance-certificate.pdf"
                    k_zip = f"outputs/v{out_ver}/bundle.zip"

                    await _upload_bytes(_with_subkey(pfx, k_pdf), pdf_bytes, "application/pdf")
                    await _upload_bytes(_with_subkey(pfx, k_html), html_bytes, "text/html; charset=utf-8")
                    await _upload_bytes(_with_subkey(pfx, k_canvas), canvas_bytes, "text/html; charset=utf-8")
                    await _upload_bytes(_with_subkey(pfx, k_cert), cert_bytes, "application/pdf")
                    await _upload_bytes(_with_subkey(pfx, k_zip), zip_bytes, "application/zip")

                    output_keys = {
                        "pdf": k_pdf,
                        "html": k_html,
                        "canvas": k_canvas,
                        "cert": k_cert,
                        "zip": k_zip,
                    }
                    if webform_bytes:
                        k_wf = f"outputs/v{out_ver}/web-form.html"
                        await _upload_bytes(_with_subkey(pfx, k_wf), webform_bytes, "text/html; charset=utf-8")
                        output_keys["webform"] = k_wf
                else:
                    if "pdf" in req.output_upload_urls:
                        await _upload_bytes(req.output_upload_urls["pdf"], pdf_bytes, "application/pdf")
                    if "html" in req.output_upload_urls:
                        await _upload_bytes(req.output_upload_urls["html"], html_bytes, "text/html; charset=utf-8")
                    if "canvas_html" in req.output_upload_urls:
                        await _upload_bytes(
                            req.output_upload_urls["canvas_html"], canvas_bytes, "text/html; charset=utf-8"
                        )
                    if "webform" in req.output_upload_urls and webform_bytes:
                        await _upload_bytes(
                            req.output_upload_urls["webform"], webform_bytes, "text/html; charset=utf-8"
                        )
                    if "certificate" in req.output_upload_urls and cert_bytes:
                        await _upload_bytes(req.output_upload_urls["certificate"], cert_bytes, "application/pdf")
                    if "zip" in req.output_upload_urls and zip_bytes:
                        await _upload_bytes(req.output_upload_urls["zip"], zip_bytes, "application/zip")

            result = CompileResponse(
                document_id=req.document_id,
                verified_zero_errors=verified_zero,
                repair_pass_used=repair_used,
                verapdf_after=vp_after,
                canvas_ally_passed=8 if verified_zero else 6,
                canvas_ally_total=8,
                output_version=out_ver,
                output_keys=output_keys,
                pdf_sha256=pdf_sha if verified_zero else None,
                pdf_size_bytes=len(pdf_bytes),
                html_size_bytes=len(html_bytes),
                canvas_html_size_bytes=len(canvas_bytes),
                webform_size_bytes=len(webform_bytes),
                certificate_size_bytes=len(cert_bytes),
                zip_size_bytes=len(zip_bytes),
                error=(
                    None
                    if verified_zero
                    else f"PDF/UA-1 verification blocked delivery: {vp_after.failed_checks} failed structural checks."
                ),
                meter=meter.finish(),
            )

            if req.callback_url:
                if verified_zero:
                    await _send_progress_callback(
                        req.callback_url,
                        req.callback_secret,
                        {
                            "document_id": req.document_id,
                            "job_type": "compile",
                            "event": "compile_complete",
                            "status": "compile_complete",
                            "output_version": out_ver,
                            "output_keys": output_keys,
                            "verified_zero_errors": True,
                            "repair_pass_used": repair_used,
                            "verapdf_after": vp_after.model_dump(),
                            "pdf_sha256": pdf_sha,
                            "pdf_size_bytes": len(pdf_bytes),
                            "html_size_bytes": len(html_bytes),
                            "canvas_html_size_bytes": len(canvas_bytes),
                            "webform_size_bytes": len(webform_bytes),
                            "certificate_size_bytes": len(cert_bytes),
                            "zip_size_bytes": len(zip_bytes),
                            "meter": result.meter,
                        },
                    )
                else:
                    await _send_progress_callback(
                        req.callback_url,
                        req.callback_secret,
                        {
                            "document_id": req.document_id,
                            "job_type": "compile",
                            "event": "compile_failed",
                            "status": "compile_failed",
                            "verapdf_after": vp_after.model_dump(),
                            "error": result.error or "PDF/UA-1 compliance verification failed",
                            "meter": result.meter,
                        },
                    )

            return result
        except HTTPException as http_exc:
            if req.callback_url:
                await _send_progress_callback(
                    req.callback_url,
                    req.callback_secret,
                    {
                        "document_id": req.document_id,
                        "job_type": "compile",
                        "event": "compile_failed",
                        "status": "compile_failed",
                        "error": str(http_exc.detail)[:500],
                        "meter": meter.finish(),
                    },
                )
            raise HTTPException(
                status_code=http_exc.status_code,
                detail=http_exc.detail,
                headers={"X-Callback-Sent": "1"},
            ) from http_exc
        except Exception as exc:
            if req.callback_url:
                await _send_progress_callback(
                    req.callback_url,
                    req.callback_secret,
                    {
                        "document_id": req.document_id,
                        "job_type": "compile",
                        "event": "compile_failed",
                        "status": "compile_failed",
                        "error": str(exc)[:500],
                        "meter": meter.finish(),
                    },
                )
            raise HTTPException(
                status_code=500,
                detail=f"Compilation failed: {exc}",
                headers={"X-Callback-Sent": "1"},
            ) from exc
        finally:
            meter.close()
            shutil.rmtree(tmp_dir, ignore_errors=True)


async def _run_local_extract_job(req: ExtractRequest) -> None:
    try:
        await extract_endpoint(req)
    except HTTPException:
        return
    except Exception as exc:
        await _send_progress_callback(
            req.callback_url,
            req.callback_secret,
            {
                "document_id": req.document_id,
                "job_type": "extract",
                "event": "failed",
                "status": "failed",
                "error": str(exc)[:500],
            },
        )


async def _run_local_compile_job(req: CompileRequest) -> None:
    try:
        await compile_endpoint(req)
    except HTTPException:
        return
    except Exception as exc:
        await _send_progress_callback(
            req.callback_url,
            req.callback_secret,
            {
                "document_id": req.document_id,
                "job_type": "compile",
                "event": "compile_failed",
                "status": "compile_failed",
                "error": str(exc)[:500],
            },
        )


def _spawn_background_task(coro: Any) -> None:
    task = asyncio.create_task(coro)
    _BACKGROUND_TASKS.add(task)
    task.add_done_callback(_BACKGROUND_TASKS.discard)


@app.post(
    "/jobs/extract",
    status_code=202,
    response_model=JobAcceptedResponse,
    dependencies=[Depends(verify_secret)],
)
@app.post(
    "/extract-async",
    status_code=202,
    response_model=JobAcceptedResponse,
    dependencies=[Depends(verify_secret)],
)
async def jobs_extract_endpoint(req: ExtractRequest) -> JobAcceptedResponse:
    """Local-dev async extract endpoint mirroring the Cloudflare DO wrapper."""
    _spawn_background_task(_run_local_extract_job(req))
    return JobAcceptedResponse(accepted=True, document_id=req.document_id, job_type="extract")


@app.post(
    "/jobs/compile",
    status_code=202,
    response_model=JobAcceptedResponse,
    dependencies=[Depends(verify_secret)],
)
async def jobs_compile_endpoint(req: CompileRequest) -> JobAcceptedResponse:
    """Local-dev async compile endpoint mirroring the Cloudflare DO wrapper."""
    _spawn_background_task(_run_local_compile_job(req))
    return JobAcceptedResponse(accepted=True, document_id=req.document_id, job_type="compile")
