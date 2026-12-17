"""Single injectable node per role until A wires tool selection and fact checks."""
from typing import Callable, TypedDict

from langgraph.graph import END, START, StateGraph

from core.ports import Ctx, StoreReader
from core.schemas import Reply


class State(TypedDict, total=False):
    ctx: Ctx
    text: str
    reply: Reply


Handler = Callable[[State, StoreReader], Reply]


def build_graph(role: str, stores: StoreReader, handle: Handler):
    def respond(state: State):
        if state["ctx"].role != role:
            raise ValueError("role mismatch")
        return {"reply": handle(state, stores)}

    graph = StateGraph(State)
    graph.add_node(role, respond)
    graph.add_edge(START, role)
    graph.add_edge(role, END)
    return graph.compile()
