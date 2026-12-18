from __future__ import annotations

from collections import Counter

MIN_SHOPS_FOR_SHOP_COUNTS = 3
MIN_REPORTS_FOR_ALLEY_SALES = 3
FULFILLED_STATES = frozenset({"open", "full", "soldout", "closed"})


def later(row: dict, earlier: dict) -> bool:
    if row.get("created_at") is None or earlier.get("created_at") is None:
        return True
    return row["created_at"] >= earlier["created_at"]


def recovery_arrivals(loss: dict, links: list[dict]) -> list[dict]:
    device = loss["device_id"]
    routes = [r for r in links if r["device_id"] == device and r["step"] == "route"
              and r["to_shop"] != loss["lost_shop"] and later(r, loss)]
    return [a for a in links if a["device_id"] == device and a["step"] == "arrive"
            and any(a["to_shop"] == r["to_shop"] and later(a, r) for r in routes)]


def alternative_sessions(lost: list[dict], links: list[dict]) -> tuple[int, int]:
    devices = {row["device_id"] for row in lost}
    reached = {row["device_id"] for row in lost if recovery_arrivals(row, links)}
    return len(devices), len(reached)


def alley_sales(sales: list[dict]) -> dict | None:
    if len(sales) < MIN_REPORTS_FOR_ALLEY_SALES:
        return None
    return {"low": sum(r["low"] for r in sales), "high": sum(r["high"] for r in sales)}


def fulfillment(phase: str, confirmed: list[str], states: dict[str, str]) -> float | None:
    if phase != "finished" or not confirmed:
        return None
    done = sum(1 for sid in confirmed if states.get(sid) in FULFILLED_STATES)
    return round(done / len(confirmed), 4)


def phones(links: list[dict], step: str) -> int:
    return len({row["device_id"] for row in links if row["step"] == step})


def office_report(*, night: dict, shop_names: dict[str, str], states: dict[str, str],
                  searches: list[dict], links: list[dict], sales: list[dict],
                  share_url: str | None, crowd: dict | None,
                  timeline: dict | None = None) -> dict:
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
        "routes": phones(links, "route"),
        "arrivals": phones(links, "arrive"),
        "unmet": dict(sorted(Counter(r["kind"] for r in searches if r["unmet"]).items())),
        "unknown": sum(1 for r in searches if r["result"] == "unknown"),
        "lost_sessions": denominator,
        "alternative_arrivals": numerator,
        "alternative_rate": round(numerator / denominator, 4) if denominator else None,
        "fulfillment_rate": fulfillment(night["phase"], confirmed, states),
        "alley_sales_total": alley_sales(sales),
        "night_crowd_summary": crowd,
        "by_shop": by_shop,
        "timeline": timeline,
    }


def owner_report(shop_id: str, links: list[dict]) -> dict:
    mine = [row for row in links if row["to_shop"] == shop_id]
    return {
        "shop_id": shop_id,
        "routes": phones(mine, "route"),
        "arrivals": phones(mine, "arrive"),
    }
