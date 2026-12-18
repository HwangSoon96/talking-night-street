from api import limits


def setup_function():
    limits.seen.clear()
    limits.total.clear()


def test_chat_is_limited_per_ip_and_recovers(monkeypatch):
    monkeypatch.setitem(limits.RULES, "/api/agent/chat", ("ai", 12, 60))
    assert not any(limits.blocked("/api/agent/chat", "1.1.1.1", 0) for _ in range(12))
    assert limits.blocked("/api/agent/chat", "1.1.1.1", 1)
    assert not limits.blocked("/api/agent/chat", "2.2.2.2", 1)
    assert not limits.blocked("/api/agent/chat", "1.1.1.1", 61)


def test_total_ai_cap(monkeypatch):
    monkeypatch.setitem(limits.TOTALS, "ai", 3)
    assert [limits.blocked("/api/agent/chat", f"9.9.9.{i}", 0) for i in range(4)] == [False, False, False, True]


def test_other_paths_are_free():
    assert not any(limits.blocked("/api/demo/state", "1.1.1.1", 0) for _ in range(100))


def test_rate_limited_response_keeps_cors(monkeypatch):
    from fastapi.testclient import TestClient
    from api.main import app
    monkeypatch.setattr(limits, "blocked", lambda *a: True)
    res = TestClient(app).post("/api/agent/chat", json={}, headers={"Origin": "http://localhost:3000"})
    assert res.status_code == 429 and res.json()["code"] == "RATE_LIMITED"
    assert res.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_space_creation_has_total_cap(monkeypatch):
    monkeypatch.setitem(limits.TOTALS, "space", 2)
    assert [limits.blocked("/api/demo/spaces", f"8.8.8.{i}", 0) for i in range(3)] == [False, False, True]


def test_many_keys_never_reset_existing_limits(monkeypatch):
    monkeypatch.setattr(limits, "MAX_KEYS", 3)
    monkeypatch.setitem(limits.RULES, "/api/agent/chat", ("ai", 12, 60))
    assert not any(limits.blocked("/api/agent/chat", "1.1.1.1", 0) for _ in range(12))
    limits.blocked("/api/agent/chat", "2.2.2.2", 0)
    limits.blocked("/api/agent/chat", "3.3.3.3", 0)
    assert limits.blocked("/api/agent/chat", "4.4.4.4", 1)
    assert limits.blocked("/api/agent/chat", "1.1.1.1", 1)


def test_ip_is_last_forwarded_hop():
    from types import SimpleNamespace
    request = SimpleNamespace(headers={"x-forwarded-for": "6.6.6.6, 203.0.113.9"}, client=SimpleNamespace(host="10.0.0.1"))
    assert limits.client_ip(request) == "203.0.113.9"
    request.headers["x-real-ip"] = "198.51.100.7"
    assert limits.client_ip(request) == "198.51.100.7"


def test_shared_venue_ip_has_room():
    assert not any(limits.blocked("/api/agent/chat", "5.5.5.5", 0) for _ in range(60))
    assert limits.blocked("/api/agent/chat", "5.5.5.5", 1)
