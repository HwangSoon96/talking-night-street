import pytest

from api.main import cors_origins


@pytest.mark.parametrize("value, expected", [
    (None, ["http://localhost:3000"]), ("", ["http://localhost:3000"]), (" , ", ["http://localhost:3000"]),
    ("http://localhost:3000, http://192.168.0.10:3000/", ["http://localhost:3000", "http://192.168.0.10:3000"]),
])
def test_cors_origins_fall_back_and_trim(value, expected):
    assert cors_origins(value) == expected
