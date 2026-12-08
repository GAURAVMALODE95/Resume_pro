from pydantic import BaseModel


class ResumeUploadResponse(BaseModel):
    message: str
    editable_paragraphs: int = 0
    warning: str | None = None
