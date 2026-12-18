import pytest
from fastapi.testclient import TestClient
from fastapi import FastAPI
from fastapi.routing import APIRoute
from pydantic import TypeAdapter

from api.main import app
from api.ops.router import router as ops_router
from core.samples import CASES, NIGHT

client = TestClient(app)
sample_app = FastAPI()
sample_app.include_router(ops_router, prefix="/api")
sample_client = TestClient(sample_app)
headers = {"X-Space-Id": "demo01", "X-Device-Id": "test", "Authorization": "Bearer mock"}


@pytest.mark.parametrize("key", CASES)
def test_wire_examples(key):
    method, path = key.split()
    case = CASES[key]
    from agent.router import router
    route = next((r for r in router.routes if isinstance(r, APIRoute)
                  and r.path == path and method in r.methods), None)
    if route:
        if route.body_field:
            TypeAdapter(route.endpoint.__annotations__["body"]).validate_python(case["request"])
        example = TypeAdapter(route.response_model).validate_python(case["response"])
        assert example.model_dump(mode="json", by_alias=True) == case["response"]
        return
    query = {"night": NIGHT["night"]} if path == "/night-summary" else {}
    public = path in ("/demo/spaces", "/demo/join")
    response = sample_client.request(method, "/api" + path, params=query,
                              headers={} if public else headers, json=case["request"])
    assert response.status_code == (201 if path == "/demo/spaces" else 200), response.text
    assert response.json() == case["response"]


def test_contract():
    paths = app.openapi()["paths"]
    assert len(CASES) == 20
    assert {p for p in paths if "409" in paths[p].get("post", {}).get("responses", {})} == {
        "/api/pledge", "/api/pledge/rest", "/api/shop-state"
    }
    assert CASES["GET /demo/state"]["response"]["data"]["shops"] == NIGHT["shops"]
    assert client.get("/api/demo/state").status_code in (401, 403, 422)
    body = dict(CASES["POST /agent/chat"]["request"], text="x" * 301)
    assert client.post("/api/agent/chat", headers=headers, json=body).status_code == 422
