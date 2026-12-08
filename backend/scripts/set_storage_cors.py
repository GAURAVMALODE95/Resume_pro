"""Configure CORS on the Firebase Storage bucket for signed download URLs."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from google.cloud import storage
from google.oauth2 import service_account


ALLOWED_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

CORS_RULE: list[dict] = [
    {
        "origin": ALLOWED_ORIGINS,
        "method": ["GET", "HEAD"],
        "responseHeader": [
            "Content-Type",
            "Content-Length",
            "Content-Disposition",
            "ETag",
        ],
        "maxAgeSeconds": 3600,
    }
]


def main() -> None:
    load_dotenv()

    bucket_name = os.environ.get("FIREBASE_STORAGE_BUCKET")
    creds_path = os.environ.get("FIREBASE_CREDENTIALS_PATH")

    if not bucket_name:
        sys.exit("FIREBASE_STORAGE_BUCKET is not set in .env")
    if not creds_path or not Path(creds_path).exists():
        sys.exit(
            "FIREBASE_CREDENTIALS_PATH is not set or the file does not exist."
        )

    credentials = service_account.Credentials.from_service_account_file(
        creds_path
    )
    client = storage.Client(
        credentials=credentials, project=credentials.project_id
    )

    bucket = client.get_bucket(bucket_name)
    bucket.cors = CORS_RULE
    bucket.patch()

    print(f"CORS set on bucket: {bucket_name}")
    print(json.dumps(bucket.cors, indent=2))


if __name__ == "__main__":
    main()
