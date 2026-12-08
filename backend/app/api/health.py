from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/")
async def root() -> dict[str, str]:
    return {"message": "Resume Backend API"}


@router.get("/health")
async def health_check() -> dict[str, str]:
    return {"message": "Api is running fine no issues!"}
