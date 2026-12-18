import asyncio
import os
from pathlib import Path
from unittest.mock import AsyncMock, Mock
from types import SimpleNamespace

import pytest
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
    model.bind_tools.return_value.ainvoke = AsyncMock(return_value=first)
    model.ainvoke = AsyncMock(return_value=SimpleNamespace(text=answer))
    if isinstance(answer, Exception):
        model.ainvoke.side_effect = answer
    monkeypatch.setattr(claude, "client", lambda: model)
    reply = Reply(text="국수집까지 8분이에요.", fallback=True, extracted_intent={}, facts=[], actions=[])
    result = asyncio.run(claude.render("추천", reply, {"find_available_stores": ["국수집"]}))
    assert result.fallback is fallback
    assert result.text == reply.text
    assert [t["name"] for t in model.bind_tools.call_args.args[0]] == ["find_available_stores"]


@pytest.mark.skipif(os.getenv("RUN_CLAUDE_TEST") != "1", reason="opt-in paid API call")
def test_live_claude():
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    model = claude.client()
    assert model is not None, "Set AGENT_MODE=claude, ANTHROPIC_API_KEY and ANTHROPIC_MODEL"
    assert model.invoke("Reply only OK.").text.strip()
