from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, status

from app.schemas.auth import (
    AuthTokenResponse,
    EmailLinkRequest,
    GoogleLoginRequest,
    LoginRequest,
    MessageResponse,
    SignupRequest,
    SignupResponse,
    UserResponse,
)
from app.services.firebase_auth import (
    authenticate_google_token,
    login_with_email_password,
    resend_email_verification,
    send_email_sign_in_link,
    signup_with_email_password,
    verify_firebase_id_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: SignupRequest) -> dict[str, object]:
    return await signup_with_email_password(
        name=payload.name,
        email=str(payload.email),
        mobile=payload.mobile,
        password=payload.password,
    )


@router.post("/login", response_model=AuthTokenResponse)
async def login(payload: LoginRequest) -> dict[str, object]:
    return await login_with_email_password(
        email=str(payload.email),
        password=payload.password,
    )


@router.post("/resend-verification", response_model=MessageResponse)
async def resend_verification(payload: LoginRequest) -> dict[str, str]:
    return await resend_email_verification(
        email=str(payload.email),
        password=payload.password,
    )


@router.post("/email-link", response_model=MessageResponse)
async def email_link(payload: EmailLinkRequest) -> dict[str, str]:
    return await send_email_sign_in_link(
        email=str(payload.email),
        continue_url=payload.continue_url,
    )


@router.post("/google", response_model=UserResponse)
async def google_login(payload: GoogleLoginRequest) -> dict[str, object]:
    return authenticate_google_token(payload.id_token)


@router.get("/me", response_model=UserResponse)
async def me(authorization: Annotated[str | None, Header()] = None) -> dict[str, object]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization bearer token is required.",
        )

    decoded_token = verify_firebase_id_token(authorization.removeprefix("Bearer ").strip())
    firebase_claims = decoded_token.get("firebase", {})
    return {
        "message": "User authenticated.",
        "uid": decoded_token["uid"],
        "email": decoded_token.get("email"),
        "name": decoded_token.get("name"),
        "picture": decoded_token.get("picture"),
        "email_verified": bool(decoded_token.get("email_verified")),
        "provider": firebase_claims.get("sign_in_provider"),
    }
