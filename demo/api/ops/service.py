from __future__ import annotations

import os
from datetime import date
from typing import Any

from api.ops import guide, store
from core import ports
from core.ports import Ctx


class CorePort:
    def get_night(self, conn: Any, ctx: Ctx) -> dict:
        return ports.get_night(conn, ctx)

    def get_pledges(self, conn: Any, ctx: Ctx) -> list[dict]:
        return ports.get_pledges(conn, ctx)

    def emit(self, conn: Any, ctx: Ctx, event_type: str, payload: dict) -> None:
        ports.emit(conn, ctx, event_type, payload)


PORT = CorePort()


def available(conn: Any, ctx: Ctx, from_code: str, kind: str,
              exclude_id: str | None = None,
              exclude_kinds: list[str] | None = None) -> dict:
    return store.available(conn, ctx, PORT, from_code, kind, exclude_id, exclude_kinds)


def recommendation_facts(shop_id: str, lost_id: str) -> list[str]:
    shops = store.shop_infos()
    return guide.recommendation_facts(shops[shop_id], shops[lost_id])


def summary(conn: Any, ctx: Ctx) -> dict:
    return store.night_summary(conn, ctx, PORT,
                               crowd=store.crowd_summary(conn, ctx, PORT, data_mode()))


def fill_virtual_sales(conn: Any, ctx: Ctx, confirmed: list[str]) -> None:
    store.fill_virtual_sales(conn, ctx, confirmed)


def data_mode() -> str:
    return os.getenv("DATA_MODE", "snapshot")


def candidate(conn: Any, ctx: Ctx) -> dict:
    return store.candidate(conn, ctx, data_mode())


def candidate_nights(conn: Any, ctx: Ctx) -> list[date]:
    return store.candidate_nights(conn, ctx, data_mode())


def set_state(conn: Any, ctx: Ctx, shop_id: str, state: str) -> dict:
    return store.set_state(conn, ctx, PORT, shop_id, state)
