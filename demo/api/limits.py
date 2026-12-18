import os
import time
from collections import deque

from fastapi.responses import JSONResponse

# 심사장처럼 여러 사람이 한 와이파이(같은 IP)를 쓰는 경우를 고려해 IP당 한도는 넉넉히 두고,
# 비용은 아래 시간당 전체 한도(TOTALS)와 Anthropic 콘솔 월 한도로 막는다.
RULES = {
    "/api/agent/chat": ("ai", int(os.getenv("AI_PER_IP_PER_MINUTE", "60")), 60),
    "/api/agent/respond": ("ai", int(os.getenv("AI_PER_IP_PER_MINUTE", "60")), 60),
    "/api/demo/spaces": ("space", int(os.getenv("SPACES_PER_IP_PER_HOUR", "100")), 3600),
}
TOTALS = {"ai": int(os.getenv("AI_REQUESTS_PER_HOUR", "600")), "space": int(os.getenv("SPACES_PER_HOUR", "300"))}
ENABLED = True
MESSAGE = "요청이 많아 잠시 쉬고 있어요. 1분 뒤에 다시 시도해 주세요."
MAX_KEYS = 20_000
seen: dict[tuple[str, str], deque] = {}
total: dict[str, deque] = {}


def client_ip(request):
    # Railway 엣지가 실제 접속 IP를 X-Real-IP로 넣는다 (docs.railway.com 공개 네트워킹 명세).
    real = request.headers.get("x-real-ip", "").strip()
    if real:
        return real
    forwarded = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",") if part.strip()]
    return forwarded[-1] if forwarded else (request.client.host if request.client else "")


def expire(hits, window, now):
    while hits and now - hits[0] >= window:
        hits.popleft()


def prune(now):
    for key in [k for k, hits in seen.items() if not hits or now - hits[-1] >= RULES_WINDOW[k[0]]]:
        del seen[key]


RULES_WINDOW = {group: window for group, _, window in RULES.values()}


def blocked(path, ip, now):
    rule = RULES.get(path.rstrip("/"))
    if not rule:
        return False
    group, limit, window = rule
    overall = total.setdefault(group, deque())
    expire(overall, 3600, now)
    if len(overall) >= TOTALS[group]:
        return True
    if len(seen) >= MAX_KEYS:
        prune(now)
        if len(seen) >= MAX_KEYS:
            return True
    hits = seen.setdefault((group, ip), deque())
    expire(hits, window, now)
    if len(hits) >= limit:
        return True
    hits.append(now)
    overall.append(now)
    return False


async def limit_requests(request, call_next):
    if ENABLED and request.method == "POST" and blocked(request.url.path, client_ip(request), time.monotonic()):
        return JSONResponse({"code": "RATE_LIMITED", "message": MESSAGE}, status_code=429,
                            headers={"Retry-After": "60"})
    return await call_next(request)
