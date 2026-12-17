from __future__ import annotations

import json
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any

from psycopg.rows import dict_row

from zoneinfo import ZoneInfo

from api.collect import sales, subway
from api.ops import candidate as candidate_rules
from api.ops import guide as guide_rules
from api.ops import report, rules
from api.ops.guide import ShopInfo, ShopState
from core.ports import Ctx, NightPort

FIXTURE = Path(__file__).resolve().parents[2] / "fixtures" / "night.json"
SEOUL = ZoneInfo("Asia/Seoul")
SCOPE = "space_id = %(space)s AND epoch = %(epoch)s AND night = %(night)s"


class StaleVersion(Exception):
    def __init__(self, current: int | None):
        super().__init__("STALE_VERSION")
        self.current = current


class RouteBlocked(Exception):
    pass


@lru_cache(maxsize=1)
def shop_infos() -> dict[str, ShopInfo]:
    night = json.loads(FIXTURE.read_text("utf-8"))
    return {s["id"]: ShopInfo(s["id"], s["name"], s["kind"], tuple(s["tags"]),
                              s["dalbit_voucher"]) for s in night["shops"]}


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


def claim_request(conn, ctx: Ctx, request_id: str) -> bool:
    inserted = conn.execute(
        "INSERT INTO app.requests (space_id, epoch, request_id) VALUES (%s, %s, %s) "
        "ON CONFLICT DO NOTHING", (ctx.space, ctx.epoch, request_id))
    return inserted.rowcount == 1


def load_states(conn, ctx: Ctx) -> dict[str, ShopState]:
    found = rows(conn, f"SELECT shop_id, state, changed_at FROM app.shop_states WHERE {SCOPE}",
                 scope(ctx))
    states = {sid: ShopState("unknown", None) for sid in shop_infos()}
    states.update({r["shop_id"]: ShopState(r["state"], r["changed_at"]) for r in found})
    return states


def guide_inputs(conn, ctx: Ctx, port: NightPort, from_code: str) -> dict:
    return dict(night=port.get_night(conn, ctx), pledges=normalized_pledges(conn, ctx, port),
                states=load_states(conn, ctx), shops=shop_infos(), now=now_of(ctx),
                from_code=from_code, alley_codes=frozenset(shop_infos()))


def available(conn, ctx: Ctx, port: NightPort, from_code: str, kind: str,
              exclude_id: str | None = None, exclude_kinds: list[str] | None = None) -> dict:
    return guide_rules.build_guide(**guide_inputs(conn, ctx, port, from_code), kind=kind,
                                   exclude_id=exclude_id, exclude_kinds=exclude_kinds)


def bump_version(conn, ctx: Ctx, expected_version: int) -> int:
    bumped = conn.execute(
        f"UPDATE app.nights SET version = version + 1 WHERE {SCOPE} "
        "AND version = %(expected)s RETURNING version",
        scope(ctx, expected=expected_version)).fetchone()
    if bumped is None:
        current = conn.execute(f"SELECT version FROM app.nights WHERE {SCOPE}",
                               scope(ctx)).fetchone()
        raise StaleVersion(current[0] if current else None)
    return bumped[0]


def write_state(conn, ctx: Ctx, shop_id: str, state: str) -> tuple[str, datetime]:
    current = conn.execute(
        f"SELECT state FROM app.shop_states WHERE {SCOPE} AND shop_id = %(shop)s FOR UPDATE",
        scope(ctx, shop=shop_id)).fetchone()
    previous = current[0] if current else "unknown"
    rules.check_transition(previous, state)
    changed_at = now_of(ctx)
    conn.execute(
        "INSERT INTO app.shop_states (space_id, epoch, night, shop_id, state, changed_at) "
        "VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, %(state)s, %(at)s) "
        "ON CONFLICT (space_id, epoch, night, shop_id) "
        "DO UPDATE SET state = EXCLUDED.state, changed_at = EXCLUDED.changed_at",
        scope(ctx, shop=shop_id, state=state, at=changed_at))
    return previous, changed_at


def selectors_of(conn, ctx: Ctx, shop_id: str) -> list[dict]:
    return rows(conn, f"""
        SELECT device_id, from_code FROM (
            SELECT DISTINCT ON (device_id) device_id, to_shop, from_code
            FROM app.link_logs WHERE {SCOPE} AND step = 'select'
            ORDER BY device_id, id DESC) latest
        WHERE to_shop = %(shop)s AND NOT EXISTS (
            SELECT 1 FROM app.link_logs arrived WHERE arrived.space_id = %(space)s
            AND arrived.epoch = %(epoch)s AND arrived.night = %(night)s
            AND arrived.device_id = latest.device_id AND arrived.step = 'arrive'
            AND arrived.to_shop = %(shop)s)""", scope(ctx, shop=shop_id))


def mark_lost(conn, ctx: Ctx, device_id: str, shop: ShopInfo, unmet: bool) -> None:
    conn.execute(
        "INSERT INTO app.search_logs (space_id, epoch, night, device_id, kind, result, unmet, "
        "lost_shop, created_at) VALUES (%(space)s, %(epoch)s, %(night)s, %(device)s, %(kind)s, "
        "'lost', %(unmet)s, %(shop)s, clock_timestamp()) "
        "ON CONFLICT (space_id, epoch, night, device_id, kind) DO UPDATE SET "
        "result = 'lost', unmet = app.search_logs.unmet OR EXCLUDED.unmet, "
        "lost_shop = EXCLUDED.lost_shop, created_at = clock_timestamp() "
        "WHERE app.search_logs.result <> 'lost'",
        scope(ctx, device=device_id, kind=shop.kind, unmet=unmet, shop=shop.id))


def lose_selections(conn, ctx: Ctx, port: NightPort, shop_id: str) -> list[dict]:
    shop = shop_infos().get(shop_id)
    if shop is None:
        return []
    lost = []
    for selection in selectors_of(conn, ctx, shop_id):
        from_code = selection["from_code"] or ""
        unmet_kind = guide_rules.unmet_kind_after_change(
            shop_id, "full", shops=shop_infos(),
            guide_args=guide_inputs(conn, ctx, port, from_code))
        mark_lost(conn, ctx, selection["device_id"], shop, unmet_kind is not None)
        lost.append({"device_id": selection["device_id"], "from": from_code,
                     "unmet_kind": unmet_kind})
    return lost


def set_state(conn, ctx: Ctx, port: NightPort, shop_id: str, state: str) -> dict:
    previous, changed_at = write_state(conn, ctx, shop_id, state)
    lost = []
    if previous == "open" and state in rules.UNAVAILABLE_STATES:
        lost = lose_selections(conn, ctx, port, shop_id)
    port.emit(conn, ctx, "shop_state", {"shop_id": shop_id, "state": state, "lost": lost})
    return {"shop_id": shop_id, "state": state, "changed_at": changed_at, "lost": lost}


def change_state(conn, ctx: Ctx, port: NightPort, *, shop_id: str, state: str,
                 expected_version: int) -> tuple[dict, int]:
    with conn.transaction():
        version = bump_version(conn, ctx, expected_version)
        changed = set_state(conn, ctx, port, shop_id, state)
    return {k: changed[k] for k in ("shop_id", "state", "changed_at")}, version


def search(conn, ctx: Ctx, port: NightPort, from_code: str, kind: str) -> dict:
    inputs = guide_inputs(conn, ctx, port, from_code)
    result = guide_rules.build_guide(**inputs, kind=kind)
    outcome, reasons = guide_rules.search_result(
        result, night=inputs["night"], states=inputs["states"], shops=inputs["shops"], kind=kind)
    counted = False
    if outcome != "blocked":
        counted = conn.execute(
            "INSERT INTO app.search_logs (space_id, epoch, night, device_id, kind, result, unmet, "
            "created_at) VALUES (%(space)s, %(epoch)s, %(night)s, %(device)s, %(kind)s, "
            "%(result)s, %(unmet)s, clock_timestamp()) ON CONFLICT DO NOTHING",
            scope(ctx, device=ctx.device_id, kind=kind, result=outcome,
                  unmet=outcome == "unmet")).rowcount == 1
    return {**result, "result": outcome, "reasons": reasons, "counted": counted}


def link(conn, ctx: Ctx, port: NightPort, *, step: str, from_code: str, to_shop: str) -> dict:
    if step == "route" and port.get_night(conn, ctx).get("stopped"):
        raise RouteBlocked()
    attributed = from_code
    if step == "arrive":
        route = conn.execute(
            f"SELECT from_code FROM app.link_logs WHERE {SCOPE} AND device_id = %(device)s "
            "AND step = 'route' AND to_shop = %(shop)s ORDER BY id DESC LIMIT 1",
            scope(ctx, device=ctx.device_id, shop=to_shop)).fetchone()
        attributed = route[0] if route else None
    counted = conn.execute(
        "INSERT INTO app.link_logs (space_id, epoch, night, device_id, step, from_code, "
        "to_shop, attributed_from, created_at) VALUES (%(space)s, %(epoch)s, %(night)s, "
        "%(device)s, %(step)s, %(from)s, %(shop)s, %(attr)s, clock_timestamp()) "
        "ON CONFLICT DO NOTHING",
        scope(ctx, device=ctx.device_id, step=step, **{"from": from_code},
              shop=to_shop, attr=attributed)).rowcount == 1
    return {"counted": counted, "attributed_from": attributed, "to_shop": to_shop,
            "map_url": None}


def record_sales(conn, ctx: Ctx, port: NightPort, *, low: int, high: int) -> dict:
    pledge = next((p for p in normalized_pledges(conn, ctx, port) if p["shop_id"] == ctx.shop_id), {})
    target = pledge.get("target")
    outcome = rules.sales_outcome(low, high, target) if target is not None else "uncertain"
    conn.execute(
        "INSERT INTO app.sales_logs (space_id, epoch, night, shop_id, low, high, outcome) "
        "VALUES (%(space)s, %(epoch)s, %(night)s, %(shop)s, %(low)s, %(high)s, %(outcome)s) "
        "ON CONFLICT (space_id, epoch, night, shop_id) DO UPDATE SET low = EXCLUDED.low, "
        "high = EXCLUDED.high, outcome = EXCLUDED.outcome",
        scope(ctx, shop=ctx.shop_id, low=low, high=high, outcome=outcome))
    return {"outcome": outcome}


def night_summary(conn, ctx: Ctx, port: NightPort, *, share_url: str | None = None,
                  crowd: dict | None = None) -> dict:
    links = rows(conn, f"SELECT device_id, step, to_shop, created_at FROM app.link_logs "
                       f"WHERE {SCOPE} ORDER BY id", scope(ctx))
    if ctx.role == "owner":
        return report.owner_report(ctx.shop_id or "", links)
    searches = rows(conn, f"SELECT device_id, kind, result, unmet, lost_shop, created_at "
                          f"FROM app.search_logs WHERE {SCOPE}", scope(ctx))
    sales = rows(conn, f"SELECT low, high FROM app.sales_logs WHERE {SCOPE}", scope(ctx))
    states = {sid: s.state for sid, s in load_states(conn, ctx).items()}
    return report.office_report(
        night=port.get_night(conn, ctx), shop_names={k: v.name for k, v in shop_infos().items()},
        states=states, searches=searches, links=links, sales=sales,
        share_url=share_url, crowd=crowd)




SUBWAY_SOURCE = "서울특별시 행정동별 지하철 총 승차 승객수(OA-21224), 화양동 21~24시"


def subway_nights(conn, mode: str) -> dict[date, float]:
    found = conn.execute(
        "SELECT observed_at, payload FROM public_data.seoul_subway "
        "WHERE source_id = %s AND area_id = %s AND mode = %s",
        (subway.SOURCE_ID, subway.HWAYANG, mode)).fetchall()
    return {observed.astimezone(SEOUL).date(): payload["night"] for observed, payload in found}


def fixture_candidate() -> dict:
    snapshot = json.loads(FIXTURE.read_text("utf-8"))["candidate"]
    return {**snapshot, "source": f"{SUBWAY_SOURCE}, {snapshot['as_of']}까지 8주(저장된 시연값)"}


def candidate(conn, ctx: Ctx, mode: str = "snapshot") -> dict:
    nights = subway_nights(conn, mode)
    if mode == "snapshot":
        as_of = date.fromisoformat(fixture_candidate()["as_of"])
    else:
        usable = [d for d in nights if d <= now_of(ctx).date()]
        as_of = max(usable) if usable else None
    ratio = None if as_of is None else candidate_rules.night_ratio(
        nights, date.fromisoformat(ctx.night), as_of)
    if ratio is None:
        return fixture_candidate()
    start = as_of - timedelta(days=candidate_rules.WINDOW_WEEKS * 7 - 1)
    return {"ratio": ratio, "event": False, "as_of": as_of.isoformat(), "mode": mode,
            "source": f"{SUBWAY_SOURCE}, {start.isoformat()}~{as_of.isoformat()}"}


def crowd_summary(conn, ctx: Ctx, port: NightPort, mode: str = "snapshot") -> dict:
    return {"crowd_level": port.get_night(conn, ctx).get("crowd_level", ""),
            "subway_ratio": candidate(conn, ctx, mode)["ratio"],
            "as_of": now_of(ctx).isoformat()}


TICKET_SERVICE = {"korean": "CS100001", "snack": "CS100008", "cafe": "CS100010"}
TICKET_SOURCE = "서울특별시 상권분석서비스(추정매출-상권, OA-15572), 화양사거리 21~24시"


def ticket_evidence(conn, kind: str = "korean", mode: str = "snapshot") -> dict:
    service = TICKET_SERVICE.get(kind)
    found = None if service is None else conn.execute(
        "SELECT payload FROM public_data.seoul_sales_qq WHERE source_id = 'OA-15572' "
        "AND area_id = %s AND row_key = %s AND mode = %s ORDER BY observed_at DESC LIMIT 1",
        (sales.HWAYANG_ALLEY, service, mode)).fetchone()
    if found is not None:
        row = found[0]
        value = rules.ticket(row["night_amount"], row["night_count"])
        if value is not None:
            return {"kind": kind, "ticket": value, "amount": row["night_amount"],
                    "count": row["night_count"], "quarter": row["quarter"],
                    "source": f"{TICKET_SOURCE}, {row['quarter'][:4]}년 {row['quarter'][4]}분기"}
    saved = json.loads(FIXTURE.read_text("utf-8"))["cost"]["ticket"]
    return {"kind": kind, "ticket": saved, "amount": None, "count": None, "quarter": None,
            "source": f"{TICKET_SOURCE}, 2026년 2분기(저장된 시연값)"}
