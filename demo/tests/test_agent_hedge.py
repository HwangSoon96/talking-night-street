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
