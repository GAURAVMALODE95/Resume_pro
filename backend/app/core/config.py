from dataclasses import dataclass
from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


def _discover_firebase_credentials() -> str | None:
    configured_path = os.getenv("FIREBASE_CREDENTIALS_PATH")
    if configured_path:
        return configured_path

    candidates = list(Path.cwd().glob("*-firebase-adminsdk-*.json"))
    if len(candidates) == 1:
        return str(candidates[0])
    return None


@dataclass(frozen=True)
class Settings:
    firebase_web_api_key: str | None = os.getenv("FIREBASE_WEB_API_KEY")
    firebase_credentials: str | None = os.getenv("FIREBASE_CREDENTIALS")
    firebase_credentials_path: str | None = _discover_firebase_credentials()
    firebase_profile_collection: str = os.getenv("FIREBASE_PROFILE_COLLECTION", "users")
    firebase_resumes_collection: str = os.getenv(
        "FIREBASE_RESUMES_COLLECTION",
        "resumes",
    )
    firebase_storage_bucket: str | None = os.getenv("FIREBASE_STORAGE_BUCKET")
    firebase_email_action_redirect_url: str | None = os.getenv(
        "FIREBASE_EMAIL_ACTION_REDIRECT_URL",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
