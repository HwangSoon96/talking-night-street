"""Stateless examples only. Header format checks do not authenticate tokens."""
import json
from copy import deepcopy
from pathlib import Path

from fastapi import Depends, Header
from fastapi.security import HTTPBearer

ROOT = Path(__file__).resolve().parents[1] / "fixtures"
CASES = json.loads((ROOT / "api.json").read_text("utf-8"))
NIGHT = json.loads((ROOT / "night.json").read_text("utf-8"))


def session_headers(
    x_space_id: str = Header(min_length=1),
    x_device_id: str = Header(min_length=1),
    credentials=Depends(HTTPBearer()),
):
    return x_space_id, x_device_id, credentials.credentials


def sample(key: str) -> dict:
    return deepcopy(CASES[key]["response"])


class FakeStoreReader:
    def available(self, conn, ctx, from_code, kind, exclude_id=None, exclude_kinds=None):
        guide = sample("GET /guide")["data"]
        guide.update({"from": from_code, "kind": kind})
        guide["items"] = [
            item for item in guide["items"]
            if item["id"] != exclude_id and item["kind"] not in (exclude_kinds or [])
            and kind in ("any", item["kind"])
        ]
        return guide

    def summary(self, conn, ctx):
        return sample("GET /night-summary")["data"]

    def candidate(self, conn, ctx):
        return deepcopy(NIGHT["candidate"])


class FakeNight:
    def __init__(self):
        self.events = []

    def get_night(self, conn, ctx):
        return {**sample("POST /demo/step")["data"], "version": ctx.version}

    def get_pledges(self, conn, ctx):
        return [
            dict(shop_id=s["id"], last_order=s["last_order"], close=NIGHT["cost"]["close"],
                 perk=s["perk"], no_show_count=s["no_show_count"])
            for s in NIGHT["shops"]
        ]

    def emit(self, conn, ctx, event_type, payload):
        self.events.append((ctx, event_type, deepcopy(payload)))
