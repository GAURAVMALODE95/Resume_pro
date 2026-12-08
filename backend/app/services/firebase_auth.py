from typing import Any

from fastapi import HTTPException, status
from firebase_admin import auth as admin_auth
from firebase_admin import exceptions as firebase_exceptions
import httpx

from app.core.config import get_settings
from app.core.firebase import get_firebase_app, get_firestore_client

IDENTITY_TOOLKIT_BASE_URL = "https://identitytoolkit.googleapis.com/v1"

FIREBASE_AUTH_ERROR_MESSAGES = {
    "EMAIL_EXISTS": (status.HTTP_409_CONFLICT, "Email is already registered."),
    "EMAIL_NOT_FOUND": (status.HTTP_401_UNAUTHORIZED, "Invalid email or password."),
    "INVALID_LOGIN_CREDENTIALS": (
        status.HTTP_401_UNAUTHORIZED,
        "Invalid email or password.",
    ),
    "INVALID_PASSWORD": (status.HTTP_401_UNAUTHORIZED, "Invalid email or password."),
    "USER_DISABLED": (status.HTTP_403_FORBIDDEN, "This user account is disabled."),
    "TOO_MANY_ATTEMPTS_TRY_LATER": (
        status.HTTP_429_TOO_MANY_REQUESTS,
        "Too many attempts. Please try again later.",
    ),
}


def _email_action_settings(continue_url: str | None = None) -> dict[str, Any]:
    settings = get_settings()
    redirect_url = continue_url or settings.firebase_email_action_redirect_url
    if not redirect_url:
        return {}

    return {
        "continueUrl": redirect_url,
        "canHandleCodeInApp": True,
    }


async def _post_identity_toolkit(
    action: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    settings = get_settings()
    if not settings.firebase_web_api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="FIREBASE_WEB_API_KEY is not configured.",
        )

    url = f"{IDENTITY_TOOLKIT_BASE_URL}/accounts:{action}"
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            url,
            params={"key": settings.firebase_web_api_key},
            json=payload,
        )

    if response.is_success:
        return response.json()

    error_message = response.json().get("error", {}).get("message", "AUTH_ERROR")
    status_code, detail = FIREBASE_AUTH_ERROR_MESSAGES.get(
        error_message,
        (status.HTTP_400_BAD_REQUEST, error_message),
    )
    raise HTTPException(status_code=status_code, detail=detail)


async def _send_email_verification(id_token: str) -> dict[str, Any]:
    return await _post_identity_toolkit(
        "sendOobCode",
        {
            "requestType": "VERIFY_EMAIL",
            "idToken": id_token,
            **_email_action_settings(),
        },
    )


def _save_user_profile(
    uid: str,
    *,
    name: str | None,
    email: str | None,
    mobile: str | None = None,
    provider: str,
) -> bool:
    settings = get_settings()
    profile = {
        "uid": uid,
        "name": name,
        "email": email,
        "mobile": mobile,
        "provider": provider,
    }
    profile = {key: value for key, value in profile.items() if value is not None}

    try:
        get_firestore_client().collection(settings.firebase_profile_collection).document(
            uid,
        ).set(profile, merge=True)
    except Exception:
        return False

    return True


async def signup_with_email_password(
    *,
    name: str,
    email: str,
    mobile: str,
    password: str,
) -> dict[str, Any]:
    get_firebase_app()

    signup_response = await _post_identity_toolkit(
        "signUp",
        {
            "email": email,
            "password": password,
            "returnSecureToken": True,
        },
    )

    uid = signup_response["localId"]
    id_token = signup_response["idToken"]

    admin_auth.update_user(uid, display_name=name)

    profile_saved = _save_user_profile(
        uid,
        name=name,
        email=email,
        mobile=mobile,
        provider="password",
    )

    verification_email_sent = True
    try:
        await _send_email_verification(id_token)
    except HTTPException:
        verification_email_sent = False

    return {
        "message": "Signup successful. Please check your email for verification.",
        "uid": uid,
        "email": email,
        "email_verification_sent": verification_email_sent,
        "profile_saved": profile_saved,
    }


async def login_with_email_password(*, email: str, password: str) -> dict[str, Any]:
    login_response = await _post_identity_toolkit(
        "signInWithPassword",
        {
            "email": email,
            "password": password,
            "returnSecureToken": True,
        },
    )

    decoded_token = verify_firebase_id_token(login_response["idToken"])
    email_verified = bool(decoded_token.get("email_verified"))
    if not email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please verify your email before logging in.",
        )

    return {
        "message": "Login successful.",
        "uid": login_response["localId"],
        "email": login_response["email"],
        "email_verified": email_verified,
        "id_token": login_response["idToken"],
        "refresh_token": login_response["refreshToken"],
        "expires_in": int(login_response["expiresIn"]),
    }


async def resend_email_verification(*, email: str, password: str) -> dict[str, str]:
    login_response = await _post_identity_toolkit(
        "signInWithPassword",
        {
            "email": email,
            "password": password,
            "returnSecureToken": True,
        },
    )

    decoded_token = verify_firebase_id_token(login_response["idToken"])
    if bool(decoded_token.get("email_verified")):
        return {"message": "Email is already verified."}

    await _send_email_verification(login_response["idToken"])
    return {"message": "Verification email sent. Please check your inbox."}


async def send_email_sign_in_link(
    *,
    email: str,
    continue_url: str | None = None,
) -> dict[str, str]:
    payload = {
        "requestType": "EMAIL_SIGNIN",
        "email": email,
        **_email_action_settings(continue_url),
    }

    if "continueUrl" not in payload:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="FIREBASE_EMAIL_ACTION_REDIRECT_URL is not configured.",
        )

    await _post_identity_toolkit("sendOobCode", payload)
    return {"message": "Email sign-in link sent. Please check your inbox."}


def verify_firebase_id_token(id_token: str) -> dict[str, Any]:
    get_firebase_app()
    try:
        return admin_auth.verify_id_token(id_token)
    except (
        ValueError,
        firebase_exceptions.FirebaseError,
    ) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Firebase ID token.",
        ) from exc


def authenticate_google_token(id_token: str) -> dict[str, Any]:
    decoded_token = verify_firebase_id_token(id_token)
    provider = decoded_token.get("firebase", {}).get("sign_in_provider")

    if provider != "google.com":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The provided token is not from Google sign-in.",
        )

    uid = decoded_token["uid"]
    user = admin_auth.get_user(uid)
    profile_saved = _save_user_profile(
        uid,
        name=user.display_name,
        email=user.email,
        provider="google.com",
    )

    return {
        "message": "Google login successful.",
        "uid": uid,
        "email": user.email,
        "name": user.display_name,
        "picture": user.photo_url,
        "email_verified": bool(user.email_verified),
        "provider": provider,
        "profile_saved": profile_saved,
    }
