import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from fastapi import Response

from agent import claude, replay, trace
from core.schemas import Reply


def test_trace_rejected_reply(tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    monkeypatch.setenv("AGENT_TRACE", "1")
    monkeypatch.setattr(trace, "DIRECTORY", tmp_path)
    question = "김테스트 010-1234-5678 혼잡도와 국수집 추천"
    model = Mock()
    model.bind_tools.return_value.ainvoke = AsyncMock(return_value=SimpleNamespace(
        tool_calls=[dict(name="find_available_stores", id="tool", args={})]))
    model.ainvoke = AsyncMock(return_value=SimpleNamespace(text="분식집까지 9분이에요."))
    monkeypatch.setattr(claude, "client", lambda: model)
    response = Response()
    evidence = {"find_available_stores": ["국수집"], "get_crowd_status": "여유"}
    with trace.recording(question, response, "chat"):
        reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
        trace.finish({"data": asyncio.run(claude.render(question, reply, evidence))})
    path = tmp_path / (response.headers["X-Agent-Trace-Id"] + ".md")
    assert "김테스트" not in path.read_text("utf8")
    result = replay.review(replay.read(path))
    assert result["sent"][1]["result"] == ["국수집"]
    assert result["original"] == "분식집까지 9분이에요."
    assert result["validation_now"]["unexpected"] == ["9분", "분식집"]
    assert result["final"] == reply.text and result["fallback"]
