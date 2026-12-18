import type { Shop } from "@/app/_shared/api/types";
import { SHOP_NAMES, type LaneShop } from "@/app/_shared/ui";
import type { Night } from "./doorScript";

const SEARCHING = "탐색 중";
const DARK = "꺼짐";

const SIGN_WORDS: Record<Shop["state"], string> = {
  unknown: SEARCHING,
  open: "켜짐",
  full: "만석",
  soldout: "재료 소진",
  closed: "영업 끝",
  cancelled: "오늘 쉼",
};

const LANE_ORDER: Record<Shop["state"], number> = {
  open: 0,
  unknown: 1,
  full: 2,
  soldout: 2,
  closed: 2,
  cancelled: 2,
};

function mayStillOpen(shop: Shop, night: Night): boolean {
  if (night.phase === "collecting") return true;
  return night.phase !== "finished" && night.confirmed_ids.includes(shop.id);
}

function signWords(shop: Shop, night: Night): string {
  return shop.state === "unknown" && !mayStillOpen(shop, night) ? DARK : SIGN_WORDS[shop.state];
}

const FIRST_LANE_ORDER = ["N", "H", "C", "S"];

const signsBeforeFirstAnswer: LaneShop[] = FIRST_LANE_ORDER.map((id) => ({
  id,
  ...SHOP_NAMES[id],
  lit: false,
  status: SEARCHING,
}));

function closedWhenNightEnds(shop: Shop, night: Night): Shop {
  const servedTonight = shop.state !== "unknown" && shop.state !== "cancelled";
  return night.phase === "finished" && servedTonight ? { ...shop, state: "closed" } : shop;
}

export function laneSignsOf(night: Night | undefined): LaneShop[] {
  if (!night) return signsBeforeFirstAnswer;
  return night.shops
    .map((shop) => closedWhenNightEnds(shop, night))
    .toSorted((a, b) => LANE_ORDER[a.state] - LANE_ORDER[b.state])
    .map((shop) => ({
      id: shop.id,
      name: shop.name,
      kind: shop.kind,
      lit: shop.state === "open",
      status: signWords(shop, night),
    }));
}
