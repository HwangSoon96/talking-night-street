import asyncio
import os
import json
import re
from contextlib import suppress
from functools import lru_cache
from agent.trace import event


@lru_cache(maxsize=2)
def build(model):
    key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not key or not model or os.getenv("AGENT_MODE", "claude") != "claude":
        return None
    from langchain_anthropic import ChatAnthropic
    return ChatAnthropic(model=model, api_key=key, timeout=3, max_retries=0)


@lru_cache(maxsize=1)
def client():
    return build(os.getenv("ANTHROPIC_MODEL", "").strip())


def rewriter():
    name = os.getenv("ANTHROPIC_REWRITE_MODEL", "").strip()
    return build(name) if name else client()


async def warm():
    from langchain_core.messages import HumanMessage
    models = {id(m): m for m in (client(), rewriter()) if m is not None}
    for model in models.values():
        with suppress(Exception):
            async with asyncio.timeout(10):
                await model.ainvoke([HumanMessage(content="OK")], max_tokens=1)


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


def validation(text, source):
    if not text:
        return {"reason": "empty"}
    if re.search(r"보장(?!되지 않|되진 않|되지는 않|하지 않|하진 않|할 수 없|하기 어렵)|무조건|반드시|확실히|틀림없이|100%|수익 확정|돈을 벌|이익이 나|흑자", text):
        return {"reason": "guarantee"}
    if len(re.split(r"[!?]+|\.(?!\d)", text.rstrip(".!?"))) > 3:
        return {"reason": "sentence_limit"}
    def values(s):
        return set(re.findall(r"\d+(?::\d+|\.\d+)?(?:원|분|곳|명|건|배|잔|%)?|[가-힣]+(?:집|식당|카페|점|치킨|피자|국수)", s.replace(",", "")))
    expected, actual = values(source), values(text)
    return dict(reason="accepted" if expected == actual else "fact_mismatch",
                missing=sorted(expected - actual), unexpected=sorted(actual - expected))


def grounded(text, source):
    return validation(text, source)["reason"] == "accepted"


TOPICS = {
    "calculate_break_even": r"손익|본전|알바|직원|인건비|비용|시급|매출|몇\s*팀",
    "simulate_pledge": r"성사|조건|참여|(?:몇|\d+)\s*곳",
    "get_unmet_demand": r"미충족|돌아간|돌려보|못\s*먹|수요",
    "get_candidate_nights": r"후보일|요일|승차|행사|언제",
    "get_store_history": r"이력|영업\s*기록|지난\s*매출",
    "find_available_stores": r"추천|가게|식당|국물|분식|한식|국수|카페|마감",
    "get_weather_forecast": r"날씨|비\s*예보|강수|눈\s*예보",
    "get_crowd_status": r"혼잡|붐비|사람이\s*많",
}


def asked_topics(question, evidence):
    return [key for key, pattern in TOPICS.items() if key in evidence and re.search(pattern, question)]


def needs_tools(question, evidence):
    return len(asked_topics(question, evidence)) >= 2


async def compose(model, question, template, evidence, alternative):
    from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage
    if alternative or not needs_tools(question, evidence):
        messages = [
            SystemMessage(content="검증된 안내를 자연스러운 한국어 세 문장 이내로 다듬으세요. "
                          "숫자와 단위, 가게명, 조건을 유지하고 사실이나 수익 보장을 추가하지 마세요."),
            HumanMessage(content=template),
        ]
        event("model_request", step="direct", system=messages[0].content, input=template)
        async with asyncio.timeout(2.5 if alternative else 3):
            text = (await model.ainvoke(messages)).text.strip()
            event("model_response", step="direct", text=text)
            return text
    evidence = {k: evidence[k] for k in asked_topics(question, evidence)}
    tools = [dict(name=k, description=k, input_schema={"type": "object", "properties": {},
             "additionalProperties": False}) for k in evidence]
    messages = [SystemMessage(content="먼저 질문에 필요한 조회 도구를 인자 없이 호출하세요. "
                              "조회 결과만 사용하고 수익을 보장하지 말고 한국어 세 문장 이내로 답하세요."),
                HumanMessage(content=question)]
    event("model_request", step="select_tools", system=messages[0].content,
          input="input.question", tools=list(evidence))
    async with asyncio.timeout(3):
        with_tools = model.bind_tools(tools, tool_choice="auto")
        first = await with_tools.ainvoke(messages)
        event("tool_selection", tools=[call["name"] if call["name"] in evidence else "unknown"
                                      for call in first.tool_calls],
              text=getattr(first, "text", ""))
        if not first.tool_calls:
            event("skip", reason="no_tool_selected")
            return None
        messages.append(first)
        for call in first.tool_calls:
            if call["name"] not in evidence or call["args"]:
                event("skip", reason="invalid_tool_or_arguments")
                return None
            event("tool_result", name=call["name"], args={}, result=evidence[call["name"]])
            messages.append(ToolMessage(content=json.dumps(evidence[call["name"]], ensure_ascii=False),
                                        tool_call_id=call["id"], name=call["name"]))
        messages.append(HumanMessage(content="검증된 요약을 바탕으로 답하세요. " + template))
        event("model_request", step="answer", input=messages[-1].content,
              tool_results=[call["name"] for call in first.tool_calls])
        text = (await with_tools.ainvoke(messages)).text.strip()
        event("model_response", step="answer", text=text)
        return text


async def render(question, reply, evidence, alternative=False):
    direct = alternative or not needs_tools(question, evidence)
    event("prepared", template=reply.text, evidence=evidence, alternative=alternative,
          mode=os.getenv("AGENT_MODE", "claude"), route="direct" if direct else "tools",
          topics=asked_topics(question, evidence),
          model=os.getenv("ANTHROPIC_REWRITE_MODEL") or os.getenv("ANTHROPIC_MODEL") if direct
          else os.getenv("ANTHROPIC_MODEL"), timeout_seconds=2.5 if alternative else 3)
    if "실제 메뉴 정보" in reply.text:
        event("skip", reason="unverified_menu")
        return reply
    try:
        model = rewriter() if direct else client()
        if model:
            text = await compose(model, question, reply.text, evidence, alternative)
            verdict = validation(text, reply.text)
            event("validation", **verdict)
            if verdict["reason"] == "accepted":
                return reply.model_copy(update={"text": text, "fallback": False})
        else:
            event("skip", reason="template_mode" if os.getenv("AGENT_MODE") == "template" else "missing_configuration")
    except Exception as exc:
        event("model_error", error=type(exc).__name__, status=getattr(exc, "status_code", None))
    return reply
