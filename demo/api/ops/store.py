from __future__ import annotations

import json
from contextlib import contextmanager
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any, Iterator
from zoneinfo import ZoneInfo

from psycopg import pq
from psycopg.rows import dict_row, tuple_row

from api.collect import citydata, events, licenses, sales, subway
from api.ops import candidate as candidate_rules
from api.ops import guide as guide_rules
from api.ops import report, rules, timeline
from api.ops.guide import ShopInfo, ShopState
from core.ports import Ctx, NightPort

FIXTURE = Path(__file__).resolve().parents[2] / "fixtures" / "night.json"
SEOUL = ZoneInfo("Asia/Seoul")
VIRTUAL_SALES = "virtual"
SCOPE = "space_id = %(space)s AND epoch = %(epoch)s AND night = %(night)s"


class StaleVersion(Exception):
    def __init__(self, current: int | None):
        super().__init__("STALE_VERSION")
        self.current = current


class RouteBlocked(Exception):
    pass


class UnknownShop(Exception):
    pass


@lru_cache(maxsize=1)
def fixture() -> dict:
    return json.loads(FIXTURE.read_text("utf-8"))


@lru_cache(maxsize=1)
def shop_infos() -> dict[str, ShopInfo]:
    return {s["id"]: ShopInfo(s["id"], s["name"], s["kind"], tuple(s["tags"]),
                              s["dalbit_voucher"]) for s in fixture()["shops"]}


def require_shop(shop_id: str | None) -> ShopInfo:
    shop = shop_infos().get(shop_id or "")
    if shop is None:
        raise UnknownShop(shop_id)
    return shop


def scope(ctx: Ctx, **extra: Any) -> dict:
    return {"space": ctx.space, "epoch": ctx.epoch, "night": ctx.night, **extra}


def now_of(ctx: Ctx) -> datetime:
    return datetime.fromisoformat(ctx.now).astimezone(SEOUL)


def clock_text(value: str | time) -> str:
    if isinstance(value, time):
        return value.strftime("%H:%M")
    return value[:5]


def normalized_pledges(conn, ctx: Ctx, port: NightPort) -> list[dict]:
    return [{**p, "last_order": clock_text(p["last_order"])} for p in port.get_pledges(conn, ctx)]


def rows(conn, sql: str, params: dict) -> list[dict]:
    with conn.cursor(row_factory=dict_row) as cur:
        return cur.execute(sql, params).fetchall()


def one(conn, sql: str, params: dict | tuple) -> tuple | None:
    with conn.cursor(row_factory=tuple_row) as cur:
        return cur.execute(sql, params).fetchone()


def changed(conn, sql: str, params: dict | tuple) -> int:
    with conn.cursor(row_factory=tuple_row) as cur:
        return cur.execute(sql, params).rowcount


@contextmanager
def savepoint(conn) -> Iterator[None]:
    if not conn.autocommit and conn.info.transaction_status == pq.TransactionStatus.IDLE:
        one(conn, "SELECT 1", ())
    with conn.transaction():
        yield


def claim_request(conn, ctx: Ctx, request_id: str) -> bool:
    return changed(conn, "INSERT INTO app.requests (space_id, epoch, request_id) "
                         "VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                   (ctx.space, ctx.epoch, request_id)) == 1


def current_version(conn, ctx: Ctx) -> int | None:
    found = one(conn, f"SELECT version FROM app.nights WHERE {SCOPE}", scope(ctx))
    return found[0] if found else None


def load_states(conn, ctx: Ctx) -> dict[str, ShopState]:
    found = rows(conn, f"SELECT shop_id, state, changed_at FROM app.shop_states WHERE {SCOPE}",
                 scope(ctx))
    states = {sid: ShopState("unknown", None) for sid in shop_infos()}
    states.update({r["shop_id"]: ShopState(r["state"], r["changed_at"]) for r in found})
    return states


def alley_codes(conn, ctx: Ctx) -> frozenset[str]:
    found = rows(conn, f"SELECT code FROM app.guide_qrs WHERE {SCOPE} AND shop_id IS NOT NULL",
                 scope(ctx))
    return frozenset(shop_infos()) | {r["code"] for r in found}


def guide_inputs(conn, ctx: Ctx, port: NightPort, from_code: str) -> dict:
    return dict(night=port.get_night(conn, ctx), pledges=normalized_pledges(conn, ctx, port),
                states=load_states(conn, ctx), shops=shop_infos(), now=now_of(ctx),
                from_code=from_code, alley_codes=alley_codes(conn, ctx))


def available(conn, ctx: Ctx, port: NightPort, from_code: str, kind: str,
              exclude_id: str | None = None, exclude_kinds: list[str] | None = None) -> dict:
    return guide_rules.build_guide(**guide_inputs(conn, ctx, port, from_code), kind=kind,
                                   exclude_id=exclude_id, exclude_kinds=exclude_kinds)


def lock_night(conn, ctx: Ctx) -> None:
    one(conn, f"SELECT 1 FROM app.nights WHERE {SCOPE} FOR UPDATE", scope(ctx))


def bump_version(conn, ctx: Ctx, expected_version: int) -> int:
    bumped = one(conn, f"UPDATE app.nights SET version = version + 1 WHERE {SCOPE} "
                       "AND version = %(expected)s RETURNING version",
                 scope(ctx, expected=expected_version))
    if bumped is None:
        raise StaleVersion(current_version(conn, ctx))
    return bumped[0]


def write_state(conn, ctx: Ctx, shop_id: str, state: str) -> tuple[str, datetime]:
    changed(conn, "INSERT INTO app.shop_states (space_id, epoch, night, shop_id, state, "
                  "changed_at) VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, 'unknown', "
                  "%(at)s) ON CONFLICT DO NOTHING", scope(ctx, shop=shop_id, at=now_of(ctx)))
    previous = one(conn, f"SELECT state FROM app.shop_states WHERE {SCOPE} "
                         "AND shop_id = %(shop)s FOR UPDATE", scope(ctx, shop=shop_id))[0]
    rules.check_transition(previous, state)
    changed_at = now_of(ctx)
    changed(conn, f"UPDATE app.shop_states SET state = %(state)s, changed_at = %(at)s "
                  f"WHERE {SCOPE} AND shop_id = %(shop)s",
            scope(ctx, shop=shop_id, state=state, at=changed_at))
    return previous, changed_at


def selectors_of(conn, ctx: Ctx, shop_id: str) -> list[dict]:
    return rows(conn, f"""
        SELECT device_id, from_code FROM (
            SELECT DISTINCT ON (device_id) id, device_id, to_shop, from_code, created_at
            FROM app.link_logs WHERE {SCOPE} AND step = 'select'
            ORDER BY device_id, id DESC) latest
        WHERE to_shop = %(shop)s
        AND NOT EXISTS (
            SELECT 1 FROM app.link_logs later WHERE later.space_id = %(space)s
            AND later.epoch = %(epoch)s AND later.night = %(night)s
            AND later.device_id = latest.device_id AND later.id > latest.id
            AND later.step = 'arrive')
        AND NOT EXISTS (
            SELECT 1 FROM app.search_logs lost WHERE lost.space_id = %(space)s
            AND lost.epoch = %(epoch)s AND lost.night = %(night)s
            AND lost.device_id = latest.device_id AND lost.lost_shop = %(shop)s
            AND lost.created_at >= latest.created_at)
        ORDER BY device_id""", scope(ctx, shop=shop_id))


def mark_lost(conn, ctx: Ctx, device_id: str, shop: ShopInfo, unmet: bool) -> None:
    changed(conn,
            "INSERT INTO app.search_logs (space_id, epoch, night, device_id, kind, result, "
            "unmet, lost_shop, created_at) VALUES (%(space)s, %(epoch)s, %(night)s, "
            "%(device)s, %(kind)s, 'lost', %(unmet)s, %(shop)s, clock_timestamp()) "
            "ON CONFLICT (space_id, epoch, night, device_id, kind) DO UPDATE SET "
            "result = 'lost', unmet = app.search_logs.unmet OR EXCLUDED.unmet, "
            "lost_shop = EXCLUDED.lost_shop, created_at = clock_timestamp()",
            scope(ctx, device=device_id, kind=shop.kind, unmet=unmet, shop=shop.id))


def lose_selections(conn, ctx: Ctx, port: NightPort, shop: ShopInfo) -> list[dict]:
    if guide_rules.guide_status(port.get_night(conn, ctx), now_of(ctx)) != "active":
        return []
    lost = []
    for selection in selectors_of(conn, ctx, shop.id):
        from_code = selection["from_code"] or ""
        unmet_kind = guide_rules.unmet_kind_after_change(
            shop.id, "full", shops=shop_infos(),
            guide_args=guide_inputs(conn, ctx, port, from_code))
        mark_lost(conn, ctx, selection["device_id"], shop, unmet_kind is not None)
        lost.append({"device_id": selection["device_id"], "from": from_code,
                     "unmet_kind": unmet_kind})
    return lost


def set_state(conn, ctx: Ctx, port: NightPort, shop_id: str, state: str) -> dict:
    shop = require_shop(shop_id)
    with savepoint(conn):
        lock_night(conn, ctx)
        previous, changed_at = write_state(conn, ctx, shop_id, state)
        lost = []
        if previous == "open" and state in rules.UNAVAILABLE_STATES:
            lost = lose_selections(conn, ctx, port, shop)
        port.emit(conn, ctx, "shop_state", {"shop_id": shop_id, "state": state, "lost": lost})
    return {"shop_id": shop_id, "state": state, "changed_at": changed_at, "lost": lost}


def change_state(conn, ctx: Ctx, port: NightPort, *, shop_id: str, state: str,
                 expected_version: int) -> tuple[dict, int]:
    require_shop(shop_id)
    with savepoint(conn):
        version = bump_version(conn, ctx, expected_version)
        result = set_state(conn, ctx, port, shop_id, state)
    return {k: result[k] for k in ("shop_id", "state", "changed_at")}, version


def search(conn, ctx: Ctx, port: NightPort, from_code: str, kind: str) -> dict:
    inputs = guide_inputs(conn, ctx, port, from_code)
    result = guide_rules.build_guide(**inputs, kind=kind)
    outcome, reasons = guide_rules.search_result(
        result, night=inputs["night"], states=inputs["states"], shops=inputs["shops"],
        kind=kind, pledges=inputs["pledges"], now=inputs["now"], walk_min=result["walk_min"])
    counted = False
    if outcome != "blocked":
        counted = changed(
            conn,
            "INSERT INTO app.search_logs (space_id, epoch, night, device_id, kind, result, "
            "unmet, created_at) VALUES (%(space)s, %(epoch)s, %(night)s, %(device)s, %(kind)s, "
            "%(result)s, %(unmet)s, clock_timestamp()) "
            "ON CONFLICT (space_id, epoch, night, device_id, kind) DO UPDATE SET "
            "result = 'unmet', unmet = true "
            "WHERE EXCLUDED.unmet AND NOT app.search_logs.unmet "
            "AND app.search_logs.result <> 'lost'",
            scope(ctx, device=ctx.device_id, kind=kind, result=outcome,
                  unmet=outcome == "unmet")) == 1
    return {**result, "result": outcome, "reasons": reasons, "counted": counted}


def stored_arrival(conn, ctx: Ctx, to_shop: str) -> tuple | None:
    return one(conn, f"SELECT attributed_from FROM app.link_logs WHERE {SCOPE} "
                     "AND device_id = %(device)s AND step = 'arrive' AND to_shop = %(shop)s",
               scope(ctx, device=ctx.device_id, shop=to_shop))


def link(conn, ctx: Ctx, port: NightPort, *, step: str, from_code: str, to_shop: str) -> dict:
    require_shop(to_shop)
    if step == "route" and port.get_night(conn, ctx).get("stopped"):
        raise RouteBlocked()
    if step == "arrive":
        earlier = stored_arrival(conn, ctx, to_shop)
        if earlier is not None:
            return {"counted": False, "attributed_from": earlier[0], "to_shop": to_shop,
                    "map_url": None}
        route = one(conn, f"SELECT from_code FROM app.link_logs WHERE {SCOPE} "
                          "AND device_id = %(device)s AND step = 'route' AND to_shop = %(shop)s "
                          "ORDER BY id DESC LIMIT 1",
                    scope(ctx, device=ctx.device_id, shop=to_shop))
        attributed = route[0] if route else None
    else:
        attributed = from_code
    counted = changed(
        conn,
        "INSERT INTO app.link_logs (space_id, epoch, night, device_id, step, from_code, "
        "to_shop, attributed_from, created_at) VALUES (%(space)s, %(epoch)s, %(night)s, "
        "%(device)s, %(step)s, %(from)s, %(shop)s, %(attr)s, clock_timestamp()) "
        "ON CONFLICT DO NOTHING",
        scope(ctx, device=ctx.device_id, step=step, **{"from": from_code},
              shop=to_shop, attr=attributed)) == 1
    return {"counted": counted, "attributed_from": attributed, "to_shop": to_shop,
            "map_url": None}


def stored_sales(conn, ctx: Ctx) -> dict | None:
    found = one(conn, f"SELECT outcome FROM app.sales_logs WHERE {SCOPE} AND shop_id = %(shop)s",
                scope(ctx, shop=ctx.shop_id))
    return {"outcome": found[0]} if found else None


def record_sales(conn, ctx: Ctx, port: NightPort, *, low: int, high: int) -> dict:
    require_shop(ctx.shop_id)
    pledge = next((p for p in normalized_pledges(conn, ctx, port)
                   if p["shop_id"] == ctx.shop_id), {})
    target = pledge.get("target")
    outcome = rules.sales_outcome(low, high, target) if target is not None else "uncertain"
    changed(conn,
            "INSERT INTO app.sales_logs (space_id, epoch, night, shop_id, low, high, outcome) "
            "VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, %(low)s, %(high)s, %(outcome)s) "
            "ON CONFLICT (space_id, epoch, night, shop_id) DO UPDATE SET low = EXCLUDED.low, "
            "high = EXCLUDED.high, outcome = EXCLUDED.outcome",
            scope(ctx, shop=ctx.shop_id, low=low, high=high, outcome=outcome))
    return {"outcome": outcome}


def fill_virtual_sales(conn, ctx: Ctx, confirmed: list[str]) -> None:
    states = load_states(conn, ctx)
    for shop_id, sales_range in fixture()["virtual_sales"].items():
        if shop_id in confirmed and states[shop_id].state in report.FULFILLED_STATES:
            changed(conn,
                    "INSERT INTO app.sales_logs (space_id, epoch, night, shop_id, low, high, "
                    "outcome) VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, %(low)s, "
                    "%(high)s, %(outcome)s) ON CONFLICT DO NOTHING",
                    scope(ctx, shop=shop_id, outcome=VIRTUAL_SALES, **sales_range))


def finished_nights(conn, ctx: Ctx) -> list[dict]:
    return rows(conn, """SELECT epoch, night FROM app.nights
        WHERE space_id = %(space)s AND phase = 'finished'
        ORDER BY night DESC, epoch DESC""", scope(ctx))


def finished_night(conn, ctx: Ctx) -> dict | None:
    return next(iter(rows(conn, f"""SELECT demo_now, version FROM app.nights
        WHERE {SCOPE} AND phase = 'finished'""", scope(ctx))), None)


def night_events(conn, ctx: Ctx) -> list[dict]:
    return rows(conn, f"""SELECT event_type, payload, created_at FROM app.agent_events
        WHERE {SCOPE} AND event_type IN ('opening', 'shop_state') ORDER BY id""", scope(ctx))


def night_summary(conn, ctx: Ctx, port: NightPort, *, share_url: str | None = None,
                  crowd: dict | None = None) -> dict | None:
    night = port.get_night(conn, ctx)
    if night is None:
        return None
    links = rows(conn, f"SELECT device_id, step, to_shop, created_at FROM app.link_logs "
                       f"WHERE {SCOPE} ORDER BY id", scope(ctx))
    if ctx.role == "owner":
        return report.owner_report(ctx.shop_id or "", links)
    searches = rows(conn, f"SELECT device_id, kind, result, unmet, lost_shop, created_at "
                          f"FROM app.search_logs WHERE {SCOPE} ORDER BY created_at", scope(ctx))
    sales_rows = rows(conn, f"SELECT low, high FROM app.sales_logs WHERE {SCOPE}", scope(ctx))
    states = {sid: s.state for sid, s in load_states(conn, ctx).items()}
    return report.office_report(
        night=night, shop_names={k: v.name for k, v in shop_infos().items()},
        states=states, searches=searches, links=links, sales=sales_rows,
        share_url=share_url, crowd=crowd,
        timeline=timeline.night_timeline(
            night=ctx.night, phase=night["phase"], confirmed=list(night["confirmed_ids"] or []),
            last_orders={p["shop_id"]: p["last_order"]
                         for p in normalized_pledges(conn, ctx, port)},
            events=night_events(conn, ctx), searches=searches, links=links))


SUBWAY_SOURCE = "서울특별시 행정동별 지하철 총 승차 승객수(OA-21224), 화양동 21~24시"


def subway_nights(conn, mode: str) -> dict[date, float]:
    found = rows(conn, "SELECT observed_at, payload FROM public_data.seoul_subway "
                       "WHERE source_id = %(source)s AND area_id = %(area)s AND mode = %(mode)s",
                 {"source": subway.SOURCE_ID, "area": subway.HWAYANG, "mode": mode})
    return {r["observed_at"].astimezone(SEOUL).date(): r["payload"]["night"] for r in found}


def nearby_events(conn, night: date) -> list[dict]:
    found = rows(conn, "SELECT payload FROM public_data.seoul_events WHERE source_id = %(source)s "
                       "AND observed_at = %(day)s",
                 {"source": events.SOURCE_ID, "day": f"{night.isoformat()}T00:00:00+09:00"})
    return [r["payload"] for r in found if events.nearby_single_day(r["payload"])]


def fixture_candidate() -> dict:
    snapshot = fixture()["candidate"]
    return {**snapshot, "source": f"{SUBWAY_SOURCE}, {snapshot['as_of']}까지 8주(저장된 시연값)"}


def with_event(found: dict, conn, night: date) -> dict:
    nearby = nearby_events(conn, night)
    if not nearby:
        return found
    titles = ", ".join(sorted(e["TITLE"] for e in nearby)[:2])
    return {**found, "event": True,
            "source": f"{found['source']}; 서울시 문화행사 정보(OA-15486) 건대입구역 1km 안 하루 행사: {titles}"}


def reference_day(nights: dict[date, float], ctx: Ctx, mode: str) -> date | None:
    if mode == "snapshot":
        return date.fromisoformat(fixture()["candidate"]["as_of"])
    return max((day for day in nights if day <= now_of(ctx).date()), default=None)


def candidate_nights(conn, ctx: Ctx, mode: str = "snapshot") -> list[date]:
    nights = subway_nights(conn, mode)
    as_of = reference_day(nights, ctx, mode)
    measured = None if as_of is None else candidate_rules.weekday_ratios(nights, as_of)
    ratios = fixture()["weekday_ratios"] if measured is None else [round(r, 3) for r in measured]
    days = candidate_rules.calendar_days(now_of(ctx).date())
    event_days = {day for day in days if nearby_events(conn, day)}
    return candidate_rules.candidate_nights(days, ratios, event_days)


def candidate(conn, ctx: Ctx, mode: str = "snapshot") -> dict:
    nights = subway_nights(conn, mode)
    as_of = reference_day(nights, ctx, mode)
    night = date.fromisoformat(ctx.night)
    ratio = None if as_of is None else candidate_rules.night_ratio(nights, night, as_of)
    if ratio is None:
        return with_event(fixture_candidate(), conn, night)
    start = as_of - timedelta(days=candidate_rules.WINDOW_WEEKS * 7 - 1)
    return with_event({"ratio": ratio, "event": False, "as_of": as_of.isoformat(), "mode": mode,
                       "source": f"{SUBWAY_SOURCE}, {start.isoformat()}~{as_of.isoformat()}"},
                      conn, night)


def crowd_summary(conn, ctx: Ctx, port: NightPort, mode: str = "snapshot") -> dict:
    return {"crowd_level": (port.get_night(conn, ctx) or {}).get("crowd_level", ""),
            "subway_ratio": candidate(conn, ctx, mode)["ratio"],
            "as_of": now_of(ctx).isoformat()}


TICKET_SERVICE = {"korean": "CS100001", "snack": "CS100008", "cafe": "CS100010"}
TICKET_SOURCE = "서울특별시 상권분석서비스(추정매출-상권, OA-15572), 화양사거리 21~24시"


def ticket_evidence(conn, kind: str = "korean", mode: str = "snapshot") -> dict:
    service = TICKET_SERVICE.get(kind)
    found = None if service is None else one(
        conn, "SELECT payload FROM public_data.seoul_sales_qq WHERE source_id = %s "
              "AND area_id = %s AND row_key = %s AND mode = %s ORDER BY observed_at DESC LIMIT 1",
        (sales.SALES[0], sales.HWAYANG_ALLEY, service, mode))
    if found is not None:
        row = found[0]
        value = rules.ticket(row["night_amount"], row["night_count"])
        if value is not None:
            return {"kind": kind, "ticket": value, "amount": row["night_amount"],
                    "count": row["night_count"], "quarter": row["quarter"],
                    "source": f"{TICKET_SOURCE}, {row['quarter'][:4]}년 {row['quarter'][4]}분기"}
    return {"kind": kind, "ticket": fixture()["cost"]["ticket"], "amount": None, "count": None,
            "quarter": None, "source": f"{TICKET_SOURCE}, 2026년 2분기(저장된 시연값)"}


def turn_away(conn, ctx: Ctx, delta: int) -> dict:
    require_shop(ctx.shop_id)
    changed(conn, "INSERT INTO app.shop_states (space_id, epoch, night, shop_id, state, "
                  "changed_at) VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, 'unknown', "
                  "%(at)s) ON CONFLICT DO NOTHING", scope(ctx, shop=ctx.shop_id, at=now_of(ctx)))
    total = one(conn, f"UPDATE app.shop_states SET turned_away = GREATEST(0, "
                      f"COALESCE(turned_away, 0) + %(delta)s) WHERE {SCOPE} "
                      "AND shop_id = %(shop)s RETURNING turned_away",
                scope(ctx, shop=ctx.shop_id, delta=delta))
    return {"total": total[0]}


def turned_away_total(conn, ctx: Ctx) -> int:
    found = one(conn, f"SELECT turned_away FROM app.shop_states WHERE {SCOPE} "
                      "AND shop_id = %(shop)s", scope(ctx, shop=ctx.shop_id))
    return (found[0] or 0) if found else 0


def crowd_status(conn, ctx: Ctx, area: str = "POI015") -> dict | None:
    found = one(conn, "SELECT payload FROM public_data.seoul_citydata WHERE source_id = %s "
                      "AND area_id = %s AND observed_at <= %s "
                      "ORDER BY observed_at DESC LIMIT 1",
                (citydata.SOURCE_ID, area, now_of(ctx)))
    return citydata.latest_view(found[0] if found else None, now_of(ctx))


def alley_stores(conn, mode: str = "snapshot") -> list[dict]:
    found = rows(conn, "WITH latest AS (SELECT source_id, max(observed_at) AS observed_at "
                       "FROM public_data.ingest_manifest WHERE source_id = ANY(%(feeds)s) "
                       "AND area_id = %(area)s AND mode = %(mode)s AND error IS NULL "
                       "GROUP BY source_id) "
                       "SELECT l.payload FROM public_data.seoul_licenses l JOIN latest USING "
                       "(source_id, observed_at) WHERE l.area_id = %(area)s AND l.mode = %(mode)s",
                 {"feeds": list(licenses.FEEDS), "area": licenses.AREA_ID, "mode": mode})
    return sorted((r["payload"] for r in found), key=lambda s: (s["kind"], s["name"], s["id"]))
