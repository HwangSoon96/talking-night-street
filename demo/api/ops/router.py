"""B 담당 엔드포인트 (PRD 7.1). 공통 접두어 /api 는 main.py 에서 붙인다.

TODO(B):
- POST /shop-state      state, expected_version -> shop_id, state, changed_at (409 STALE_VERSION)
- GET  /guide           from, kind -> status, from, kind, walk_min, crowd, items
- POST /search          from, kind -> guide + result, reasons, counted
- POST /link            step, from, to_shop -> counted, attributed_from, to_shop, map_url
- POST /sales           low, high -> outcome
- GET  /night-summary   night -> 운영자/사장 지표
- POST /turned-away     (P1) delta -> total
"""
from fastapi import APIRouter

router = APIRouter(tags=["ops"])
