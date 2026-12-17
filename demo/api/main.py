"""말하는 밤골목 API 진입점 (담당 A).

실행 (demo 디렉터리): python -m uvicorn api.main:app --port 8000 --env-file ../.env
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from agent.router import router as agent_router
from api.ops.router import router as ops_router

app = FastAPI(title="말하는 밤골목 API (static mocks)", version="2.2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(agent_router, prefix="/api")
app.include_router(ops_router, prefix="/api")
