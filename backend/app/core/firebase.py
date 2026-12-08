from typing import Any

import firebase_admin
import json
from fastapi import HTTPException, status
from firebase_admin import credentials, firestore, storage

from app.core.config import get_settings


def _load_firebase_credential() -> credentials.Base:
    settings = get_settings()

    if settings.firebase_credentials_path:
        return credentials.Certificate(settings.firebase_credentials_path)

    if settings.firebase_credentials:
        try:
            credential_info = json.loads(settings.firebase_credentials)
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="FIREBASE_CREDENTIALS contains invalid JSON.",
            ) from exc

        return credentials.Certificate(credential_info)

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Firebase credentials are not configured.",
    )


def get_firebase_app() -> firebase_admin.App:
    try:
        return firebase_admin.get_app()
    except ValueError:
        pass

    settings = get_settings()
    options = {}
    if settings.firebase_storage_bucket:
        options["storageBucket"] = settings.firebase_storage_bucket

    credential = _load_firebase_credential()
    return firebase_admin.initialize_app(credential, options)


def get_firestore_client() -> Any:
    get_firebase_app()
    return firestore.client()


def get_storage_bucket() -> Any:
    settings = get_settings()
    if not settings.firebase_storage_bucket:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="FIREBASE_STORAGE_BUCKET is not configured.",
        )

    get_firebase_app()
    return storage.bucket()
