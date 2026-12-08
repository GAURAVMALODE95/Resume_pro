import logging
from datetime import timedelta
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)

from app.api.dependencies import get_current_user
from app.core.config import get_settings
from app.core.firebase import get_firestore_client, get_storage_bucket
from app.schemas.resume import ResumeUploadResponse
from app.services.resume_storage import upload_resume_file

logger = logging.getLogger(__name__)

router = APIRouter(tags=["resume"])


@router.post("/upload-resume", response_model=ResumeUploadResponse)
async def upload_resume(
    current_user: Annotated[dict[str, Any], Depends(get_current_user)],
    file: Annotated[UploadFile, File()],
) -> dict[str, object]:
    return await upload_resume_file(user_id=current_user["uid"], file=file)


@router.get("/resume/download-url")
async def get_resume_download_url(
    current_user: Annotated[dict[str, Any], Depends(get_current_user)],
) -> dict[str, str]:
    user_id = current_user["uid"]
    collection_name = get_settings().firebase_resumes_collection

    try:
        snapshot = (
            get_firestore_client()
            .collection(collection_name)
            .document(user_id)
            .get()
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception(
            "Failed to read resume from Firestore for user_id=%s", user_id
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found. Please upload first.",
        ) from exc

    if not snapshot.exists:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found. Please upload first.",
        )

    data = snapshot.to_dict() or {}
    storage_path = data.get("storage_path")
    if not isinstance(storage_path, str) or not storage_path.strip():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume file not found.",
        )

    try:
        bucket = get_storage_bucket()
        blob = bucket.blob(storage_path)
        signed_url = blob.generate_signed_url(
            expiration=timedelta(hours=1),
            method="GET",
            version="v4",
        )
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        logger.exception(
            "Failed to generate signed URL for user_id=%s storage_path=%s",
            user_id,
            storage_path,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not generate download URL. Please try again.",
        ) from exc

    return {"download_url": signed_url}
