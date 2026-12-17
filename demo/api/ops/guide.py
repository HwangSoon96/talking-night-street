from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from api.ops import rules


@dataclass(frozen=True)
class ShopInfo:
    id: str
    name: str
    kind: str
    tags: tuple[str, ...]
    dalbit_voucher: bool


@dataclass(frozen=True)
class ShopState:
    state: str
    changed_at: datetime | None


def guide_status(night: dict, now: datetime) -> str:
    if night.get("stopped"):
        return "stopped"
    if night.get("phase") != "operating":
        return "not_operating"
    if not rules.guide_hours(now):
        return "outside_hours"
    return "active"


def matches(shop: ShopInfo, kind: str) -> bool:
    return kind in ("any", shop.kind) or kind in shop.tags


def build_guide(*, night: dict, pledges: list[dict], states: dict[str, ShopState],
                shops: dict[str, ShopInfo], now: datetime, from_code: str, kind: str,
                exclude_id: str | None = None, exclude_kinds: list[str] | None = None,
                alley_codes: frozenset[str] = frozenset()) -> dict:
    walk = rules.walk_minutes(from_code, alley_codes)
    status = guide_status(night, now)
    confirmed = set(night.get("confirmed_ids") or [])
    skip_kinds = set(exclude_kinds or [])
    items = []
    if status == "active":
        for pledge in pledges:
            shop = shops.get(pledge["shop_id"])
            state = states.get(pledge["shop_id"])
            if (shop is None or state is None or shop.id not in confirmed
                    or state.state != "open" or shop.id == exclude_id
                    or shop.kind in skip_kinds or not matches(shop, kind)
                    or not rules.can_order(now, walk, pledge["last_order"])):
                continue
            opened = state.changed_at or now
            items.append({
                "id": shop.id, "name": shop.name, "kind": shop.kind,
                "dalbit_voucher": shop.dalbit_voucher, "perk": pledge.get("perk"),
                "last_order": pledge["last_order"],
                "confirmed_at": opened.astimezone(now.tzinfo).strftime("%H:%M"),
                "margin_min": rules.margin_minutes(now, walk, pledge["last_order"]),
            })
    items.sort(key=lambda item: (-item["margin_min"], item["id"]))
    return {"status": status, "from": from_code, "kind": kind, "walk_min": walk,
            "crowd": night.get("crowd_level", ""), "items": items}
