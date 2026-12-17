"""말하는 밤골목 API 진입점 (담당 A).

실행 (demo 디렉터리): python -m uvicorn api.main:app --port 8000 --env-file ../.env
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.ops.router import router as ops_router

app = FastAPI(title="말하는 밤골목 API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


# TODO(A): /api/demo/*, /api/owner, /api/pledge*, /api/agent/* 라우터 등록 (PRD 7.1)
app.include_router(ops_router, prefix="/api")
