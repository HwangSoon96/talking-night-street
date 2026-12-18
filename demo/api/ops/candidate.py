from __future__ import annotations

import statistics
from datetime import date, timedelta

WINDOW_WEEKS = 8
MISSING_DAYS_ALLOWED = 2
CANDIDATE_RATIO = 1.10
CALENDAR_DAYS = 14


def weekday_ratios(nights: dict[date, float], end: date,
                   weeks: int = WINDOW_WEEKS) -> list[float] | None:
    start = end - timedelta(days=weeks * 7 - 1)
    window = {d: v for d, v in nights.items() if start <= d <= end}
    if len(window) < weeks * 7 - MISSING_DAYS_ALLOWED or not sum(window.values()):
        return None
    mean = statistics.mean(window.values())
    by_day = [[v for d, v in window.items() if d.weekday() == k] for k in range(7)]
    if not all(by_day):
        return None
    return [statistics.mean(values) / mean for values in by_day]


def night_ratio(nights: dict[date, float], night: date, as_of: date) -> float | None:
    ratios = weekday_ratios(nights, as_of)
    return None if ratios is None else round(ratios[night.weekday()], 3)


def is_candidate(ratio: float | None, event: bool) -> bool:
    return event or (ratio is not None and ratio >= CANDIDATE_RATIO)


def calendar_days(today: date) -> list[date]:
    monday = today - timedelta(days=today.weekday())
    return [monday + timedelta(days=offset) for offset in range(CALENDAR_DAYS)]


def candidate_nights(days: list[date], ratios: list[float | None],
                     event_days: set[date]) -> list[date]:
    return [day for day in days if is_candidate(ratios[day.weekday()], day in event_days)]
