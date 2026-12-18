import type { Report, ShopSummary, Timeline } from "@/app/_shared/api/types";
import { earlierOf } from "./clock";
import { TIMELINE_FROM, TIMELINE_TO, SHOP_ORDER } from "./night";
import { lastOrderAt } from "./rules";
import type { ArchivedReport, LinkRow, MockState, SearchRow, Span } from "./state";

const MIN_SHOPS_FOR_SHOP_COUNTS = 3;
const MIN_REPORTS_FOR_ALLEY_SALES = 3;
const FULFILLED_STATES = ["open", "full", "soldout", "closed"];
const SHARE_PATH = "/guest?from=Y01";

function alternativeSessions(
  lost: SearchRow[],
  links: LinkRow[],
): { denominator: number; numerator: number } {
  const lostByDevice = new Map<string, SearchRow>();
  for (const row of lost) if (!lostByDevice.has(row.device)) lostByDevice.set(row.device, row);
  const routed = new Set(
    links
      .filter((link) => {
        const loss = lostByDevice.get(link.device);
        return link.step === "route" && loss !== undefined && link.order >= loss.order;
      })
      .map((link) => `${link.device}:${link.to_shop}`),
  );
  const reached = new Set(
    links
      .filter((link) => {
        const loss = lostByDevice.get(link.device);
        return (
          link.step === "arrive" &&
          loss !== undefined &&
          link.to_shop !== loss.lost_shop &&
          routed.has(`${link.device}:${link.to_shop}`)
        );
      })
      .map((link) => link.device),
  );
  return { denominator: lostByDevice.size, numerator: reached.size };
}

function alleySales(state: MockState): Report["alley_sales_total"] {
  const entries = Object.values(state.sales);
  if (entries.length < MIN_REPORTS_FOR_ALLEY_SALES) return null;
  return {
    low: entries.reduce((sum, entry) => sum + entry.low, 0),
    high: entries.reduce((sum, entry) => sum + entry.high, 0),
  };
}

function fulfillment(state: MockState): number | null {
  if (state.phase !== "finished" || state.confirmed_ids.length === 0) return null;
  const done = state.confirmed_ids.filter((id) =>
    FULFILLED_STATES.includes(state.shops[id].state),
  ).length;
  return Math.round((done / state.confirmed_ids.length) * 10_000) / 10_000;
}

function spansUntilLastOrder(state: MockState, shopId: string): Span[] {
  const lastOrder = lastOrderAt(state.now, state.shops[shopId].last_order);
  return (state.spans[shopId] ?? [])
    .filter((span) => span.to === null || span.from < lastOrder)
    .map((span) => ({
      from: span.from,
      to: span.to === null ? null : earlierOf(span.to, lastOrder),
    }));
}

function timelineOf(state: MockState, hideShopCounts: boolean): Timeline {
  return {
    from: TIMELINE_FROM,
    to: TIMELINE_TO,
    shops: SHOP_ORDER.filter((id) => state.confirmed_ids.includes(id)).map((id) => ({
      id,
      last_order: state.shops[id].last_order,
      open_spans: spansUntilLastOrder(state, id),
    })),
    events: state.events.filter((event) => !hideShopCounts || event.type === "unmet"),
  };
}

function phonesOf(links: MockState["links"], step: string): number {
  return new Set(links.filter((link) => link.step === step).map((link) => link.device)).size;
}

export function officeReport(state: MockState): Report {
  const confirmed = state.confirmed_ids;
  const arrivals = state.links.filter((link) => link.step === "arrive");
  const lost = state.searches.filter((row) => row.lost_shop !== null);
  const { denominator, numerator } = alternativeSessions(lost, state.links);
  const showShopCounts = confirmed.length >= MIN_SHOPS_FOR_SHOP_COUNTS;
  const unmet: Record<string, number> = {};
  for (const row of state.searches) if (row.unmet) unmet[row.kind] = (unmet[row.kind] ?? 0) + 1;
  const reported = state.phase === "operating" || state.phase === "finished";
  return {
    phase: state.phase,
    confirmed_shops: confirmed.map((id) => ({ id, name: state.shops[id].name })),
    share_url: state.phase === "collecting" ? null : SHARE_PATH,
    routes: phonesOf(state.links, "route"),
    arrivals: phonesOf(state.links, "arrive"),
    unmet,
    unknown: state.searches.filter((row) => row.result === "unknown").length,
    lost_sessions: denominator,
    alternative_arrivals: numerator,
    alternative_rate:
      denominator > 0 ? Math.round((numerator / denominator) * 10_000) / 10_000 : null,
    fulfillment_rate: fulfillment(state),
    alley_sales_total: alleySales(state),
    night_crowd_summary: reported
      ? { crowd_level: state.crowd_level, subway_ratio: 1.25, as_of: state.now }
      : null,
    by_shop: showShopCounts
      ? Object.fromEntries(
          confirmed.map((id) => [id, arrivals.filter((link) => link.to_shop === id).length]),
        )
      : null,
    timeline: timelineOf(state, !showShopCounts),
  };
}

export function finishedReports(state: MockState): ArchivedReport[] {
  if (state.phase !== "finished") return state.archive;
  const latest = {
    epoch: state.epoch,
    night: state.night,
    report: { ...officeReport(state), share_url: null },
  };
  return [latest, ...state.archive];
}

export function shopSummary(state: MockState, shopId: string): ShopSummary {
  const mine = state.links.filter((link) => link.to_shop === shopId);
  return {
    shop_id: shopId,
    routes: phonesOf(mine, "route"),
    arrivals: phonesOf(mine, "arrive"),
  };
}
