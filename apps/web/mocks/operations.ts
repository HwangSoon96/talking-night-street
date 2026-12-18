import type { Changed, Cost, Progress, ShopId, ShopState, Step } from "@/app/_shared/api/types";
import { notifyGuests, notifyOwnersOfRain, notifyOwnersStillFull } from "./alerts";
import { addMinutes, atClock, parseIso } from "./clock";
import { invalidPhase, invalidTransition, noConfirmedShops } from "./errors";
import { FINISH_NOW, OPEN_NOW, RAIN_NOW, SETTLE_NOW, SHOP_ORDER, VIRTUAL_SALES } from "./night";
import { judgeSettlement } from "./pledge";
import { canTransition } from "./rules";
import { shopList, type MockState, type ShopRecord } from "./state";
import { advanceTick, closeAllSpans, closeSpan, MINUTES, openSpan } from "./timeline";

export const MANUAL_OPEN_SHOP: ShopId = "H";

export type PledgeDraft = { need: number; last_order: string; cost: Cost; perk?: string | null };

export function progressOf(state: MockState): Progress {
  return {
    phase: state.phase,
    confirmed_ids: state.confirmed_ids,
    stopped: state.stopped,
    rainy: state.rainy,
    crowd_level: state.crowd_level,
  };
}

export function settlementOf(state: MockState, override?: { id: ShopId; need: number }) {
  return judgeSettlement(
    shopList(state)
      .filter((shop) => !shop.resting || override?.id === shop.id)
      .map((shop) => ({
        id: shop.id,
        need: override && override.id === shop.id ? override.need : shop.need,
        no_show_count: shop.no_show_count,
      })),
  );
}

export function changeShopState(state: MockState, shop: ShopRecord, next: ShopState): Changed {
  if (!canTransition(shop.state, next)) throw invalidTransition(shop.state, next);
  const previous = shop.state;
  if (next === "open") {
    advanceTick(state, shop.was_unavailable ? MINUTES.reopen : 0);
    openSpan(state, shop);
  } else if (next === "full" || next === "soldout" || next === "closed") {
    advanceTick(state, MINUTES.unavailable);
    closeSpan(state, shop.id);
    shop.was_unavailable = true;
  }
  shop.state = next;
  shop.changed_at = state.now;
  state.version += 1;
  notifyGuests(state, shop, previous);
  return { shop_id: shop.id, state: next, changed_at: state.now };
}

function settle(state: MockState): void {
  if (state.phase !== "collecting") throw invalidPhase();
  const settlement = settlementOf(state);
  state.confirmed_ids = SHOP_ORDER.filter((id) => settlement.ids.includes(id));
  state.phase = "confirmed";
  state.now = SETTLE_NOW;
}

function open(state: MockState): void {
  if (state.phase !== "confirmed") throw invalidPhase();
  if (state.confirmed_ids.length === 0) throw noConfirmedShops();
  state.phase = "operating";
  state.now = OPEN_NOW;
  state.tick = OPEN_NOW;
  for (const shop of shopList(state)) {
    if (shop.state === "open") {
      for (const span of state.spans[shop.id] ?? []) span.from = OPEN_NOW;
    }
  }
  for (const id of state.confirmed_ids) {
    const shop = state.shops[id];
    if (id !== MANUAL_OPEN_SHOP && shop.state === "unknown") changeShopState(state, shop, "open");
  }
}

function finish(state: MockState): void {
  if (state.phase !== "operating") throw invalidPhase();
  state.phase = "finished";
  state.now = FINISH_NOW;
  closeAllSpans(state);
  for (const shop of shopList(state)) {
    if (shop.state === "open" || shop.state === "full" || shop.state === "soldout") {
      shop.state = "closed";
      shop.changed_at = state.now;
    }
  }
  for (const [id, sales] of Object.entries(VIRTUAL_SALES)) {
    if (!state.sales[id]) state.sales[id] = { ...sales };
  }
}

function rain(state: MockState): void {
  if (state.phase !== "confirmed" || state.rainy) throw invalidPhase();
  state.rainy = true;
  state.now = RAIN_NOW;
  notifyOwnersOfRain(state);
}

const WAIT_MINUTES = 30;
const GUIDING_ENDS_AT = "23:30";

function wait(state: MockState): void {
  const later = addMinutes(state.now, WAIT_MINUTES);
  if (
    state.phase !== "operating" ||
    parseIso(later) >= parseIso(atClock(state.night, GUIDING_ENDS_AT))
  )
    throw invalidPhase();
  state.now = later;
  notifyOwnersStillFull(state);
}

export function applyStep(state: MockState, step: Step): Progress {
  if (step === "settle") settle(state);
  else if (step === "open") open(state);
  else if (step === "finish") finish(state);
  else if (step === "rain") rain(state);
  else if (step === "wait") wait(state);
  else if (step === "stop") state.stopped = true;
  else state.crowd_level = state.crowd_level === "여유" ? "보통" : "여유";
  state.version += 1;
  return progressOf(state);
}

export function restPledge(state: MockState, shop: ShopRecord): void {
  shop.pledge = null;
  shop.resting = true;
  state.version += 1;
}

export function savePledge(state: MockState, shop: ShopRecord, draft: PledgeDraft): void {
  shop.resting = false;
  shop.need = draft.need;
  shop.last_order = draft.last_order;
  shop.perk = draft.perk ?? shop.perk;
  shop.pledge = {
    need: draft.need,
    last_order: draft.last_order,
    cost: draft.cost,
    perk: draft.perk ?? null,
    expected_version: state.version,
  };
  state.version += 1;
}
