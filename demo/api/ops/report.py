from __future__ import annotations

from collections import Counter

MIN_SHOPS_FOR_SHOP_COUNTS = 3
MIN_REPORTS_FOR_ALLEY_SALES = 3
FULFILLED_STATES = frozenset({"open", "full", "soldout", "closed"})


def after_loss(row: dict, lost: dict) -> bool:
    if row.get("created_at") is None or lost.get("created_at") is None:
        return True
    return row["created_at"] >= lost["created_at"]


def alternative_sessions(lost: list[dict], links: list[dict]) -> tuple[int, int]:
    by_device = {row["device_id"]: row for row in lost}
    lost_shop = {device: row["lost_shop"] for device, row in by_device.items()}
    routed = {
        (row["device_id"], row["to_shop"]) for row in links
        if row["step"] == "route" and row["device_id"] in by_device
        and after_loss(row, by_device[row["device_id"]])
    }
    reached = {
        row["device_id"] for row in links
        if row["step"] == "arrive" and row["device_id"] in lost_shop
        and row["to_shop"] != lost_shop[row["device_id"]]
        and (row["device_id"], row["to_shop"]) in routed
    }
    return len(lost_shop), len(reached)


def alley_sales(sales: list[dict]) -> dict | None:
    if len(sales) < MIN_REPORTS_FOR_ALLEY_SALES:
        return None
    return {"low": sum(r["low"] for r in sales), "high": sum(r["high"] for r in sales)}


def fulfillment(phase: str, confirmed: list[str], states: dict[str, str]) -> float | None:
    if phase != "finished" or not confirmed:
        return None
    done = sum(1 for sid in confirmed if states.get(sid) in FULFILLED_STATES)
    return round(done / len(confirmed), 4)


def office_report(*, night: dict, shop_names: dict[str, str], states: dict[str, str],
                  searches: list[dict], links: list[dict], sales: list[dict],
                  share_url: str | None, crowd: dict | None) -> dict:
    confirmed = list(night.get("confirmed_ids") or [])
    arrivals = [row for row in links if row["step"] == "arrive"]
    lost = [row for row in searches if row.get("lost_shop")]
    denominator, numerator = alternative_sessions(lost, links)
    by_shop = None
    if len(confirmed) >= MIN_SHOPS_FOR_SHOP_COUNTS:
        counts = Counter(row["to_shop"] for row in arrivals)
        by_shop = {sid: counts.get(sid, 0) for sid in confirmed}
    return {
        "phase": night["phase"],
        "confirmed_shops": [{"id": sid, "name": shop_names.get(sid, sid)} for sid in confirmed],
        "share_url": share_url,
        "routes": sum(1 for row in links if row["step"] == "route"),
        "arrivals": len(arrivals),
        "unmet": dict(sorted(Counter(r["kind"] for r in searches if r["unmet"]).items())),
        "unknown": sum(1 for r in searches if r["result"] == "unknown"),
        "lost_sessions": denominator,
        "alternative_arrivals": numerator,
        "alternative_rate": round(numerator / denominator, 4) if denominator else None,
        "fulfillment_rate": fulfillment(night["phase"], confirmed, states),
        "alley_sales_total": alley_sales(sales),
        "night_crowd_summary": crowd,
        "by_shop": by_shop,
    }


def owner_report(shop_id: str, links: list[dict]) -> dict:
    mine = [row for row in links if row["to_shop"] == shop_id]
    return {
        "shop_id": shop_id,
        "routes": sum(1 for row in mine if row["step"] == "route"),
        "arrivals": sum(1 for row in mine if row["step"] == "arrive"),
    }
