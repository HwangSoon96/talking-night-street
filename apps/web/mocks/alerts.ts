import type { ShopState } from "@/app/_shared/api/types";
import { buildGuide, unmetKindAfterChange } from "./guide";
import {
  nextOrder,
  type Guest,
  type MockState,
  type ShopRecord,
  type StoredMessage,
} from "./state";
import { eunNeun, iGa } from "./text";
import { pushEvent } from "./timeline";

function addMessage(
  state: MockState,
  device: string,
  guest: Guest,
  message: Pick<StoredMessage, "text" | "facts" | "actions" | "kind" | "shop">,
): void {
  state.messageSeq += 1;
  state.messages.push({
    ...message,
    message_id: `m${state.messageSeq}`,
    seq: state.messageSeq,
    device,
    rejected_kinds: [...guest.rejected_kinds],
    from: guest.from,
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
      ],
      actions: ["show_alternative", "dismiss"],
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
  if (!guest.dismissed.includes(shop.id) || guest.reopened.includes(shop.id)) return;
  guest.reopened.push(shop.id);
  addMessage(state, device, guest, {
    kind: "reopened",
    shop: shop.id,
    text: `${iGa(shop.name)} 다시 손님을 받아요`,
    facts: [`${shop.id}.open`],
    actions: ["view_reopened"],
  });
}

function forgetShop(guest: Guest, shopId: string): void {
  for (const list of [guest.alerted, guest.dismissed, guest.reopened]) {
    const index = list.indexOf(shopId);
    if (index >= 0) list.splice(index, 1);
  }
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
