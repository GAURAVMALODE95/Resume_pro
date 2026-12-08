from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.health import router as health_router
from app.api.resume import router as resume_router
from app.convert.router import router as convert_router
from app.core.exception_handlers import register_exception_handlers
from app.generate.router import router as generate_router


def create_app() -> FastAPI:
    app = FastAPI(
        title="Resume Backend",
        version="0.1.0",
        description="Backend API for the resume application.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:3001",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)
    app.include_router(auth_router)
    app.include_router(resume_router)
    app.include_router(generate_router, prefix="/generate")
    app.include_router(convert_router, prefix="/convert")
    app.include_router(health_router)
    return app


app = create_app()
