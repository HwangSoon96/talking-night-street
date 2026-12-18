import type { ShopState } from "@/app/_shared/api/types";
import { buildGuide, recommendationFacts, unmetKindAfterChange } from "./guide";
import { DEFAULT_FROM } from "./night";
import {
  nextOrder,
  type Guest,
  type MockState,
  type ShopRecord,
  type StoredMessage,
} from "./state";
import { eunNeun, iGa } from "./text";
import { pushEvent } from "./timeline";

type NewMessage = Pick<StoredMessage, "text" | "facts" | "actions" | "kind" | "shop">;

function addMessage(state: MockState, device: string, guest: Guest, message: NewMessage): void {
  state.messageSeq += 1;
  state.messages.push({
    ...message,
    message_id: `m${state.messageSeq}`,
    seq: state.messageSeq,
    device,
    role: "guest",
    answered: false,
    rejected_kinds: [...guest.rejected_kinds],
    from: guest.from,
  });
}

function addOwnerMessage(state: MockState, device: string, message: NewMessage): void {
  state.messageSeq += 1;
  state.messages.push({
    ...message,
    message_id: `m${state.messageSeq}`,
    seq: state.messageSeq,
    device,
    role: "owner",
    answered: false,
    rejected_kinds: [],
    from: DEFAULT_FROM,
  });
}

function recordUnmet(
  state: MockState,
  device: string,
  shop: ShopRecord,
  kind: string,
  reason: ShopState,
): void {
  const known = state.searches.find((row) => row.device === device && row.kind === kind);
  if (known) {
    known.lost_shop = known.lost_shop ?? shop.id;
    known.unmet = true;
    known.result = "unmet";
    return;
  }
  state.searches.push({
    device,
    kind,
    result: "unmet",
    unmet: true,
    lost_shop: shop.id,
    order: nextOrder(state),
  });
  if (reason === "full" || reason === "soldout" || reason === "closed") {
    pushEvent(state, { type: "unmet", shop_id: shop.id, reason });
  }
}

function alertUnavailable(state: MockState, device: string, guest: Guest, shop: ShopRecord): void {
  const unmetKind = unmetKindAfterChange(state, shop, guest.from);
  if (unmetKind) recordUnmet(state, device, shop, unmetKind, shop.state);
  if (guest.alerted.includes(shop.id)) return;
  guest.alerted.push(shop.id);
  const alternative = buildGuide(state, {
    from: guest.from,
    kind: "any",
    excludeId: shop.id,
    excludeKinds: guest.rejected_kinds,
  }).items[0];
  const reason = `${shop.id}.${shop.state}`;
  if (alternative) {
    addMessage(state, device, guest, {
      kind: "alternative",
      shop: shop.id,
      text: `${alternative.name}도 볼까요?`,
      facts: [
        reason,
        `${alternative.id}.open`,
        `${alternative.id}.margin_${alternative.margin_min}`,
        ...recommendationFacts(state.shops[alternative.id], shop),
      ],
      actions: ["show_alternative"],
    });
    return;
  }
  addMessage(state, device, guest, {
    kind: "alternative",
    shop: shop.id,
    text: `${eunNeun(shop.name)} 지금 주문을 받지 못해요. 지금 안내할 수 있는 다른 가게도 아직 없어요.`,
    facts: [reason],
    actions: [],
  });
}

function alertReopened(state: MockState, device: string, guest: Guest, shop: ShopRecord): void {
  if (guest.selected !== shop.id) return;
  const listed = buildGuide(state, { from: guest.from, kind: "any" }).items;
  if (!listed.some((item) => item.id === shop.id)) return;
  addMessage(state, device, guest, {
    kind: "reopened",
    shop: shop.id,
    text: `${iGa(shop.name)} 다시 손님을 받아요`,
    facts: [`${shop.id}.open`],
    actions: [],
  });
}

function forgetShop(guest: Guest, shopId: string): void {
  const index = guest.alerted.indexOf(shopId);
  if (index >= 0) guest.alerted.splice(index, 1);
}

export function notifyGuests(state: MockState, shop: ShopRecord, previous: ShopState): void {
  for (const [device, guest] of Object.entries(state.guests)) {
    if (shop.state === "full" || shop.state === "soldout" || shop.state === "closed") {
      if (guest.selected === shop.id) alertUnavailable(state, device, guest, shop);
    } else if (shop.state === "open" && (previous === "full" || previous === "soldout")) {
      alertReopened(state, device, guest, shop);
      forgetShop(guest, shop.id);
    }
  }
}

export function notifyOwnersStillFull(state: MockState): void {
  for (const [key, shopId] of Object.entries(state.devices)) {
    const [device, role] = key.split("|");
    if (role !== "owner" || shopId === null || state.shops[shopId].state !== "full") continue;
    addOwnerMessage(state, device, {
      kind: "still_full",
      shop: shopId,
      text: "만석 후 30분이 지났어요. 다시 받을 수 있나요?",
      facts: [],
      actions: [],
    });
  }
}

export function notifyOwnersOfRain(state: MockState): void {
  if (state.phase !== "confirmed") return;
  for (const [key, shopId] of Object.entries(state.devices)) {
    const [device, role] = key.split("|");
    if (role !== "owner" || shopId === null || !state.confirmed_ids.includes(shopId)) continue;
    addOwnerMessage(state, device, {
      kind: "rain",
      shop: shopId,
      text: "비 예보가 있어요. 영업을 유지할까요?",
      facts: [],
      actions: ["keep", "withdraw"],
    });
  }
}
