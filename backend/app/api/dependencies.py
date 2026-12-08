from typing import Annotated, Any

from fastapi import Header, HTTPException, status

from app.services.firebase_auth import verify_firebase_id_token


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization bearer token is required.",
        )

    token = authorization.removeprefix("Bearer ").strip()
    decoded_token = verify_firebase_id_token(token)

    if not decoded_token.get("email_verified"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your email before using this feature.",
        )

    return decoded_token
