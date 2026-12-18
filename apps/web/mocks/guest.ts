import type {
  Answer,
  Guide,
  Item,
  Linked,
  LinkStep,
  Messages,
  Reply,
  SearchResult,
} from "@/app/_shared/api/types";
import { actionUnavailable, alreadyResponded, guideStopped, shopUnavailable } from "./errors";
import { buildGuide, searchOutcome } from "./guide";
import { KIND_NOUN } from "./night";
import { respondOwnerAction } from "./owner";
import {
  guestOf,
  nextOrder,
  shopList,
  type Guest,
  type MockState,
  type ShopRecord,
  type StoredMessage,
} from "./state";
import type { Auth } from "./space";
import { copula, eulReul, eunNeun } from "./text";
import { advanceTick, MINUTES, pushEvent } from "./timeline";
import { isUnderstood, readWish, type Wish } from "./wish";

const MENU_NOTICE = "실제 메뉴 정보는 확인되지 않아 업종과 태그 기준으로 안내해요.";
const NOT_UNDERSTOOD = "잘 못 알아들었어요. 드시고 싶은 음식이나 업종을 말씀해 주세요.";

const idleText: Record<string, string> = {
  stopped: "주민 분들이 안내를 잠시 멈춰 달라고 하셨어요. 조금 뒤에 다시 확인해 주세요.",
  not_operating: "지금은 안내 시간이 아니에요. 문을 연 가게가 확인되면 알려 드릴게요.",
  outside_hours: "안내는 저녁 6시부터 11시 30분 전까지만 해요.",
};

function fitCount(item: Item, state: MockState, guest: Guest): number {
  const tags = state.shops[item.id].tags;
  return tags.filter((tag) => guest.preferred_tags.includes(tag)).length;
}

export function chooseItems(
  state: MockState,
  guest: Guest,
  kind: string,
): { guide: Guide; items: Item[] } {
  const guide = buildGuide(state, { from: guest.from, kind, excludeKinds: guest.rejected_kinds });
  if (guest.preferred_tags.length === 0) return { guide, items: guide.items };
  const fitted = guide.items
    .filter((item) => fitCount(item, state, guest) > 0)
    .sort(
      (a, b) =>
        fitCount(b, state, guest) - fitCount(a, state, guest) || b.margin_min - a.margin_min,
    );
  return { guide, items: fitted };
}

const PLACE_WORDS = ["골목", "가게", "식당"];

function namedLength(text: string, shop: ShopRecord): number {
  const plain = text.replace(/\s+/g, "");
  if (!plain) return 0;
  if (plain.includes(shop.name)) return shop.name.length;
  const startsATag = shop.tags.some((tag) => tag.replace(/\s+/g, "").startsWith(plain));
  if (shop.name.includes(plain) || KIND_NOUN[shop.kind].includes(plain) || startsATag)
    return plain.length;
  const words = text
    .split(/[\s,.?!]+/)
    .filter((word) => word.length >= 2 && !PLACE_WORDS.includes(word) && shop.name.includes(word));
  return Math.max(0, ...words.map((word) => word.length));
}

function matchingItems(state: MockState, text: string, items: Item[]): Item[] {
  const plain = text.replace(/\s+/g, "");
  return items
    .filter((item) => namedLength(text, state.shops[item.id]) > 0)
    .sort((a, b) => Number(b.name.startsWith(plain)) - Number(a.name.startsWith(plain)));
}

function closestShopId(
  state: MockState,
  guest: Guest,
  text: string,
  kind: string,
  items: Item[],
): string | null {
  const nearby =
    items.length > 0
      ? items
      : buildGuide(state, { from: guest.from, kind: "any", excludeKinds: guest.rejected_kinds })
          .items;
  const kindTags = shopList(state)
    .filter((shop) => shop.kind === kind || namedLength(text, shop) > 0)
    .flatMap((shop) => shop.tags);
  const wanted = new Set([...guest.preferred_tags, ...kindTags]);
  const sharedTags = (item: Item) =>
    namedLength(text, state.shops[item.id]) > 0
      ? 0
      : state.shops[item.id].tags.filter((tag) => wanted.has(tag)).length;
  const [closest] = [...nearby].sort(
    (a, b) =>
      namedLength(text, state.shops[b.id]) - namedLength(text, state.shops[a.id]) ||
      sharedTags(b) - sharedTags(a),
  );
  return closest?.id ?? null;
}

function factsOf(items: Item[]): string[] {
  return items.flatMap((item) => [`${item.id}.open`, `${item.id}.margin_${item.margin_min}`]);
}

function rejectedNouns(kinds: string[]): string {
  return kinds.map((kind) => KIND_NOUN[kind] ?? kind).join("·");
}

function foundText(guest: Guest, items: Item[]): string {
  const names = items.map((item) => item.name).join(", ");
  const rejected =
    guest.rejected_kinds.length > 0 ? `${eunNeun(rejectedNouns(guest.rejected_kinds))} 빼고 ` : "";
  const liked = guest.preferred_tags.length > 0 ? `${guest.preferred_tags.join("·")} 쪽으로 ` : "";
  return `${rejected}${liked}찾아봤어요. 지금 갈 수 있는 곳은 ${copula(names)}.`;
}

function applyWish(guest: Guest, wish: Wish): void {
  if (wish.restart) {
    guest.preferred_tags = [];
    guest.rejected_kinds = [];
  }
  guest.rejected_kinds = guest.rejected_kinds.filter((kind) => !wish.allowedKinds.includes(kind));
  guest.preferred_tags = guest.preferred_tags.filter((tag) => !wish.droppedTags.includes(tag));
  for (const tag of wish.preferredTags)
    if (!guest.preferred_tags.includes(tag)) guest.preferred_tags.push(tag);
  for (const kind of wish.rejectedKinds)
    if (!guest.rejected_kinds.includes(kind)) guest.rejected_kinds.push(kind);
}

export function guestChat(state: MockState, device: string, text: string): Reply {
  const guest = guestOf(state, device);
  const wish = readWish(text);
  const intentOf = (): Record<string, unknown> => {
    const intent: Record<string, unknown> = {
      preferred_tags: [...guest.preferred_tags],
      rejected_kinds: [...guest.rejected_kinds],
    };
    if (wish.wantedKinds.length > 0) intent.kind = wish.wantedKinds[0];
    return intent;
  };
  if (!isUnderstood(wish)) {
    const open = buildGuide(state, {
      from: guest.from,
      kind: "any",
      excludeKinds: guest.rejected_kinds,
    });
    const matching = matchingItems(state, text, open.items);
    return {
      text: matching.length > 0 ? foundText(guest, matching) : NOT_UNDERSTOOD,
      facts: factsOf(matching),
      actions: [],
      extracted_intent: intentOf(),
      guide_items: matching,
      focus_id: closestShopId(state, guest, text, "any", matching),
      fallback: matching.length === 0,
    };
  }
  applyWish(guest, wish);
  const intent = intentOf();
  const kind = wish.wantedKinds[0] ?? "any";
  const { guide, items } = chooseItems(state, guest, kind);
  const lead = wish.asksMenu ? `${MENU_NOTICE} ` : "";
  if (guide.status !== "active") {
    return {
      text: `${lead}${idleText[guide.status] ?? idleText.not_operating}`,
      facts: [],
      actions: [],
      extracted_intent: intent,
      guide_items: [],
      fallback: false,
    };
  }
  const body =
    items.length > 0
      ? foundText(guest, items)
      : "지금 갈 수 있는 가게가 없어요. 조건을 조금 바꿔 볼까요?";
  return {
    text: `${lead}${body}`,
    facts: factsOf(items),
    actions: [],
    extracted_intent: intent,
    guide_items: items,
    focus_id: closestShopId(state, guest, text, kind, items),
    fallback: false,
  };
}

function publicMessage(message: StoredMessage) {
  return {
    message_id: message.message_id,
    seq: message.seq,
    text: message.text,
    facts: message.facts,
    actions: message.actions,
  };
}

export function messagesFor(state: MockState, auth: Auth, after: number): Messages {
  const items = state.messages.filter(
    (message) =>
      message.device === auth.device &&
      message.role === auth.role &&
      message.seq > after &&
      !(state.stopped && message.actions.length > 0),
  );
  const last = items.length > 0 ? items[items.length - 1].seq : after;
  return { items: items.map(publicMessage), next_seq: last };
}

function alternativeText(guest: Guest, guide: Guide, top: Item): string {
  const rejected =
    guest.rejected_kinds.length > 0
      ? `거절하신 ${eulReul(rejectedNouns(guest.rejected_kinds))} 빼고, `
      : "";
  const voucher = top.dalbit_voucher ? "달빛상품권 사용 가능하고 " : "";
  const perk = top.perk ? `${top.perk} 혜택도 있어요.` : "혜택 정보는 없어요.";
  return `${rejected}걸어서 ${guide.walk_min}분 거리 ${eulReul(top.name)} 찾았어요. ${voucher}${perk}`;
}

function respondToAlternative(state: MockState, device: string, message: StoredMessage): Answer {
  const guest = guestOf(state, device);
  const guide = buildGuide(state, {
    from: message.from,
    kind: "any",
    excludeId: message.shop,
    excludeKinds: message.rejected_kinds,
  });
  const [top] = guide.items;
  if (!top) {
    return {
      status: "empty",
      text: "지금 안내할 수 있는 가게가 없어요.",
      facts: message.facts,
      actions: [],
      guide,
      fallback: false,
    };
  }
  return {
    status: "ok",
    text: alternativeText(guest, guide, top),
    facts: message.facts,
    actions: [],
    guide,
    fallback: false,
  };
}

export function respondToMessage(
  state: MockState,
  auth: Auth,
  messageId: string,
  action: string,
): Answer {
  const message = state.messages.find(
    (row) => row.message_id === messageId && row.device === auth.device && row.role === auth.role,
  );
  if (!message || !message.actions.includes(action) || state.stopped) throw actionUnavailable();
  if (message.answered) throw alreadyResponded();
  const answer =
    auth.role === "owner"
      ? respondOwnerAction(state, state.shops[message.shop], action)
      : respondToAlternative(state, auth.device, message);
  message.answered = true;
  return answer;
}

export function searchGuide(
  state: MockState,
  device: string,
  from: string,
  kind: string,
): SearchResult {
  const guest = guestOf(state, device);
  guest.from = from;
  const guide = buildGuide(state, { from, kind, excludeKinds: guest.rejected_kinds });
  const outcome = searchOutcome(state, guide, kind);
  const known = state.searches.some((row) => row.device === device && row.kind === kind);
  const loggable = outcome.result === "unmet" || outcome.result === "unknown";
  if (loggable && !known) {
    state.searches.push({
      device,
      kind,
      result: outcome.result,
      unmet: outcome.result === "unmet",
      lost_shop: null,
      order: nextOrder(state),
    });
  }
  return { ...guide, ...outcome, counted: loggable && !known };
}

function assertOrderable(state: MockState, from: string, toShop: string) {
  if (state.stopped) throw guideStopped();
  const guide = buildGuide(state, { from, kind: "any" });
  if (!guide.items.some((item) => item.id === toShop)) throw shopUnavailable();
}

export function recordLink(
  state: MockState,
  device: string,
  step: LinkStep,
  from: string,
  toShop: string,
): Linked {
  if (step !== "arrive") assertOrderable(state, from, toShop);
  const guest = guestOf(state, device);
  guest.from = from;
  if (step !== "arrive") guest.selected = toShop;
  const earlierRoute = [...state.links]
    .reverse()
    .find((row) => row.device === device && row.step === "route" && row.to_shop === toShop);
  const attributed = step === "arrive" ? (earlierRoute?.from ?? null) : from;
  const counted = !state.links.some(
    (row) => row.device === device && row.step === step && row.to_shop === toShop,
  );
  if (counted) {
    state.links.push({
      device,
      step,
      from,
      to_shop: toShop,
      attributed_from: attributed,
      order: nextOrder(state),
    });
    recordTimeline(state, device, step, toShop);
  }
  return { counted, attributed_from: attributed, to_shop: toShop, map_url: null };
}

function recordTimeline(state: MockState, device: string, step: LinkStep, toShop: string): void {
  if (step === "route") {
    advanceTick(state, MINUTES.route);
    pushEvent(state, { type: "route", shop_id: toShop, reason: null });
  } else if (step === "arrive") {
    advanceTick(state, MINUTES.arrive);
    const lost = state.searches.find((row) => row.device === device && row.lost_shop !== null);
    const routed = state.links.some(
      (row) => row.device === device && row.step === "route" && row.to_shop === toShop,
    );
    const alternative = Boolean(lost && lost.lost_shop !== toShop && routed);
    pushEvent(state, {
      type: alternative ? "alternative_arrive" : "arrive",
      shop_id: toShop,
      reason: null,
    });
  }
}
