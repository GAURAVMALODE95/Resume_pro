from __future__ import annotations

import logging
import subprocess
import tempfile
from pathlib import Path, PurePosixPath
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse

from app.api.dependencies import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(tags=["convert"])

SOFFICE_TIMEOUT_SECONDS = 30
_SOFFICE_CANDIDATES = (
    "soffice",
    "libreoffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    "/usr/local/bin/soffice",
    "/opt/homebrew/bin/soffice",
)


def _resolve_soffice() -> str | None:
    import shutil

    for candidate in _SOFFICE_CANDIDATES:
        if Path(candidate).is_file():
            return candidate
        resolved = shutil.which(candidate)
        if resolved:
            return resolved
    return None


def _cleanup_paths(*paths: Path) -> None:
    for path in paths:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.warning(
                "Failed to remove temp file %s", path, exc_info=True
            )


async def _read_docx_upload(file: UploadFile) -> bytes:
    contents = await file.read()
    if not contents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty file received.",
        )

    original_filename = PurePosixPath(file.filename or "").name
    if not original_filename.lower().endswith(".docx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .docx files are accepted.",
        )
    return contents


def _write_tmp_docx(uid: str, contents: bytes) -> Path:
    tmp_docx = Path(tempfile.gettempdir()) / f"{uid}_resume.docx"
    try:
        tmp_docx.write_bytes(contents)
    except OSError as exc:
        _cleanup_paths(tmp_docx)
        logger.exception("Failed to write tmp docx for user_id=%s", uid)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not process DOCX. Please try again.",
        ) from exc
    return tmp_docx


@router.post("/convert-doc")
async def convert_doc(
    current_user: Annotated[dict[str, Any], Depends(get_current_user)],
    background_tasks: BackgroundTasks,
    file: Annotated[UploadFile, File()],
) -> FileResponse:
    contents = await _read_docx_upload(file)
    uid = current_user["uid"]
    tmp_docx = _write_tmp_docx(uid, contents)
    background_tasks.add_task(_cleanup_paths, tmp_docx)

    return FileResponse(
        path=str(tmp_docx),
        media_type=(
            "application/vnd.openxmlformats-officedocument"
            ".wordprocessingml.document"
        ),
        filename="resume.docx",
    )


@router.post("/convert-pdf")
async def convert_pdf(
    current_user: Annotated[dict[str, Any], Depends(get_current_user)],
    background_tasks: BackgroundTasks,
    file: Annotated[UploadFile, File()],
) -> FileResponse:
    contents = await _read_docx_upload(file)
    uid = current_user["uid"]
    tmp_dir = Path(tempfile.gettempdir())
    tmp_docx = _write_tmp_docx(uid, contents)
    tmp_pdf = tmp_dir / f"{uid}_resume.pdf"

    soffice = _resolve_soffice()
    if soffice is None:
        _cleanup_paths(tmp_docx, tmp_pdf)
        logger.error(
            "LibreOffice (soffice) not found on PATH; install libreoffice "
            "to enable PDF conversion."
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PDF conversion service unavailable. Install LibreOffice.",
        )

    try:
        result = subprocess.run(
            [
                soffice,
                "--headless",
                "--convert-to",
                "pdf",
                "--outdir",
                str(tmp_dir),
                str(tmp_docx),
            ],
            timeout=SOFFICE_TIMEOUT_SECONDS,
            capture_output=True,
        )
    except FileNotFoundError as exc:
        _cleanup_paths(tmp_docx, tmp_pdf)
        logger.error(
            "LibreOffice (soffice) not found on PATH; install libreoffice "
            "to enable PDF conversion."
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PDF conversion service unavailable. Install LibreOffice.",
        ) from exc
    except subprocess.TimeoutExpired as exc:
        _cleanup_paths(tmp_docx, tmp_pdf)
        logger.error(
            "LibreOffice conversion timed out for user_id=%s after %ss",
            uid,
            SOFFICE_TIMEOUT_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PDF conversion timed out. Please try again.",
        ) from exc

    if result.returncode != 0:
        stderr_text = result.stderr.decode("utf-8", errors="replace")
        _cleanup_paths(tmp_docx, tmp_pdf)
        logger.error(
            "LibreOffice conversion failed for user_id=%s rc=%s stderr=%s",
            uid,
            result.returncode,
            stderr_text,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PDF conversion failed. Please try again.",
        )

    if not tmp_pdf.exists():
        _cleanup_paths(tmp_docx, tmp_pdf)
        logger.error(
            "PDF output missing after LibreOffice run for user_id=%s", uid
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="PDF conversion failed. Please try again.",
        )

    background_tasks.add_task(_cleanup_paths, tmp_docx, tmp_pdf)

    return FileResponse(
        path=str(tmp_pdf),
        media_type="application/pdf",
        filename="resume.pdf",
    )
