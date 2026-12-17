"""사장 에이전트 (공급 조율).

도구: get_candidate_nights, calculate_break_even, simulate_pledge, get_store_history,
      get_unmet_demand, get_crowd_status, get_weather_forecast (모두 읽기 전용)
TODO(A): LangGraph 그래프 구성, 3초 타임아웃 시 fallback=true
"""
from agent.graph import Handler, build_graph
from core.ports import StoreReader


def build(stores: StoreReader, handler: Handler):
    return build_graph("owner", stores, handler)
