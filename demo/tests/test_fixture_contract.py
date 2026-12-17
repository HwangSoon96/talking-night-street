"""PRD 3.1 공통 원본이 바뀌지 않았는지 확인 (세 명 모두 이 파일을 기준으로 개발)."""
import json
import math
from decimal import Decimal
from pathlib import Path

NIGHT = json.loads((Path(__file__).parent.parent / "fixtures" / "night.json").read_text("utf-8"))


def test_shops():
    assert [s["id"] for s in NIGHT["shops"]] == ["N", "S", "C", "H"]
    assert NIGHT["cost"]["ticket"] == 67000


def test_break_even_example():
    # PRD 3.4-2: 10,700 x 1 x 2 / (1 - 0.407) = 36,088 (원 단위 올림)
    c = NIGHT["cost"]
    value = Decimal(c["wage"]) * c["staff"] * 2 / (1 - Decimal(c["food_bp"]) / 10000)
    assert math.ceil(value) == 36088
