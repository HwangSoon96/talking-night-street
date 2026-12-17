"""손님 에이전트 (수요 연결).

기억: preferred_tags, selected_shop, rejected_kinds, rejected_shops
도구: find_available_stores, get_alternative_store, get_crowd_status, get_weather_forecast
TODO(A): 만석 대안 제안 2.5초 타임아웃 시 fallback=true
"""
from agent.graph import Handler, build_graph
from core.ports import StoreReader


def build(stores: StoreReader, handler: Handler):
    return build_graph("guest", stores, handler)
