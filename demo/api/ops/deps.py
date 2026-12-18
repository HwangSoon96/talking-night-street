from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from core.ports import Ctx, NightPort


@dataclass
class OpsSession:
    conn: Any
    ctx: Ctx
    port: NightPort
    share_url: str | None = None


def ops_session() -> OpsSession | None:
    return None
