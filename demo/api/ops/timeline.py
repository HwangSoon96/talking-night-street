from __future__ import annotations

from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from api.ops import report

SEOUL = ZoneInfo("Asia/Seoul")
STARTS_AT = time(22, 0)
LENGTH = timedelta(hours=2)
NOON = 12
STARTED_PHASES = ("operating", "finished")


def night_bounds(night: str) -> tuple[datetime, datetime]:
    start = datetime.combine(date.fromisoformat(night), STARTS_AT, SEOUL)
    return start, start + LENGTH


def last_order_at(night: str, clock: str) -> datetime:
    at = time.fromisoformat(clock)
    day = date.fromisoformat(night) + timedelta(days=at.hour < NOON)
    return datetime.combine(day, at, SEOUL)


class DemoClock:
    def __init__(self, opening: dict, ends_at: datetime):
        self.recorded_at = opening["created_at"]
        self.shown_at = datetime.fromisoformat(opening["payload"]["at"]).astimezone(SEOUL)
        self.ends_at = ends_at

    def started(self, recorded_at: datetime) -> bool:
        return recorded_at >= self.recorded_at

    def shown(self, recorded_at: datetime) -> datetime:
        elapsed = max(recorded_at - self.recorded_at, timedelta(0))
        return min(self.shown_at + elapsed, self.ends_at)


def open_spans(changes: list[dict], clock: DemoClock, closes_at: datetime,
               finished: bool) -> list[dict]:
    spans, opened = [], None

    def close(at: datetime) -> None:
        end = min(at, closes_at)
        if opened < end:
            spans.append({"from": opened.isoformat(), "to": end.isoformat()})

    for change in changes:
        at = clock.shown(change["created_at"])
        if change["payload"]["state"] == "open":
            opened = opened or at
        elif opened:
            close(at)
            opened = None
    if opened and finished:
        close(closes_at)
    elif opened and opened < closes_at:
        spans.append({"from": opened.isoformat(), "to": None})
    return spans


def loss_reason(loss: dict, changes: list[dict]) -> str | None:
    earlier = [c["payload"]["state"] for c in changes if c["created_at"] <= loss["created_at"]]
    return earlier[-1] if earlier and earlier[-1] in ("full", "soldout", "closed") else None


def unmet_events(searches: list[dict], changes: dict[str, list[dict]]) -> list[tuple]:
    return [(row["created_at"], "unmet", row["lost_shop"],
             loss_reason(row, changes.get(row["lost_shop"], [])))
            for row in searches if row["unmet"] and row["lost_shop"]]


def visit_events(searches: list[dict], links: list[dict]) -> list[tuple]:
    recovered = [arrival for row in searches if row["lost_shop"]
                 for arrival in report.recovery_arrivals(row, links)]
    return [(row["created_at"],
             "alternative_arrive" if row["step"] == "arrive" and row in recovered else row["step"],
             row["to_shop"], None)
            for row in links if row["step"] in ("route", "arrive")]


def night_timeline(*, night: str, phase: str, confirmed: list[str], last_orders: dict[str, str],
                   events: list[dict], searches: list[dict], links: list[dict]) -> dict | None:
    starts_at, ends_at = night_bounds(night)
    opening = next((e for e in events if e["event_type"] == "opening"), None)
    if phase in STARTED_PHASES and opening is None:
        return None
    clock = DemoClock(opening, ends_at) if opening else None
    changes: dict[str, list[dict]] = {}
    for event in events:
        if event["event_type"] == "shop_state":
            changes.setdefault(event["payload"]["shop_id"], []).append(event)

    def spans(sid: str) -> list[dict]:
        if clock is None:
            return []
        closes_at = min(last_order_at(night, last_orders[sid]), ends_at)
        return open_spans(changes.get(sid, []), clock, closes_at, phase == "finished")

    happened = []
    if clock:
        happened = unmet_events(searches, changes)
        if len(confirmed) >= report.MIN_SHOPS_FOR_SHOP_COUNTS:
            happened += visit_events(searches, links)
    return {
        "from": starts_at.isoformat(), "to": ends_at.isoformat(),
        "shops": [{"id": sid, "last_order": last_orders[sid], "open_spans": spans(sid)}
                  for sid in confirmed if sid in last_orders],
        "events": [{"at": clock.shown(at).isoformat(), "type": kind, "shop_id": sid,
                    "reason": reason}
                   for at, kind, sid, reason in sorted(happened, key=lambda e: e[0])
                   if clock.started(at)],
    }
