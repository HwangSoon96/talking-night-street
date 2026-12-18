import hashlib
import json
import logging
import os
import re
import time
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


DIRECTORY = Path(__file__).resolve().parents[1] / ".agent-traces"
CURRENT = ContextVar("agent_trace", default=None)
EXAMPLES = {
    "이번 금요일에 우리 조건을 3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번에 한식 찾다가 돌아간 사람 많았어?",
    "3곳으로 낮추고 알바 1명 쓰면?",
    "따뜻한 국물 먹고 싶은데 분식은 별로야",
    "술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야",
    "따뜻한 국물, 분식은 별로",
    "따뜻한 국물 가게를 추천해주세요.",
    "다른 가게를 알려 주세요.",
    "show_alternative", "keep", "withdraw",
}


def fingerprint(text):
    return hashlib.sha256(text.encode()).hexdigest()


def safe(value):
    if isinstance(value, dict):
        return {k: safe(v) for k, v in value.items()
                if k not in {"device_id", "token_hash", "share_url", "authorization", "api_key"}}
    if isinstance(value, (list, tuple)):
        return [safe(v) for v in value]
    if isinstance(value, str):
        for key in ("ANTHROPIC_API_KEY", "SEOUL_API_KEY", "SEOUL_OPENDATA_KEY",
                    "SEOUL_SUBWAY_REALTIME_KEY", "DATABASE_URL"):
            secret = os.getenv(key)
            if secret:
                value = value.replace(secret, "[가림]")
        question = CURRENT.get().get("private")
        if question and len(question) >= 3:
            value = value.replace(question, "[가림]")
        return re.sub(r"sk-[\w-]+|Bearer\s+\S+|https?://\S+|[\w.+-]+@[\w.-]+|"
                      r"01[016789][- .]?\d{3,4}[- .]?\d{4}", "[가림]", value)
    return value


def event(stage, **fields):
    state = CURRENT.get()
    if not state or state["failed"]:
        return
    elapsed = round((time.perf_counter() - state["start"]) * 1000, 2)
    try:
        entry = {"stage": stage, "elapsed_ms": elapsed, **safe(fields)}
        data = json.dumps(entry, ensure_ascii=False, indent=2, default=str).replace("```", "\\u0060" * 3)
        with state["path"].open("a", encoding="utf8") as file:
            file.write(f"## {stage} · {elapsed} ms\n\n```json\n{data}\n```\n\n")
    except (OSError, ValueError, TypeError):
        state["failed"] = True
        logging.warning("Agent trace unavailable")


@contextmanager
def recording(question, response, endpoint):
    if os.getenv("DEMO_MODE") != "1" or os.getenv("AGENT_TRACE", "1") != "1":
        yield
        return
    now = datetime.now(timezone.utc)
    trace_id = now.strftime("%Y%m%dT%H%M%SZ-") + uuid4().hex
    path = DIRECTORY / f"{trace_id}.md"
    try:
        DIRECTORY.mkdir(mode=0o700, exist_ok=True)
        with path.open("x", encoding="utf8") as file:
            file.write(f"# {endpoint} · {trace_id}\n\n")
    except OSError:
        logging.warning("Agent trace directory unavailable")
        yield
        return
    response.headers["X-Agent-Trace-Id"] = trace_id
    handle = CURRENT.set(dict(path=path, start=time.perf_counter(), failed=False,
                              private=None if question in EXAMPLES else question))
    try:
        event("input", endpoint=endpoint, question=question if question in EXAMPLES else None,
              sha256=fingerprint(question), utc=now.isoformat())
        yield
    except Exception as exc:
        event("error", error=type(exc).__name__, code=getattr(exc, "code", None))
        raise
    finally:
        CURRENT.reset(handle)


def snapshot(ctx, row):
    event("context", role=ctx.role, shop=ctx.shop_id, epoch=ctx.epoch, version=ctx.version,
          night=ctx.night, now=ctx.now, phase=row["phase"], confirmed=row["confirmed_ids"],
          stopped=row["stopped"], rainy=row["rainy"], crowd=row["crowd_level"])


def finish(result):
    data = result["data"]
    if hasattr(data, "model_dump"):
        data = data.model_dump(mode="json", by_alias=True)
    event("final", result={**result, "data": data})
    return result
