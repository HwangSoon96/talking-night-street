import type { TimelineEvent } from "@/app/_shared/api/types";
import { addMinutes, earlierOf } from "./clock";
import { TIMELINE_TO } from "./night";
import type { MockState, ShopRecord } from "./state";

const LAST_TICK = "2026-12-25T23:59:00+09:00";
export const MINUTES = { unavailable: 11, reopen: 4, route: 2, arrive: 9 };

export function advanceTick(state: MockState, minutes: number): void {
  state.tick = earlierOf(addMinutes(state.tick, minutes), LAST_TICK);
}

export function openSpan(state: MockState, shop: ShopRecord): void {
  const spans = state.spans[shop.id] ?? [];
  spans.push({ from: state.tick, to: null });
  state.spans[shop.id] = spans;
}

export function closeSpan(state: MockState, shopId: string, at = state.tick): void {
  const open = (state.spans[shopId] ?? []).find((span) => span.to === null);
  if (open) open.to = at;
}

export function closeAllSpans(state: MockState): void {
  for (const shopId of Object.keys(state.spans)) closeSpan(state, shopId, TIMELINE_TO);
}

export function pushEvent(state: MockState, event: Omit<TimelineEvent, "at">): void {
  state.events.push({ at: state.tick, ...event });
}
