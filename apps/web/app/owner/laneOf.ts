import type { Owner } from "@/app/_shared/api/types";
import { SHOP_NAMES, type LaneShop } from "@/app/_shared/ui";

const LANE_ORDER = ["N", "H", "C", "S"];

export function confirmedLane(owner: Owner, lit: boolean): LaneShop[] {
  const ids = new Set(owner.confirmed_ids ?? []);
  return LANE_ORDER.filter((id) => ids.has(id) && SHOP_NAMES[id]).map((id) => ({
    id,
    name: SHOP_NAMES[id].name,
    kind: SHOP_NAMES[id].kind,
    lit,
    mine: id === owner.shop.id,
  }));
}
