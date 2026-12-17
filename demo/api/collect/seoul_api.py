from __future__ import annotations

import json
import math
import urllib.request

BASE = "http://openapi.seoul.go.kr:8088"
OK = "INFO-000"
NO_DATA = "INFO-200"


class FetchError(Exception):
    pass


def opener(url: str, timeout: int):
    return urllib.request.urlopen(url, timeout=timeout)


def number(value) -> float | None:
    try:
        found = float(str(value).strip())
    except (TypeError, ValueError):
        return None
    return found if math.isfinite(found) else None


def read(key: str, service: str, start: int, end: int, tail: str, timeout: int):
    failure = None
    try:
        with opener(f"{BASE}/{key}/json/{service}/{start}/{end}/{tail}", timeout) as response:
            return json.load(response)
    except Exception as error:
        failure = type(error).__name__
    raise FetchError(failure)


def page(key: str, service: str, start: int, end: int, tail: str = "", label: str = "",
         timeout: int = 60) -> tuple[list[dict], int]:
    where = f"{service} {label or start}"
    if start > end:
        raise FetchError(f"{where}: start {start} > end {end}")
    try:
        body = read(key, service, start, end, tail, timeout)
    except FetchError as error:
        raise FetchError(f"{where}: {error}") from None
    info = body.get(service) if isinstance(body, dict) else None
    holder = info if isinstance(info, dict) else body if isinstance(body, dict) else {}
    result = holder.get("RESULT")
    code = result.get("CODE") if isinstance(result, dict) else None
    if code == NO_DATA and start == 1:
        return [], 0
    if not isinstance(info, dict) or code != OK:
        raise FetchError(f"{where}: {code or 'unexpected body'}")
    rows, total = info.get("row"), number(info.get("list_total_count"))
    if not isinstance(rows, list) or total is None or total < 0:
        raise FetchError(f"{where}: unexpected body")
    if len(rows) != min(end, int(total)) - start + 1 and start <= total:
        raise FetchError(f"{where}: short page {len(rows)}")
    return rows, int(total)


def paged(key: str, service: str, size: int, tail: str = "", label: str = "",
          timeout: int = 60, pause=None) -> tuple[list[dict], int]:
    rows, start, expected = [], 1, None
    while True:
        found, total = page(key, service, start, start + size - 1, tail, label, timeout)
        if expected is not None and total != expected:
            raise FetchError(f"{service} {label or start}: total changed {expected} -> {total}")
        expected = total
        rows += found
        if start + size > total:
            return rows, total
        start += size
        if pause:
            pause()
