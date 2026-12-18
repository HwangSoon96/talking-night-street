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


def likeness(shop: ShopInfo, lost: ShopInfo | None) -> tuple[bool, int]:
    if lost is None:
        return False, 0
    return shop.kind == lost.kind, len(set(shop.tags) & set(lost.tags))


def recommendation_facts(shop: ShopInfo, lost: ShopInfo) -> list[str]:
    same_kind, _ = likeness(shop, lost)
    if same_kind:
        return [f"{shop.id}.same_kind"]
    shared = [f"{shop.id}.shared_{tag}" for tag in lost.tags if tag in shop.tags]
    return shared or [f"{shop.id}.most_time"]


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
    lost = shops.get(exclude_id) if exclude_id else None

    def recommended_first(item: dict) -> tuple:
        same_kind, shared_tags = likeness(shops[item["id"]], lost)
        return not same_kind, -shared_tags, -item["margin_min"], item["id"]

    items.sort(key=recommended_first)
    return {"status": status, "from": from_code, "kind": kind, "walk_min": walk,
            "crowd": night.get("crowd_level", ""), "items": items}


def search_result(guide: dict, *, night: dict, states: dict[str, ShopState],
                  shops: dict[str, ShopInfo], kind: str, pledges: list[dict] | None = None,
                  now: datetime | None = None, walk_min: int | None = None
                  ) -> tuple[str, list[str]]:
    if guide["items"]:
        return "found", []
    if guide["status"] != "active":
        return "blocked", [guide["status"]]
    confirmed = set(night.get("confirmed_ids") or [])
    last_orders = {p["shop_id"]: p["last_order"] for p in pledges or []}
    unconfirmed = sorted(
        sid for sid, shop in shops.items()
        if sid in confirmed and matches(shop, kind)
        and states.get(sid, ShopState("unknown", None)).state == "unknown"
        and (now is None or walk_min is None or sid not in last_orders
             or rules.can_order(now, walk_min, last_orders[sid]))
    )
    if unconfirmed:
        return "unknown", [f"{sid}.unknown" for sid in unconfirmed]
    return "unmet", [f"{kind}.none"]


def unmet_kind_after_change(shop_id: str, new_state: str, *, shops: dict[str, ShopInfo],
                            guide_args: dict) -> str | None:
    shop = shops.get(shop_id)
    if shop is None or new_state not in rules.UNAVAILABLE_STATES:
        return None
    same_kind = build_guide(**dict(guide_args, shops=shops, kind=shop.kind, exclude_id=shop_id))
    return None if same_kind["items"] else shop.kind
