import asyncio
import os
from pathlib import Path
from unittest.mock import AsyncMock

import pytest
from dotenv import load_dotenv
from agent import claude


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


@pytest.mark.skipif(os.getenv("RUN_CLAUDE_TEST") != "1", reason="opt-in paid API call")
def test_live_claude():
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    model = claude.client()
    assert model is not None, "Set AGENT_MODE=claude, ANTHROPIC_API_KEY and ANTHROPIC_MODEL"
    assert model.invoke("Reply only OK.").text.strip()
