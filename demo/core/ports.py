"""A 제공 공통 인터페이스 (PRD 3.3)."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Protocol

Role = Literal["host", "owner", "guest", "office"]


@dataclass(frozen=True)
class Ctx:
    space: str
    epoch: int
    night: str          # YYYY-MM-DD
    now: str            # ISO8601, Asia/Seoul
    role: Role
    shop_id: str | None
    device_id: str
    version: int


class StoreReader(Protocol):
    def available(self, conn: Any, ctx: Ctx, from_code: str, kind: str,
                  exclude_id: str | None = None,
                  exclude_kinds: list[str] | None = None) -> dict: ...
    def summary(self, conn: Any, ctx: Ctx) -> dict: ...
    def candidate(self, conn: Any, ctx: Ctx) -> dict: ...


class NightPort(Protocol):
    def get_night(self, conn: Any, ctx: Ctx) -> dict: ...
    def get_pledges(self, conn: Any, ctx: Ctx) -> list[dict]: ...
    def emit(self, conn: Any, ctx: Ctx, event_type: str, payload: dict) -> None: ...


def get_night(conn: Any, ctx: Ctx) -> dict:
    """phase, confirmed_ids, stopped, crowd_level, version"""
    raise NotImplementedError


def get_pledges(conn: Any, ctx: Ctx) -> list[dict]:
    """[{shop_id, last_order, close, perk, no_show_count}]"""
    raise NotImplementedError


def emit(conn: Any, ctx: Ctx, event_type: str, payload: dict) -> None:
    """상태 변경 트랜잭션 안에서 agent_events 에 기록. 워커가 커밋 후 SKIP LOCKED 로 소비."""
    raise NotImplementedError
