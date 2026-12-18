import type { Report, Timeline } from "@/app/_shared/api/types";

export const NIGHT_TIMELINE: Timeline = {
  from: "2026-12-25T22:00:00+09:00",
  to: "2026-12-26T00:00:00+09:00",
  shops: [
    {
      id: "N",
      last_order: "23:40",
      open_spans: [{ from: "2026-12-25T22:00:00+09:00", to: "2026-12-25T23:40:00+09:00" }],
    },
    {
      id: "H",
      last_order: "23:30",
      open_spans: [{ from: "2026-12-25T22:30:00+09:00", to: "2026-12-25T22:41:00+09:00" }],
    },
  ],
  events: [
    { at: "2026-12-25T22:41:00+09:00", type: "unmet", shop_id: "H", reason: "full" },
    { at: "2026-12-25T22:52:00+09:00", type: "alternative_arrive", shop_id: "N", reason: null },
  ],
};

export function reportOf(overrides: Partial<Report> = {}): Report {
  return {
    routes: 1,
    arrivals: 1,
    phase: "finished",
    confirmed_shops: [
      { id: "N", name: "밤골국수" },
      { id: "S", name: "골목분식점" },
      { id: "C", name: "늦은밤카페" },
      { id: "H", name: "달밤한식당" },
    ],
    share_url: "/guest?from=Y01",
    unmet: { korean: 1 },
    unknown: 0,
    lost_sessions: 1,
    alternative_arrivals: 1,
    alternative_rate: 1,
    fulfillment_rate: 1,
    alley_sales_total: { low: 180000, high: 240000 },
    night_crowd_summary: {
      crowd_level: "보통",
      subway_ratio: 1.25,
      as_of: "2026-12-26T00:01:00+09:00",
    },
    by_shop: { N: 1, S: 0, C: 0, H: 0 },
    timeline: NIGHT_TIMELINE,
    ...overrides,
  };
}
