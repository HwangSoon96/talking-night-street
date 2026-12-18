import asyncio
import os
import json
import re
from contextlib import suppress
from functools import lru_cache
from agent.trace import event


OWNER_SECONDS = 8
THINKING_OFF = {"claude-haiku-5-5": {"type": "disabled"}, "claude-sonnet-5-5": {"type": "between_tools"}}


def seconds(alternative=False, owner=False):
    return 2.5 if alternative else OWNER_SECONDS if owner else 3


@lru_cache(maxsize=4)
def build(model, fast=False, timeout=3):
    key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not key or not model or os.getenv("AGENT_MODE", "claude") != "claude":
        return None
    from langchain_anthropic import ChatAnthropic
    options = dict(thinking=THINKING_OFF[model], max_tokens=300) if fast and model in THINKING_OFF else {}
    return ChatAnthropic(model=model, api_key=key, timeout=timeout, max_retries=0, **options)


@lru_cache(maxsize=1)
def client():
    return build(os.getenv("ANTHROPIC_MODEL", "").strip())


def rewriter():
    name = os.getenv("ANTHROPIC_REWRITE_MODEL", "").strip() or os.getenv("ANTHROPIC_MODEL", "").strip()
    return build(name, True)


def briefer():
    return build(os.getenv("ANTHROPIC_MODEL", "").strip(), True, OWNER_SECONDS)


async def warm():
    from langchain_core.messages import HumanMessage
    models = {id(m): m for m in (client(), rewriter(), briefer()) if m is not None}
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


NO_OFFERS = ("근거에 없는 위치, 영업시간, 메뉴, 예약 이야기를 하지 말고, 더 안내하겠다는 약속이나 "
             "확인해 보라는 권유를 덧붙이지 마세요.")
UNSUPPORTED_OFFERS = (
    r"영업\s*시간", r"위치", r"메뉴", r"예약", r"필요하(?:시)?면",
    r"(?:안내|알려|도와|찾아)\s*(?:해\s*)?드(?:릴|려|리)",
    r"(?:확인|문의|연락)\s*(?:해\s*보|하세요|하시|해\s*주|을\s*권)",
)


def offers_beyond(text, source):
    return [found[0] for pattern in UNSUPPORTED_OFFERS
            if (found := re.search(pattern, text)) and not re.search(pattern, source)]


def values(s):
    return set(re.findall(r"\d+(?::\d+|\.\d+)?(?:원|분|곳|명|건|배|잔|%)?|[가-힣]+(?:집|식당|카페|점|치킨|피자|국수)", s.replace(",", "")))


def validation(text, source, allowed=frozenset()):
    if not text:
        return {"reason": "empty"}
    if re.search(r"보장(?!되지 않|되진 않|되지는 않|하지 않|하진 않|할 수 없|하기 어렵)|무조건|반드시|확실히|틀림없이|100%|수익 확정|돈을 벌|이익이 나|흑자", text):
        return {"reason": "guarantee"}
    if len(re.split(r"[!?]+|\.(?!\d)", text.rstrip(".!?"))) > 3:
        return {"reason": "sentence_limit"}
    if offers := offers_beyond(text, source):
        return {"reason": "unsupported_offer", "unexpected": offers}
    expected, actual = values(source), values(text) - (set(allowed) - values(source))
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


def finished_text(step, message):
    stop_reason = message.response_metadata.get("stop_reason")
    text = message.text.strip()
    event("model_response", step=step, text=text, stop_reason=stop_reason,
          usage=getattr(message, "usage_metadata", None))
    return (text, None) if stop_reason == "end_turn" else (None, stop_reason or "missing_stop_reason")


async def compose(model, question, template, evidence, alternative):
    from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage
    if alternative or not needs_tools(question, evidence):
        messages = [
            SystemMessage(content="검증된 안내를 자연스러운 한국어 세 문장 이내로 다듬으세요. "
                          "숫자와 단위, 가게명, 조건을 유지하고 사실이나 수익 보장을 추가하지 마세요. " + NO_OFFERS),
            HumanMessage(content=template),
        ]
        event("model_request", step="direct", system=messages[0].content, input=template)
        async with asyncio.timeout(seconds(alternative)):
            return finished_text("direct", await model.ainvoke(messages))
    evidence = {k: evidence[k] for k in asked_topics(question, evidence)}
    tools = [dict(name=k, description=k, input_schema={"type": "object", "properties": {},
             "additionalProperties": False}) for k in evidence]
    calls = [dict(name=k, args={}, id=f"toolu_{i}", type="tool_call") for i, k in enumerate(evidence)]
    required = sorted(values(template))
    messages = [SystemMessage(content="검증된 요약을 사장님 질문에 답하는 말투로 짧게 고쳐 쓰세요. 세 문장, 120자 이내로 쓰고 "
                              "수익을 장담하지 마세요. 반드시 그대로 쓸 값: " + ", ".join(required) + ". "
                              "이 값과 질문에 나온 조건 밖의 숫자는 쓰지 마세요. " + NO_OFFERS),
                HumanMessage(content=question),
                AIMessage(content="", tool_calls=calls)]
    for call in calls:
        event("tool_result", name=call["name"], args={}, result=evidence[call["name"]])
        messages.append(ToolMessage(content=json.dumps(evidence[call["name"]], ensure_ascii=False),
                                    tool_call_id=call["id"], name=call["name"]))
    messages.append(HumanMessage(content="검증된 요약: " + template))
    event("model_request", step="answer", system=messages[0].content, input=messages[-1].content,
          tools=list(evidence))
    async with asyncio.timeout(OWNER_SECONDS):
        return finished_text("answer", await model.bind_tools(tools, tool_choice={"type": "none"}).ainvoke(messages))


async def render(question, reply, evidence, alternative=False):
    direct = alternative or not needs_tools(question, evidence)
    allowed = set() if direct else values(question)
    event("prepared", allowed=sorted(allowed), template=reply.text, evidence=evidence, alternative=alternative,
          mode=os.getenv("AGENT_MODE", "claude"), route="direct" if direct else "tools",
          topics=asked_topics(question, evidence),
          model=(os.getenv("ANTHROPIC_REWRITE_MODEL") or os.getenv("ANTHROPIC_MODEL")) if direct
          else os.getenv("ANTHROPIC_MODEL"),
          timeout_seconds=seconds(alternative, owner=not direct))
    if "실제 메뉴 정보" in reply.text:
        event("skip", reason="unverified_menu")
        return reply
    try:
        model = rewriter() if direct else briefer()
        if model:
            text, unfinished = await compose(model, question, reply.text, evidence, alternative)
            verdict = {"reason": unfinished} if unfinished else validation(text, reply.text, allowed)
            event("validation", **verdict)
            if verdict["reason"] == "accepted":
                return reply.model_copy(update={"text": text, "fallback": False})
        else:
            event("skip", reason="template_mode" if os.getenv("AGENT_MODE") == "template" else "missing_configuration")
    except Exception as exc:
        event("model_error", error=type(exc).__name__, status=getattr(exc, "status_code", None))
    return reply
