import type { Cost, Owner, ShopId } from "@/app/_shared/api/types";

export type History = Owner["history"][number];

export type ShopSeed = {
  id: ShopId;
  name: string;
  kind: string;
  tags: string[];
  dalbit_voucher: boolean;
  perk: string;
  need: number;
  last_order: string;
  no_show_count: number;
};

export const SHOP_ORDER: ShopId[] = ["N", "S", "C", "H"];
export const DEFAULT_FROM = "Y01";

export function arrivalCodeOf(shopId: ShopId): string {
  return `qr-${shopId}`;
}

export const NIGHT = "2026-12-25";
export const COLLECTING_NOW = "2026-12-22T18:00:00+09:00";
export const SETTLE_NOW = "2026-12-23T21:00:00+09:00";
export const RAIN_NOW = "2026-12-25T13:00:00+09:00";
export const OPEN_NOW = "2026-12-25T22:30:00+09:00";
export const FINISH_NOW = "2026-12-26T00:01:00+09:00";
export const TIMELINE_FROM = "2026-12-25T22:00:00+09:00";
export const TIMELINE_TO = "2026-12-26T00:00:00+09:00";

export const DEFAULT_COST: Cost = {
  close: "22:00",
  staff: 1,
  wage: 10700,
  premium_bp: 0,
  food_bp: 4070,
  ticket: 67000,
};

export const CANDIDATE = {
  ratio: 1.25,
  event: false,
  as_of: "2026-11-29",
  mode: "snapshot",
  source: null,
};

export const SHOP_SEEDS: ShopSeed[] = [
  {
    id: "N",
    name: "밤골국수",
    kind: "noodle",
    tags: ["따뜻한 국물", "가벼운 식사", "해장"],
    dalbit_voucher: true,
    perk: "음료 1잔",
    need: 2,
    last_order: "23:40",
    no_show_count: 0,
  },
  {
    id: "S",
    name: "골목분식점",
    kind: "snack",
    tags: ["간단한 야식", "매콤한 음식"],
    dalbit_voucher: true,
    perk: "튀김 1개 추가",
    need: 2,
    last_order: "23:20",
    no_show_count: 0,
  },
  {
    id: "C",
    name: "늦은밤카페",
    kind: "cafe",
    tags: ["디저트", "조용한 자리", "따뜻한 음료"],
    dalbit_voucher: false,
    perk: "사이즈 업",
    need: 3,
    last_order: "23:30",
    no_show_count: 0,
  },
  {
    id: "H",
    name: "달밤한식당",
    kind: "korean",
    tags: ["따뜻한 국물", "든든한 식사", "해장"],
    dalbit_voucher: true,
    perk: "음료 1잔",
    need: 4,
    last_order: "23:30",
    no_show_count: 0,
  },
];

export const SEED_HISTORY: History[] = [
  { shop: "C", night: "2026-12-11", low: 10000, high: 20000, target: 36088 },
  { shop: "C", night: "2026-12-18", low: 20000, high: 30000, target: 36088 },
];

export const LAST_NIGHT: Record<ShopId, NonNullable<Owner["last_night"]>> = {
  H: { night: "2026-12-18", turned_away: 4, unmet: 2 },
};

export const VIRTUAL_SALES: Record<string, { low: number; high: number }> = {
  N: { low: 60000, high: 80000 },
  S: { low: 60000, high: 80000 },
  C: { low: 60000, high: 80000 },
};

export const KIND_NOUN: Record<string, string> = {
  korean: "한식",
  noodle: "국수",
  snack: "분식",
  cafe: "카페",
};
