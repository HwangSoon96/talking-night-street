from __future__ import annotations

import json
import urllib.request

BASE = "http://openapi.seoul.go.kr:8088"
OK = "INFO-000"
NO_DATA = "INFO-200"


class FetchError(Exception):
    pass


def opener(url: str, timeout: int):
    return urllib.request.urlopen(url, timeout=timeout)


def page(key: str, service: str, start: int, end: int, tail: str = "", label: str = "",
         timeout: int = 60) -> tuple[list[dict], int]:
    where = f"{service} {label or start}"
    try:
        with opener(f"{BASE}/{key}/json/{service}/{start}/{end}/{tail}", timeout) as response:
            body = json.load(response)
    except Exception as error:
        raise FetchError(f"{where}: {type(error).__name__}") from None
    info = body.get(service) if isinstance(body, dict) else None
    code = ((info if isinstance(info, dict) else body) or {}).get("RESULT", {}).get("CODE")
    if code == NO_DATA:
        return [], 0
    if not isinstance(info, dict) or code != OK:
        raise FetchError(f"{where}: {code or 'unexpected body'}")
    return info.get("row") or [], int(info.get("list_total_count") or 0)
