"""B 제공 함수 (PRD 3.3). A가 conn, ctx를 넘겨 호출한다. 이 함수들은 commit 하지 않는다."""
from __future__ import annotations

from typing import Any

from core.ports import Ctx


def available(conn: Any, ctx: Ctx, from_code: str, kind: str,
              exclude_id: str | None = None,
              exclude_kinds: list[str] | None = None) -> dict:
    """7절 guide 데이터 (dalbit_voucher, perk, crowd 포함). 도착 예상 + 5분 <= last_order."""
    raise NotImplementedError


def summary(conn: Any, ctx: Ctx) -> dict:
    """보고서: 확정 명단, 공유 URL, 골목 합계 매출, 인구·승차 요약."""
    raise NotImplementedError


def candidate(conn: Any, ctx: Ctx) -> dict:
    """public_data 스키마에서 후보일과 출처."""
    raise NotImplementedError
