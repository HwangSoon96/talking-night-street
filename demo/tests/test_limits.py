from api import limits


def setup_function():
    limits.seen.clear()
    limits.total.clear()


def test_chat_is_limited_per_ip_and_recovers():
    assert not any(limits.blocked("/api/agent/chat", "1.1.1.1", 0) for _ in range(12))
    assert limits.blocked("/api/agent/chat", "1.1.1.1", 1)
    assert not limits.blocked("/api/agent/chat", "2.2.2.2", 1)
    assert not limits.blocked("/api/agent/chat", "1.1.1.1", 61)


def test_total_ai_cap(monkeypatch):
    monkeypatch.setattr(limits, "TOTAL_AI_PER_HOUR", 3)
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
