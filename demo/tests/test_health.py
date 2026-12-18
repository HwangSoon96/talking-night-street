from anyio import to_thread
from fastapi.testclient import TestClient

from api.main import SYNC_THREADS, app


def test_health():
    res = TestClient(app).get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_waiting_requests_do_not_take_every_thread_a_handler_needs():
    with TestClient(app) as client:
        threads = client.portal.call(lambda: to_thread.current_default_thread_limiter().total_tokens)
    assert threads == SYNC_THREADS > 40
