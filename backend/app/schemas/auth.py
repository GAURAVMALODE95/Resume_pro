from pydantic import BaseModel, EmailStr, Field


class MessageResponse(BaseModel):
    message: str


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    mobile: str = Field(min_length=7, max_length=20)
    password: str = Field(min_length=6, max_length=128)


class SignupResponse(BaseModel):
    message: str
    uid: str
    email: EmailStr
    email_verification_sent: bool
    profile_saved: bool


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class AuthTokenResponse(BaseModel):
    message: str
    uid: str
    email: EmailStr
    email_verified: bool
    id_token: str
    refresh_token: str
    expires_in: int


class GoogleLoginRequest(BaseModel):
    id_token: str = Field(min_length=1)


class EmailLinkRequest(BaseModel):
    email: EmailStr
    continue_url: str | None = Field(default=None, min_length=1)


class UserResponse(BaseModel):
    message: str
    uid: str
    email: EmailStr | None = None
    name: str | None = None
    picture: str | None = None
    email_verified: bool
    provider: str | None = None
    profile_saved: bool | None = None
