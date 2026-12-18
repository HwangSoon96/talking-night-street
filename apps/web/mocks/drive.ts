import type { ShopId, ShopState, Step } from "@/app/_shared/api/types";
import { createSpace } from "./space";
import { initialState, type MockState } from "./state";
import { applyStep, changeShopState, savePledge } from "./operations";
import { costOf } from "./owner";
import { readMock, writeMock } from "./store";

function withSpace(): MockState {
  const current = readMock();
  return current.space ? current : createSpace(initialState());
}

function mutate(change: (state: MockState) => void): void {
  const state = withSpace();
  change(state);
  writeMock(state);
}

export function mockState(): MockState {
  return readMock();
}

export function driveStep(step: Step): void {
  mutate((state) => {
    applyStep(state, step);
  });
}

export function driveShopState(shopId: ShopId, next: ShopState): void {
  mutate((state) => {
    const shop = state.shops[shopId];
    if (shop.state === next) return;
    if (shop.state === "unknown" && next !== "open" && next !== "cancelled") {
      changeShopState(state, shop, "open");
    }
    changeShopState(state, shop, next);
  });
}

export function drivePledge(shopId: ShopId, need: number): void {
  mutate((state) => {
    const shop = state.shops[shopId];
    savePledge(state, shop, {
      need,
      last_order: shop.last_order,
      cost: costOf(shop),
      perk: shop.perk,
    });
  });
}
