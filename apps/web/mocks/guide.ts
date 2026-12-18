import type { Guide, GuideStatus, Item } from "@/app/_shared/api/types";
import { clockOf } from "./clock";
import { arrivalCodeOf } from "./night";
import { canOrder, guideHours, isUnavailable, marginMinutes, walkMinutes } from "./rules";
import { shopList, type MockState, type ShopRecord } from "./state";

export type GuideQuery = {
  from: string;
  kind: string;
  excludeId?: string | null;
  excludeKinds?: string[];
};

function alleyCodes(state: MockState): string[] {
  const ids = shopList(state).map((shop) => shop.id);
  return [...ids, ...ids.map(arrivalCodeOf)];
}

export function guideStatus(state: MockState): GuideStatus {
  if (state.stopped) return "stopped";
  if (state.phase !== "operating") return "not_operating";
  if (!guideHours(state.now)) return "outside_hours";
  return "active";
}

function likeness(shop: ShopRecord, lost: ShopRecord | undefined) {
  if (!lost) return { sameKind: 0, sharedTags: 0 };
  return {
    sameKind: Number(shop.kind === lost.kind),
    sharedTags: shop.tags.filter((tag) => lost.tags.includes(tag)).length,
  };
}

export function recommendationFacts(shop: ShopRecord, lost: ShopRecord): string[] {
  if (shop.kind === lost.kind) return [`${shop.id}.same_kind`];
  const shared = lost.tags.filter((tag) => shop.tags.includes(tag));
  if (shared.length === 0) return [`${shop.id}.most_time`];
  return shared.map((tag) => `${shop.id}.shared_${tag}`);
}

export function matchesKind(shop: ShopRecord, kind: string): boolean {
  return kind === "any" || kind === shop.kind || shop.tags.includes(kind);
}

function toItem(state: MockState, shop: ShopRecord, walk: number): Item {
  return {
    id: shop.id,
    name: shop.name,
    kind: shop.kind,
    dalbit_voucher: shop.dalbit_voucher,
    perk: shop.perk,
    last_order: shop.last_order,
    confirmed_at: clockOf(shop.changed_at ?? state.now),
    margin_min: marginMinutes(state.now, walk, shop.last_order),
  };
}

export function buildGuide(state: MockState, query: GuideQuery): Guide {
  const walk = walkMinutes(query.from, alleyCodes(state));
  const status = guideStatus(state);
  const skipKinds = query.excludeKinds ?? [];
  const items =
    status === "active"
      ? shopList(state)
          .filter(
            (shop) =>
              state.confirmed_ids.includes(shop.id) &&
              shop.state === "open" &&
              shop.id !== query.excludeId &&
              !skipKinds.includes(shop.kind) &&
              matchesKind(shop, query.kind) &&
              canOrder(state.now, walk, shop.last_order),
          )
          .map((shop) => toItem(state, shop, walk))
      : [];
  const lost = shopList(state).find((shop) => shop.id === query.excludeId);
  const likenessOf = (item: Item) => likeness(state.shops[item.id], lost);
  items.sort((a, b) => {
    const [left, right] = [likenessOf(a), likenessOf(b)];
    return (
      right.sameKind - left.sameKind ||
      right.sharedTags - left.sharedTags ||
      b.margin_min - a.margin_min ||
      a.id.localeCompare(b.id)
    );
  });
  return {
    status,
    from: query.from,
    kind: query.kind,
    walk_min: walk,
    crowd: state.crowd_level,
    items,
  };
}

export type SearchOutcome = {
  result: "found" | "unmet" | "unknown" | "blocked";
  reasons: string[];
};

export function searchOutcome(state: MockState, guide: Guide, kind: string): SearchOutcome {
  if (guide.items.length > 0) return { result: "found", reasons: [] };
  if (guide.status !== "active") return { result: "blocked", reasons: [guide.status] };
  const unconfirmed = shopList(state)
    .filter(
      (shop) =>
        state.confirmed_ids.includes(shop.id) &&
        matchesKind(shop, kind) &&
        shop.state === "unknown",
    )
    .map((shop) => `${shop.id}.unknown`)
    .sort();
  if (unconfirmed.length > 0) return { result: "unknown", reasons: unconfirmed };
  return { result: "unmet", reasons: [`${kind}.none`] };
}

export function unmetKindAfterChange(
  state: MockState,
  shop: ShopRecord,
  from: string,
): string | null {
  if (!isUnavailable(shop.state)) return null;
  const sameKind = buildGuide(state, { from, kind: shop.kind, excludeId: shop.id });
  return sameKind.items.length === 0 ? shop.kind : null;
}
