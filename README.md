# ResumePro

Tailor a Word resume to a job description: upload a DOCX, get line-level edit suggestions, review them against a live PDF preview, then download PDF or DOCX.

## Layout

```
frontend/   React app (current UI)
backend/    FastAPI API
archive/    Older experiments and local tooling (not part of the app)
```

Use **`frontend/`** and **`backend/`** only. Anything under `archive/` is kept for reference and is not required to run the project.

## Quick start

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env
# add Firebase + Groq keys
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

Open http://localhost:3000

## Stack

- Frontend: React, Tailwind, Axios
- Backend: FastAPI, Firebase Auth/Firestore/Storage, Groq, LibreOffice
