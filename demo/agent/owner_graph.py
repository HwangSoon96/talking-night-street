from agent.graph import Handler, build_graph
from core.ports import StoreReader


def build(stores: StoreReader, handler: Handler):
    return build_graph("owner", stores, handler)
