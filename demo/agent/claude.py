import asyncio
import os
import json
import re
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
        pass
    return template, True


def grounded(text, source):
    if not text or re.search(r"보장|무조건|반드시|확실히|틀림없이|100%|수익 확정|돈을 벌|이익이 나|흑자", text):
        return False
    if len(re.split(r"[!?]+|\.(?!\d)", text.rstrip(".!?"))) > 3:
        return False
    def values(s):
        return set(re.findall(r"\d+(?::\d+|\.\d+)?(?:원|분|곳|명|건|배|잔|%)?|[가-힣]+(?:집|식당|카페|점|치킨|피자|국수)", s.replace(",", "")))
    return values(text) == values(source)


async def compose(model, question, template, evidence, alternative):
    from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage
    tools = [dict(name=k, description=k, input_schema={"type": "object", "properties": {},
             "additionalProperties": False}) for k in evidence]
    messages = [SystemMessage(content="제공한 조회 결과만 사용하세요. 수익을 보장하지 말고 한국어 세 문장 이내로 답하세요."),
                HumanMessage(content=question)]
    async with asyncio.timeout(2.5 if alternative else 3):
        first = await model.bind_tools(tools, tool_choice="any").ainvoke(messages)
        if not first.tool_calls:
            return None
        messages.append(first)
        for call in first.tool_calls:
            if call["name"] not in evidence or call["args"]:
                return None
            messages.append(ToolMessage(content=json.dumps(evidence[call["name"]], ensure_ascii=False),
                                        tool_call_id=call["id"]))
        messages.append(HumanMessage(content="검증된 요약을 바탕으로 답하세요. " + template))
        return (await model.ainvoke(messages)).text.strip()


async def render(question, reply, evidence, alternative=False):
    if "실제 메뉴 정보" in reply.text:
        return reply
    try:
        model = client()
        if model:
            text = await compose(model, question, reply.text, evidence, alternative)
            if grounded(text, reply.text):
                return reply.model_copy(update={"text": text, "fallback": False})
    except Exception:
        pass
    return reply
