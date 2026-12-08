from __future__ import annotations

import json
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import ValidationError

from app.api.dependencies import get_current_user
from app.generate.schemas import GenerateRequest, GenerateResponse
from app.generate.service import generate_resume_changes

router = APIRouter(tags=["generate"])


async def _parse_generate_request(request: Request) -> GenerateRequest:
    raw_body = (await request.body()).decode("utf-8", errors="replace").strip()
    if not raw_body:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="JD text cannot be empty.",
        )

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid request data.",
        ) from exc

    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid request data.",
        )

    raw_jd_text = payload.get("jd_text")
    if not isinstance(raw_jd_text, str) or not raw_jd_text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="JD text cannot be empty.",
        )

    try:
        return GenerateRequest.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid request data.",
        ) from exc


@router.post("", response_model=GenerateResponse)
async def generate(
    request: Request,
    current_user: Annotated[dict[str, Any], Depends(get_current_user)],
) -> dict[str, Any]:
    payload = await _parse_generate_request(request)
    return await generate_resume_changes(
        user_id=current_user["uid"],
        jd_text=payload.jd_text,
    )
