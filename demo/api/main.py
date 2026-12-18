import asyncio
import os
from contextlib import asynccontextmanager, suppress

from anyio import to_thread
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from agent.router import router as agent_router
from api.ops.router import router as ops_router

from agent.claude import warm
from agent.events import worker
from agent.operations import install
from core.storage import Problem
from api.limits import limit_requests


SYNC_THREADS = int(os.getenv("SYNC_THREADS", "200"))


@asynccontextmanager
async def lifespan(app):
    to_thread.current_default_thread_limiter().total_tokens = SYNC_THREADS
    task = asyncio.create_task(worker()) if os.getenv("DATABASE_URL") else None
    warming = asyncio.create_task(warm())
    try:
        yield
    finally:
        warming.cancel()
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task


def cors_origins(value):
    origins = [o.strip().rstrip("/") for o in (value or "").split(",") if o.strip()]
    return origins or ["http://localhost:3000"]


app = FastAPI(title="말하는 밤골목 API", version="2.2", lifespan=lifespan)


@app.exception_handler(Problem)
async def problem(request, exc):
    return JSONResponse({"code": exc.code, "message": exc.code}, status_code=exc.status)

app.middleware("http")(limit_requests)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(os.environ.get("CORS_ORIGINS")),
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Agent-Trace-Id"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


app.include_router(agent_router, prefix="/api")
app.include_router(ops_router, prefix="/api")
install(app)
