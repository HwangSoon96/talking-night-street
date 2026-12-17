import os
import psycopg
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.ops.router import router
from core.samples import FakeNight, NIGHT
from core.ports import Ctx, NightPort


def test_ops_alone():
    app = FastAPI()
    app.include_router(router)
    headers = {"X-Space-Id": "demo01", "X-Device-Id": "device", "Authorization": "Bearer mock"}
    assert TestClient(app).get("/guide", headers=headers).status_code == 200
    port: NightPort = FakeNight()
    ctx = Ctx("demo01", 1, NIGHT["night"], NIGHT["now"], "guest", None, "device", 1)
    assert len(port.get_pledges(None, ctx)) == 4


@pytest.fixture
def db():
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("Set TEST_DATABASE_URL for PostgreSQL")
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as conn:
        with conn.transaction(force_rollback=True):
            yield conn


def test_schema(db):
    for schema, count in (("app", 13), ("public_data", 10)):
        assert db.execute("SELECT count(*) FROM pg_tables WHERE schemaname=%s",
                          (schema,)).fetchone()[0] >= count
    db.execute("INSERT INTO app.spaces VALUES ('rollback-test', 1, 'mock', '{}')")
    for _ in range(2):
        db.execute("INSERT INTO app.requests VALUES ('rollback-test', 1, 'request') ON CONFLICT DO NOTHING")
    assert db.execute("SELECT count(*) FROM app.requests WHERE space_id='rollback-test'").fetchone() == (1,)
