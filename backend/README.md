# Backend

FastAPI service for ResumePro: auth, resume upload, AI edit suggestions, and DOCX/PDF conversion.

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env
```

Fill in Firebase and Groq values in `.env`, then:

```bash
uvicorn app.main:app --reload --port 8000
```

LibreOffice (`soffice`) is required for PDF conversion.
