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


def answered(text, stop_reason="end_turn"):
    return SimpleNamespace(text=text, response_metadata={"stop_reason": stop_reason})


@pytest.fixture(autouse=True)
def clean_client():
    claude.client.cache_clear()
    claude.build.cache_clear()
    yield
    claude.client.cache_clear()
    claude.build.cache_clear()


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
    reply_ = answer if isinstance(answer, Exception) else answered(answer)
    model.bind_tools.return_value.ainvoke = AsyncMock(side_effect=[reply_])
    monkeypatch.setattr(claude, "briefer", lambda: model)
    monkeypatch.setattr(claude, "rewriter", lambda: pytest.fail("owner questions use briefer"))
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    result = asyncio.run(claude.render("혼잡도와 가게 추천", reply, evidence))
    assert result.fallback is fallback
    assert result.text == reply.text
    assert [t["name"] for t in model.bind_tools.call_args.args[0]] == list(evidence)
    sent = model.bind_tools.return_value.ainvoke.await_args.args[0]
    assert [c["name"] for c in sent[2].tool_calls] == list(evidence)
    assert [m.tool_call_id for m in sent[3:5]] == ["toolu_0", "toolu_1"]
    assert model.bind_tools.return_value.ainvoke.await_count == 1
    model.ainvoke.assert_not_called()
    assert model.bind_tools.call_args.kwargs["tool_choice"] == {"type": "none"}



@pytest.mark.parametrize("reject", [False, True])
def test_A_02_sdk_payload(monkeypatch, reject):
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "http://127.0.0.1:1")
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
    claude.build.cache_clear()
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
        return httpx.Response(200, request=request, json={
            "id": "msg_test", "type": "message", "role": "assistant",
            "content": [{"type": "text", "text": "국수집까지 8분이에요."}],
            "model": "claude-haiku-5-5", "stop_reason": "end_turn",
            "usage": {"input_tokens": 10, "output_tokens": 8}})

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "보통"}
    result = asyncio.run(claude.render("혼잡도와 가게 추천", reply, evidence))
    claude.build.cache_clear()
    body, = requests
    assert body["model"] == "claude-sonnet-5-5"
    assert body["thinking"] == {"type": "between_tools"}
    assert body["tool_choice"]["type"] == "none"
    assert [t["name"] for t in body["tools"]] == ["find_available_stores", "get_crowd_status"]
    uses = [b["id"] for b in body["messages"][1]["content"] if b["type"] == "tool_use"]
    results = [b["tool_use_id"] for b in body["messages"][2]["content"] if b["type"] == "tool_result"]
    assert uses == results == ["toolu_0", "toolu_1"]
    assert result.fallback is reject


@pytest.mark.parametrize("alternative", [False, True])
@pytest.mark.parametrize("answer", ["국수집까지 8분이에요.", "분식집까지 9분이에요.", TimeoutError()])
def test_A_02_one_call(monkeypatch, alternative, answer):
    model = Mock()
    model.ainvoke = AsyncMock(return_value=answered(answer))
    if isinstance(answer, Exception):
        model.ainvoke.side_effect = answer
    monkeypatch.setattr(claude, "rewriter", lambda: model)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    question = "혼잡도와 가게 추천" if alternative else "따뜻한 국물 추천해 줘"
    result = asyncio.run(claude.render(question, reply, evidence, alternative))
    assert result.fallback == (answer != reply.text)
    assert result.text == reply.text
    model.ainvoke.assert_awaited_once()
    model.bind_tools.assert_not_called()


def test_A_02_models_by_task(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "local-test")
    monkeypatch.setenv("AGENT_MODE", "claude")
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
    monkeypatch.setenv("ANTHROPIC_REWRITE_MODEL", "claude-haiku-5-5")
    fast, owner = claude.rewriter(), claude.briefer()
    assert (fast.model, fast.thinking, fast.default_request_timeout) == (
        "claude-haiku-5-5", {"type": "disabled"}, 3)
    assert (owner.model, owner.thinking, owner.default_request_timeout) == (
        "claude-sonnet-5-5", {"type": "between_tools"}, claude.OWNER_SECONDS)
    monkeypatch.setenv("ANTHROPIC_MODEL", "claude-opus-5-5")
    assert claude.briefer().thinking is None


def test_A_02_owner_may_repeat_own_conditions():
    source = "예상 성사는 4곳이에요."
    question = claude.values("3곳으로 낮추면?")
    assert claude.validation("3곳으로 낮추면 예상 성사는 4곳이에요.", source, question)["reason"] == "accepted"
    assert claude.validation("3곳으로 낮추면 예상 성사는 4곳이에요.", source)["reason"] == "fact_mismatch"
    assert claude.validation("예상 성사는 5곳이에요.", source, question)["reason"] == "fact_mismatch"


def test_A_02_tools_limited_to_asked_topics(monkeypatch):
    model = Mock()
    model.bind_tools.return_value.ainvoke = AsyncMock(return_value=answered(""))
    monkeypatch.setattr(claude, "briefer", lambda: model)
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


@pytest.mark.parametrize("stop_reason", ["max_tokens", "refusal", None])
def test_A_02_unfinished_reply_falls_back(monkeypatch, stop_reason):
    model = Mock()
    model.ainvoke = AsyncMock(return_value=answered("국수집까지 8분이에요. 그리고", stop_reason))
    monkeypatch.setattr(claude, "rewriter", lambda: model)
    events = []
    monkeypatch.setattr(claude, "event", lambda stage, **fields: events.append((stage, fields)))
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    result = asyncio.run(claude.render("가게 추천", reply, {}))
    assert result == reply
    assert dict(events)["validation"] == {"reason": stop_reason or "missing_stop_reason"}



@pytest.mark.parametrize("text", [
    "걸어서 약 8분 거리에 있는 국수집과 한식집에서 주문하실 수 있어요. 필요하시면 가게 위치와 영업 시간도 함께 안내해 드릴게요.",
    "걸어서 약 8분 거리에 국수집과 한식집이 있어서 주문하실 수 있어요. 방문 전에 영업시간과 메뉴를 한 번 확인해 보세요.",
])
def test_A_02_unsupported_offer(text):
    source = "걸어서 8분 거리에서 국수집, 한식집에 주문할 수 있어요."
    assert claude.validation(text, source)["reason"] == "unsupported_offer"
