from __future__ import annotations

from pydantic import BaseModel, field_validator

from app.schemas.job_description import JobDescriptionRequest


class GenerateRequest(BaseModel):
    jd_text: str

    @field_validator("jd_text")
    @classmethod
    def validate_jd_text(cls, value: str) -> str:
        validated = JobDescriptionRequest(job_description=value)
        return validated.job_description


class GenerateChange(BaseModel):
    index: int
    all_indices: list[int]
    section: str
    original: str
    suggested: str


class GenerateResponse(BaseModel):
    jd_request_id: str
    changes: list[GenerateChange]
