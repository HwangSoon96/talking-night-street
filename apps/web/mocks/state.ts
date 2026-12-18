import type {
  Message,
  FinishedNight,
  Phase,
  Pledge,
  Report,
  Role,
  Shop,
  ShopId,
  TimelineEvent,
} from "@/app/_shared/api/types";
import {
  type History,
  COLLECTING_NOW,
  DEFAULT_FROM,
  NIGHT,
  SEED_HISTORY,
  SHOP_ORDER,
  SHOP_SEEDS,
  TIMELINE_FROM,
} from "./night";

export type ShopRecord = Shop & {
  changed_at: string | null;
  pledge: Pledge | null;
  resting: boolean;
  was_unavailable: boolean;
};

export type Guest = {
  from: string;
  selected: ShopId | null;
  preferred_tags: string[];
  rejected_kinds: string[];
  alerted: ShopId[];
};

export type SearchRow = {
  device: string;
  kind: string;
  result: "found" | "unmet" | "unknown" | "blocked";
  unmet: boolean;
  lost_shop: ShopId | null;
  order: number;
};

export type LinkRow = {
  device: string;
  step: "select" | "route" | "arrive";
  from: string;
  to_shop: ShopId;
  attributed_from: string | null;
  order: number;
};

export type StoredMessage = Message & {
  device: string;
  role: "guest" | "owner";
  answered: boolean;
  kind: "alternative" | "reopened" | "rain" | "still_full";
  shop: ShopId;
  rejected_kinds: string[];
  from: string;
};

export type Span = { from: string; to: string | null };

export type Token = { role: Role; shopId: ShopId | null };

export type ArchivedReport = FinishedNight & { report: Report };

export type MockState = {
  archive: ArchivedReport[];
  counter: number;
  space: string | null;
  epoch: number;
  version: number;
  night: string;
  now: string;
  tick: string;
  phase: Phase;
  confirmed_ids: ShopId[];
  stopped: boolean;
  rainy: boolean;
  crowd_level: string;
  hostToken: string;
  guestInvite: string;
  ownerInvites: Record<ShopId, string>;
  officeInvite: string;
  devices: Record<string, ShopId | null>;
  tokens: Record<string, Token>;
  shops: Record<ShopId, ShopRecord>;
  history: History[];
  guests: Record<string, Guest>;
  searches: SearchRow[];
  links: LinkRow[];
  sales: Record<ShopId, { low: number; high: number }>;
  spans: Record<ShopId, Span[]>;
  events: TimelineEvent[];
  messages: StoredMessage[];
  messageSeq: number;
  handled: Record<string, unknown>;
  turnedAway: number;
  order: number;
};

export function initialShops(): Record<ShopId, ShopRecord> {
  const shops: Record<ShopId, ShopRecord> = {};
  for (const seed of SHOP_SEEDS) {
    shops[seed.id] = {
      ...seed,
      state: "unknown",
      changed_at: null,
      pledge: null,
      resting: false,
      was_unavailable: false,
    };
  }
  return shops;
}

export function initialState(epoch = 1): MockState {
  return {
    archive: [],
    counter: 0,
    space: null,
    epoch,
    version: 1,
    night: NIGHT,
    now: COLLECTING_NOW,
    tick: TIMELINE_FROM,
    phase: "collecting",
    confirmed_ids: [],
    stopped: false,
    rainy: false,
    crowd_level: "여유",
    hostToken: "",
    guestInvite: "",
    ownerInvites: {},
    officeInvite: "",
    devices: {},
    tokens: {},
    shops: initialShops(),
    history: SEED_HISTORY.map((row) => ({ ...row })),
    guests: {},
    searches: [],
    links: [],
    sales: {},
    spans: {},
    events: [],
    messages: [],
    messageSeq: 0,
    handled: {},
    turnedAway: 0,
    order: 0,
  };
}

export function shopList(state: MockState): ShopRecord[] {
  return SHOP_ORDER.map((id) => state.shops[id]);
}

export function guestOf(state: MockState, device: string): Guest {
  const existing = state.guests[device];
  if (existing) return existing;
  const created: Guest = {
    from: DEFAULT_FROM,
    selected: null,
    preferred_tags: [],
    rejected_kinds: [],
    alerted: [],
  };
  state.guests[device] = created;
  return created;
}

export function nextOrder(state: MockState): number {
  state.order += 1;
  return state.order;
}

export function nextCounter(state: MockState): number {
  state.counter += 1;
  return state.counter;
}
