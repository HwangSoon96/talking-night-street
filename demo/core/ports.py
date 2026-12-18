"""A 제공 공통 인터페이스 (PRD 3.3)."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Protocol

Role = Literal["host", "owner", "guest", "office"]


@dataclass(frozen=True)
class Ctx:
    space: str
    epoch: int
    night: str
    now: str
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


def key(ctx):
    return ctx.space, ctx.epoch, ctx.night


def get_night(conn: Any, ctx: Ctx) -> dict:
    from psycopg.rows import dict_row
    with conn.cursor(row_factory=dict_row) as cur:
        return cur.execute(
            """SELECT phase,confirmed_ids,stopped,rainy,crowd_level,version
               FROM app.nights WHERE (space_id,epoch,night)=(%s,%s,%s)""", key(ctx)
        ).fetchone()


def get_pledges(conn: Any, ctx: Ctx) -> list[dict]:
    from core.engine import break_even
    from core.schemas import Cost
    from psycopg.rows import dict_row
    with conn.cursor(row_factory=dict_row) as cur:
        pledges = cur.execute(
            """SELECT shop_id,to_char(last_order,'HH24:MI') AS last_order,
                      to_char(close,'HH24:MI') AS close,perk,no_show_count,cost
               FROM app.pledges WHERE (space_id,epoch,night)=(%s,%s,%s)""", key(ctx)
        ).fetchall()
    for pledge in pledges:
        pledge["target"] = break_even(Cost(**pledge.pop("cost")))[0]
    return pledges


def emit(conn: Any, ctx: Ctx, event_type: str, payload: dict) -> None:
    from psycopg.types.json import Jsonb
    conn.execute(
        """INSERT INTO app.agent_events(space_id,epoch,night,event_type,payload)
           VALUES (%s,%s,%s,%s,%s)""",
        (*key(ctx), event_type, Jsonb({**payload, "device_id": ctx.device_id})),
    )
