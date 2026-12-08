import logging
from pathlib import PurePosixPath
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from firebase_admin import firestore

from app.core.config import get_settings
from app.core.firebase import get_firestore_client, get_storage_bucket
from app.resume.extractor import parse_docx

logger = logging.getLogger(__name__)

DOCX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
)
MAX_RESUME_SIZE_BYTES = 3 * 1024 * 1024


def _parse_resume_safely(
    *, contents: bytes, user_id: str
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    try:
        return parse_docx(contents)
    except Exception:  # noqa: BLE001
        logger.exception(
            "Failed to parse uploaded DOCX for user_id=%s", user_id
        )
        return [], []


def _persist_resume_to_firestore(
    *,
    user_id: str,
    storage_path: str,
    original_filename: str,
    all_nodes: list[dict[str, Any]],
    send_to_ai: list[dict[str, Any]],
) -> None:
    try:
        collection_name = get_settings().firebase_resumes_collection
        get_firestore_client().collection(collection_name).document(
            user_id
        ).set(
            {
                "user_id": user_id,
                "storage_path": storage_path,
                "original_filename": original_filename,
                "uploaded_at": firestore.SERVER_TIMESTAMP,
                "all_nodes": all_nodes,
                "send_to_ai": send_to_ai,
            },
            merge=False,
        )
    except Exception:  # noqa: BLE001
        logger.exception(
            "Failed to persist resume metadata to Firestore for user_id=%s",
            user_id,
        )


async def upload_resume_file(*, user_id: str, file: UploadFile) -> dict[str, object]:
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume file is required.",
        )

    original_filename = PurePosixPath(file.filename).name
    if not original_filename.lower().endswith(".docx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only DOCX files are allowed.",
        )

    contents = await file.read(MAX_RESUME_SIZE_BYTES + 1)
    if len(contents) > MAX_RESUME_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Resume file must be less than 3 MB.",
        )

    if not contents.startswith(b"PK"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid DOCX files are allowed.",
        )

    storage_path = f"resumes/{user_id}/{uuid4().hex}.docx"
    bucket = get_storage_bucket()
    blob = bucket.blob(storage_path)
    blob.metadata = {
        "user_id": user_id,
        "original_filename": original_filename,
    }
    blob.upload_from_string(contents, content_type=DOCX_CONTENT_TYPE)

    all_nodes, send_to_ai = _parse_resume_safely(
        contents=contents, user_id=user_id
    )
    if not all_nodes:
        logger.warning(
            "DOCX parsed with zero paragraphs for user_id=%s file=%s",
            user_id,
            original_filename,
        )
    elif not send_to_ai:
        logger.warning(
            "DOCX parsed with no editable nodes for user_id=%s "
            "all_nodes=%d file=%s",
            user_id,
            len(all_nodes),
            original_filename,
        )

    _persist_resume_to_firestore(
        user_id=user_id,
        storage_path=storage_path,
        original_filename=original_filename,
        all_nodes=all_nodes,
        send_to_ai=send_to_ai,
    )

    warning: str | None = None
    if not all_nodes:
        warning = (
            "Could not read text from this DOCX. Use a standard Word layout "
            "(not a scanned PDF) and try again."
        )
    elif not send_to_ai:
        warning = (
            "No editable sections were detected. Add clear headings such as "
            "Summary, Experience, Skills, or Projects with full bullet "
            "points, then upload again."
        )

    return {
        "message": "Resume uploaded successfully.",
        "editable_paragraphs": len(send_to_ai),
        "warning": warning,
    }
