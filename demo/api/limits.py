import os
import time
from collections import deque

from fastapi.responses import JSONResponse

RULES = {
    "/api/agent/chat": ("ai", 12, 60),
    "/api/agent/respond": ("ai", 12, 60),
    "/api/demo/spaces": ("space", 20, 3600),
}
TOTAL_AI_PER_HOUR = int(os.getenv("AI_REQUESTS_PER_HOUR", "600"))
MESSAGE = "요청이 많아 잠시 쉬고 있어요. 1분 뒤에 다시 시도해 주세요."
seen: dict[tuple[str, str], deque] = {}
total: deque = deque()


def client_ip(request):
    return (request.headers.get("x-real-ip") or (request.client.host if request.client else "")).strip()


def allow(hits, limit, window, now):
    while hits and now - hits[0] >= window:
        hits.popleft()
    if len(hits) >= limit:
        return False
    hits.append(now)
    return True


def blocked(path, ip, now):
    rule = RULES.get(path.rstrip("/"))
    if not rule:
        return False
    group, limit, window = rule
    if len(seen) > 50_000:
        seen.clear()
    if not allow(seen.setdefault((group, ip), deque()), limit, window, now):
        return True
    return group == "ai" and not allow(total, TOTAL_AI_PER_HOUR, 3600, now)


async def limit_requests(request, call_next):
    if request.method == "POST" and blocked(request.url.path, client_ip(request), time.monotonic()):
        return JSONResponse({"code": "RATE_LIMITED", "message": MESSAGE}, status_code=429,
                            headers={"Retry-After": "60"})
    return await call_next(request)
