"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  AlleyData,
  BENEFITS,
  BenefitKey,
  CrowdLevel,
  FromKey,
  NightKey,
  PledgedStore,
  Visit,
} from "@/data/hwayang";
import { decidePledges, isFreshWithin } from "@/lib/engine";

export interface DemoState {
  /** 빈 값이면 목록의 첫 가게 */
  myStoreId: string;
  night: NightKey;
  closeHour: number;
  staff: number;
  is5Plus: boolean;
  minN: number;
  benefit: BenefitKey;
  phase: "plan" | "pledged" | "decided";
  opened: boolean;
  /** null이면 실시간 도시데이터 값 */
  crowd: CrowdLevel | null;
  /** 11시 30분이면 true. 더 이상 손님을 보내지 않습니다. */
  late: boolean;
  /** 시연 설정의 지금 시각 (0시부터 센 분). 옛 저장 상태에는 없어 late로 채웁니다. */
  clockMin: number;
  /** 이 브라우저의 임의 번호. 이름, 연락처, 위치는 받지 않습니다. */
  visitorId: string;
  /** 출발지별 열람, 길 찾기, 도착 기록 */
  visits: Partial<Record<FromKey, Visit>>;
  goingIds: string[];
  usedIds: string[];
  /** 다음 날 사장님이 적은, 더 연 시간의 결제 건수 */
  lateTickets: number | null;
}

export const CLOCK_NIGHT = 22 * 60;
/** 사장님이 고른 우리 가게의 마지막 주문 시각 (23:30) */
const MY_LAST_ORDER = 23 * 60 + 30;
export const CLOCK_LATE = 23 * 60 + 30;

const INITIAL: DemoState = {
  myStoreId: "",
  night: "fri",
  closeHour: 22,
  staff: 1,
  is5Plus: false,
  minN: 3,
  benefit: "side",
  phase: "plan",
  opened: false,
  crowd: null,
  late: false,
  clockMin: CLOCK_NIGHT,
  visitorId: "",
  visits: {},
  goingIds: [],
  usedIds: [],
  lateTickets: null,
};

// 손님 화면과 사장님 화면을 다른 탭에 띄워도 같은 상태를 봅니다.
const KEY = "talking-night-street-demo-v2";
const listeners = new Set<() => void>();
let state = INITIAL;
let loaded = false;

function read(raw: string | null): DemoState {
  if (!raw) return INITIAL;
  try {
    const saved = JSON.parse(raw);
    const next: DemoState = { ...INITIAL, ...saved };
    // 옛 상태에는 시각이 없습니다. late로 밤 10시와 11시 30분을 되살립니다.
    if (typeof saved.clockMin !== "number") next.clockMin = saved.late ? CLOCK_LATE : CLOCK_NIGHT;
    if (!next.visits || typeof next.visits !== "object") next.visits = {};
    if (typeof next.visitorId !== "string") next.visitorId = "";
    return next;
  } catch {
    return INITIAL;
  }
}

function getSnapshot(): DemoState {
  if (!loaded) {
    loaded = true;
    try {
      state = read(localStorage.getItem(KEY));
    } catch {
      // 저장소를 쓸 수 없으면 이 탭 안에서만 상태를 유지합니다.
    }
  }
  return state;
}

function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  state = read(event.newValue);
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function updateDemo(patch: Partial<DemoState>) {
  state = { ...getSnapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // 위와 같음
  }
  listeners.forEach((notify) => notify());
}

export const resetDemo = () => updateDemo(INITIAL);

/** 시연 설정의 지금 시각. 11시 30분이면 기존처럼 손님을 더 보내지 않습니다. */
export const setClock = (clockMin: number) => updateDemo({ clockMin, late: clockMin >= CLOCK_LATE });

function newId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

/** 한 브라우저의 한 출발지 기록에 단계를 더합니다. 여러 번 눌러도 한 번으로 셉니다. */
export function recordVisit(from: FromKey, patch: Partial<Visit>) {
  const current = getSnapshot();
  const before = current.visits[from] ?? { viewed: false, directions: false, arrived: false, answer: null };
  const after: Visit = { ...before };
  const now = Date.now();
  for (const key of ["viewed", "directions", "arrived"] as const) if (patch[key]) after[key] = true;
  // 도착하기 전에 본 가장 최근 때를 남기고, 도착은 처음 한 번만 때를 적습니다.
  if (patch.viewed && !before.arrived) after.viewedAt = now;
  if (patch.arrived && !before.arrived) after.arrivedAt = now;
  if (patch.answer && !before.answer) after.answer = patch.answer;
  const same = (["viewed", "directions", "arrived", "answer", "viewedAt", "arrivedAt"] as const).every((k) => before[k] === after[k]);
  if (same && current.visitorId) return;
  updateDemo({ visitorId: current.visitorId || newId(), visits: { ...current.visits, [from]: after } });
}

/** 지금 저장된 시연 상태를 바로 읽습니다. 화면 밖(효과, 이벤트)에서 씁니다. */
export const currentDemo = getSnapshot;

const LAST_FROM = "talking-night-street-last-from-v2";

/** 마지막으로 안내를 본 출발지와 때. 야장 QR과 가게 QR이 다른 탭에서 열려도 이어지게 localStorage에도 둡니다. */
export function rememberFrom(from: FromKey) {
  const value = JSON.stringify({ from, at: Date.now() });
  for (const make of [() => localStorage, () => sessionStorage]) {
    try {
      make().setItem(LAST_FROM, value);
    } catch {
      // 저장소를 쓸 수 없으면 이어 붙이지 못하고 direct로 셉니다.
    }
  }
}

/** 3시간이 지났거나 때가 없는 옛 값은 쓰지 않고 direct로 셉니다. */
export function savedFrom(where: "local" | "session"): FromKey {
  try {
    const raw = (where === "local" ? localStorage : sessionStorage).getItem(LAST_FROM);
    const saved = raw ? JSON.parse(raw) : null;
    if ((saved?.from === "yajang" || saved?.from === "link") && isFreshWithin(saved.at, Date.now())) return saved.from;
  } catch {
    // 읽지 못하면 direct
  }
  return "direct";
}

/** 상태와 골목 자료에서 사장님의 가게, 이웃, 확정된 가게를 계산합니다. */
export function deriveDemo(alley: AlleyData, demo: Pick<DemoState, "minN" | "benefit" | "phase" | "myStoreId" | "night">) {
  const joinable = alley.stores.filter((s) => alley.joinableIds.includes(s.id));
  const myStore: PledgedStore = {
    ...(joinable.find((s) => s.id === demo.myStoreId) ?? joinable[0]),
    n: demo.minN,
    benefit: BENEFITS[demo.benefit],
    menu: "",
    voucher: true,
    lastOrder: MY_LAST_ORDER,
  };
  const night = alley.nights.find((n) => n.key === demo.night) ?? alley.nights[0];
  const neighbors = alley.pledges[night.key] ?? [];
  const confirmed = demo.phase === "decided" ? decidePledges([...neighbors, myStore]).confirmed : [];
  return { joinable, myStore, night, neighbors, confirmed };
}

export function useDemo(alley: AlleyData) {
  const demo = useSyncExternalStore(subscribe, getSnapshot, () => INITIAL);
  const { minN, benefit, phase, myStoreId, night: nightKey } = demo;
  const derived = useMemo(
    () => deriveDemo(alley, { minN, benefit, phase, myStoreId, night: nightKey }),
    [alley, myStoreId, nightKey, minN, benefit, phase]
  );
  return { demo, crowd: demo.crowd ?? alley.crowd, ...derived };
}
