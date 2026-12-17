import pytest

from agent import guest_graph, owner_graph
from core.ports import Ctx
from core.samples import FakeStoreReader, NIGHT, sample
from core.schemas import Reply


@pytest.mark.parametrize("role,module", [("owner", owner_graph), ("guest", guest_graph)])
def test_graph_without_ops(role, module):
    ctx = Ctx("demo01", 1, NIGHT["night"], NIGHT["now"], role,
              "H" if role == "owner" else None, "device", 1)

    def handler(state, stores):
        assert stores.candidate(None, state["ctx"]) == NIGHT["candidate"]
        return Reply.model_validate(sample("POST /agent/chat")["data"])

    graph = module.build(FakeStoreReader(), handler)
    assert graph.invoke({"ctx": ctx, "text": "test"})["reply"].fallback
