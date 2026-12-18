import asyncio

import pytest

from agent.claude import hedged


class Model:
    def __init__(self, delays):
        self.delays = list(delays)
        self.calls = 0

    async def ainvoke(self, messages):
        delay = self.delays[self.calls]
        self.calls += 1
        await asyncio.sleep(delay)
        if delay < 0:
            raise RuntimeError("fail")
        return f"answer-{self.calls}-{delay}"


def run(coro):
    return asyncio.run(coro)


def test_fast_answer_needs_one_call():
    model = Model([0.01, 0.01])
    assert run(hedged(model, [], 1, delay=0.2)).startswith("answer-1")
    assert model.calls == 1


def test_slow_first_call_is_overtaken_by_second():
    model = Model([0.8, 0.05])
    assert run(hedged(model, [], 1, delay=0.1)) == "answer-2-0.05"
    assert model.calls == 2


def test_gives_up_at_total_budget():
    with pytest.raises(TimeoutError):
        run(hedged(Model([0.5, 0.5]), [], 0.2, delay=0.05))


def test_one_failure_still_uses_the_other():
    class Flaky(Model):
        async def ainvoke(self, messages):
            self.calls += 1
            if self.calls == 1:
                await asyncio.sleep(0.15)
                raise RuntimeError("fail")
            await asyncio.sleep(0.1)
            return "second"
    assert run(hedged(Flaky([]), [], 1, delay=0.05)) == "second"


def test_meta_talk_about_evidence_is_rejected():
    from agent.claude import validation
    source = "걸어서 8분 거리에서 국수집에 주문할 수 있어요."
    bad = '"걸어서 8분 거리"라는 정보는 확인된 내용이라 그대로 전해드릴게요. 국수집 주문 가능 여부는 말씀드릴 수 없어요.'
    assert validation(bad, source)["reason"] == "meta_talk"
    assert validation("걸어서 8분 거리 국수집에서 주문하실 수 있어요.", source)["reason"] == "accepted"


def test_early_failure_returns_without_extra_call():
    class Flaky(Model):
        async def ainvoke(self, messages):
            self.calls += 1
            raise RuntimeError("529")
    model = Flaky([])
    with pytest.raises(RuntimeError):
        run(hedged(model, [], 1, delay=0.5))
    assert model.calls == 1


def test_both_failing_raise():
    class Broken(Model):
        async def ainvoke(self, messages):
            self.calls += 1
            raise RuntimeError("down")
    with pytest.raises(RuntimeError):
        run(hedged(Broken([]), [], 1, delay=0.5))
