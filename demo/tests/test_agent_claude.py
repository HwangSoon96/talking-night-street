import asyncio
import json
import os
from pathlib import Path
from unittest.mock import AsyncMock, Mock
from types import SimpleNamespace

import pytest
try:
    import httpx2 as httpx
except ImportError:
    import httpx
from dotenv import load_dotenv
from agent import claude
from core.schemas import Reply


@pytest.fixture(autouse=True)
def clean_client():
    claude.client.cache_clear()
    yield
    claude.client.cache_clear()


def test_missing_key(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    assert asyncio.run(claude.generate("hello", "template")) == ("template", True)


def test_timeout(monkeypatch):
    model = AsyncMock()
    model.ainvoke.side_effect = TimeoutError()
    monkeypatch.setattr(claude, "client", lambda: model)
    assert asyncio.run(claude.generate("hello", "template", alternative=True)) == ("template", True)


@pytest.mark.parametrize("answer, fallback", [
    ("국수집까지 8분이에요.", False),
    ("분식집까지 8분이에요.", True),
    ("국수집까지 5분이에요.", True),
    ("국수집까지 8분이에요. 수익 보장!", True),
    (TimeoutError(), True),
])
def test_A_02_tool_call(monkeypatch, answer, fallback):
    model = Mock()
    first = SimpleNamespace(tool_calls=[dict(name="find_available_stores", args={}, id="abc")])
    second = answer if isinstance(answer, Exception) else SimpleNamespace(text=answer)
    model.bind_tools.return_value.ainvoke = AsyncMock(side_effect=[first, second])
    monkeypatch.setattr(claude, "client", lambda: model)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    result = asyncio.run(claude.render("혼잡도와 가게 추천", reply, evidence))
    assert result.fallback is fallback
    assert result.text == reply.text
    assert [t["name"] for t in model.bind_tools.call_args.args[0]] == list(evidence)
    assert model.bind_tools.return_value.ainvoke.await_count == 2
    model.ainvoke.assert_not_called()
    assert model.bind_tools.call_args.kwargs["tool_choice"] == "auto"


@pytest.mark.parametrize("reject", [False, True])
def test_A_02_sdk_payload(monkeypatch, reject):
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "http://127.0.0.1:1")
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "local-test")
    monkeypatch.setenv("AGENT_MODE", "claude")
    monkeypatch.setenv("LANGSMITH_TRACING", "false")
    monkeypatch.setenv("LANGCHAIN_TRACING_V2", "false")
    requests = []

    async def send(self, request, **kwargs):
        requests.append(json.loads(request.content))
        if reject:
            return httpx.Response(400, request=request, json={
                "type": "error", "error": {"type": "invalid_request_error", "message": "test"}})
        first = len(requests) == 1
        content = ({"type": "tool_use", "name": "find_available_stores", "id": "tool_1", "input": {}}
                   if first else {"type": "text", "text": "국수집까지 8분이에요."})
        return httpx.Response(200, request=request, json={
            "id": "msg_test", "type": "message", "role": "assistant", "content": [content],
            "model": "claude-sonnet-5-5", "stop_reason": "tool_use" if first else "end_turn",
            "usage": {"input_tokens": 10, "output_tokens": 8}})

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "보통"}
    result = asyncio.run(claude.render("혼잡도와 가게 추천", reply, evidence))
    assert requests[0]["tool_choice"]["type"] == "auto"
    assert len(requests) == (1 if reject else 2)
    assert result.fallback is reject
    if not reject:
        assert requests[1]["messages"][-1]["content"][0]["tool_use_id"] == "tool_1"
        assert requests[1]["tools"] == requests[0]["tools"]


@pytest.mark.parametrize("alternative", [False, True])
@pytest.mark.parametrize("answer", ["국수집까지 8분이에요.", "분식집까지 9분이에요.", TimeoutError()])
def test_A_02_one_call(monkeypatch, alternative, answer):
    model = Mock()
    model.ainvoke = AsyncMock(return_value=SimpleNamespace(text=answer))
    if isinstance(answer, Exception):
        model.ainvoke.side_effect = answer
    monkeypatch.setattr(claude, "client", lambda: model)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    question = "혼잡도와 가게 추천" if alternative else "따뜻한 국물 추천해 줘"
    result = asyncio.run(claude.render(question, reply, evidence, alternative))
    assert result.fallback == (answer != reply.text)
    assert result.text == reply.text
    model.ainvoke.assert_awaited_once()
    model.bind_tools.assert_not_called()


def test_A_02_rewrite_model_only_for_direct(monkeypatch):
    main, fast = Mock(), Mock()
    fast.ainvoke = AsyncMock(return_value=SimpleNamespace(text="국수집까지 8분이에요."))
    monkeypatch.setattr(claude, "client", lambda: main)
    monkeypatch.setattr(claude, "build", lambda name: fast if name == "fast-model" else None)
    monkeypatch.setenv("ANTHROPIC_REWRITE_MODEL", "fast-model")
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    assert asyncio.run(claude.render("따뜻한 국물 추천해 줘", reply, evidence)).fallback is False
    fast.ainvoke.assert_awaited_once()
    main.ainvoke.assert_not_called()
    asyncio.run(claude.render("혼잡도와 가게 추천", reply, evidence))
    main.bind_tools.assert_called_once()


def test_A_02_tools_limited_to_asked_topics(monkeypatch):
    model = Mock()
    model.bind_tools.return_value.ainvoke = AsyncMock(return_value=SimpleNamespace(tool_calls=[]))
    monkeypatch.setattr(claude, "client", lambda: model)
    reply = Reply(text="성사 4곳이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    owner_tools = ("calculate_break_even", "simulate_pledge", "get_unmet_demand",
                   "get_candidate_nights", "get_store_history", "get_weather_forecast")
    evidence = dict.fromkeys(owner_tools, "x")
    asyncio.run(claude.render("3곳으로 낮추고 알바 1명 쓰면? 지난번 한식 미충족은?", reply, evidence))
    names = [t["name"] for t in model.bind_tools.call_args.args[0]]
    assert names == ["calculate_break_even", "simulate_pledge", "get_unmet_demand"]


def test_owner_questions():
    evidence = dict.fromkeys(claude.TOPICS)
    assert claude.needs_tools("3곳으로 낮추고 알바 1명 쓰면? 지난번 한식 미충족은?", evidence)
    assert not claude.needs_tools("알바 1명 인건비는?", evidence)


@pytest.mark.skipif(os.getenv("RUN_CLAUDE_TEST") != "1", reason="opt-in paid API call")
def test_live_claude():
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    model = claude.client()
    assert model is not None, "Set AGENT_MODE=claude, ANTHROPIC_API_KEY and ANTHROPIC_MODEL"
    assert model.invoke("Reply only OK.").text.strip()


@pytest.mark.parametrize("text, reason", [
    ("성사 4곳이에요. 수익은 보장되지 않아요.", "accepted"),
    ("성사 4곳이에요. 수익은 보장할 수 없어요.", "accepted"),
    ("성사 4곳이에요. 수익을 보장해요.", "guarantee"),
])
def test_A_02_negated_guarantee(text, reason):
    assert claude.validation(text, "성사 4곳이에요.")["reason"] == reason
