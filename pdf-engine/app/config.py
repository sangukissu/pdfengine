from __future__ import annotations

import os
import shutil
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
TOOLS_DIR = BASE_DIR / ".tools"


def resolve_typst_bin() -> str:
    env_bin = os.getenv("TYPST_BIN")
    if env_bin and Path(env_bin).exists():
        return env_bin
    local_win = TOOLS_DIR / "typst.exe"
    if local_win.exists():
        return str(local_win)
    found = shutil.which("typst")
    if found:
        return found
    return "typst"


def resolve_verapdf_cli() -> str | None:
    env_bin = os.getenv("VERAPDF_CLI_BIN")
    if env_bin and Path(env_bin).exists():
        return env_bin
    local_bat = TOOLS_DIR / "verapdf" / "verapdf.bat"
    if local_bat.exists():
        return str(local_bat)
    local_sh = TOOLS_DIR / "verapdf" / "verapdf"
    if local_sh.exists():
        return str(local_sh)
    return shutil.which("verapdf")


def resolve_java_home() -> str | None:
    env_java = os.getenv("JAVA_HOME")
    if env_java and Path(env_java).exists():
        return env_java
    local_jre = TOOLS_DIR / "jre21"
    if local_jre.exists():
        return str(local_jre)
    return None


class Settings:
    TYPST_BIN: str = resolve_typst_bin()
    VERAPDF_REST_URL: str | None = os.getenv("VERAPDF_REST_URL")
    VERAPDF_CLI_BIN: str | None = resolve_verapdf_cli()
    JAVA_HOME: str | None = resolve_java_home()
    ENGINE_SHARED_SECRET: str = os.getenv("ENGINE_SHARED_SECRET", "")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_PRIMARY_MODEL: str = os.getenv("GEMINI_PRIMARY_MODEL", "gemini-3.5-flash-lite")
    GEMINI_FALLBACK_MODEL: str = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.8-flash")
    MAX_PAGES_V1: int = int(os.getenv("MAX_PAGES_V1", "50"))
    MAX_PDF_DOWNLOAD_BYTES: int = int(os.getenv("MAX_PDF_DOWNLOAD_BYTES", str(55 * 1024 * 1024)))
    WORD_RECALL_THRESHOLD: float = float(os.getenv("WORD_RECALL_THRESHOLD", "0.97"))


settings = Settings()
