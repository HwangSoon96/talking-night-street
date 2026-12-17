"""Server-only Claude adapter. No tools, database access or user data in the probe."""
import asyncio
import os
from functools import lru_cache


@lru_cache(maxsize=1)
def client():
    key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    model = os.getenv("ANTHROPIC_MODEL", "").strip()
    if not key or not model or os.getenv("AGENT_MODE", "claude") != "claude":
        return None
    from langchain_anthropic import ChatAnthropic
    return ChatAnthropic(model=model, api_key=key, timeout=3, max_retries=0)


async def generate(prompt: str, template: str, *, alternative=False) -> tuple[str, bool]:
    """Caller supplies verified facts and must validate generated text before display."""
    try:
        model = client()
        if model is not None:
            async with asyncio.timeout(2.5 if alternative else 3):
                reply = await model.ainvoke(prompt)
                if reply.text.strip():
                    return reply.text, False
    except Exception:
        # Never expose SDK errors or credentials in a user response.
        pass
    return template, True
