import {
  DEFAULT_FOOD_COST_RATIO,
  DEFAULT_WAGE_KRW,
  LatLng,
  PilotNight,
  PilotVisitRow,
  PledgedStore,
} from "@/data/hwayang";

export function formatWon(amount: number): string {
  const rounded = Math.round(amount / 1000) * 1000;
  if (rounded <= 0) return "0원";
  const man = Math.floor(rounded / 10000);
  const cheon = Math.round((rounded % 10000) / 1000);
  return `${man ? `${man}만 ` : ""}${cheon ? `${cheon}천 ` : ""}원`;
}

/** 상권 매출처럼 큰 금액 */
/** 만 원 단위로 줄인 금액 */
export const formatMan = (won: number) => `${Math.round(won / 1e4).toLocaleString("ko-KR")}만 원`;

export const formatEok = (won: number) => `${(won / 1e8).toFixed(won < 1e9 ? 2 : 0)}억 원`;

/**
 * 2시간 연장 손익분기 계산 (순수 함수)
 * 5인 이상 사업장(is5Plus)은 밤 10시(22시) 이후 시간에 통상임금 1.5배 자동 반영
 */
export function breakEven(params: {
  closeHour: number;
  staff: number;
  is5Plus: boolean;
  wage?: number;
  foodCostRatio?: number;
  ticketKrw: number;
}): { needKrw: number; ticketsNeeded: number; extendedHours: number } {
  const wage = params.wage ?? DEFAULT_WAGE_KRW;
  const foodCost = params.foodCostRatio ?? DEFAULT_FOOD_COST_RATIO;
  const extendedHours = Math.max(0, 24 - params.closeHour);
  const before22 = Math.max(0, 22 - params.closeHour);
  const after22 = Math.max(0, extendedHours - before22);
  const effectiveHours = before22 + after22 * (params.is5Plus ? 1.5 : 1.0);
  const needKrw =
    params.staff <= 0
      ? 0
      : (wage * params.staff * effectiveHours) / (1 - foodCost);
  const ticketsNeeded = needKrw <= 0 ? 0 : Math.ceil(needKrw / params.ticketKrw);
  return { needKrw, ticketsNeeded, extendedHours };
}

/** 더 연 시간의 손익: 매출에서 재료비를 뺀 돈 - 추가 인건비. 임대료, 수수료, 공과금은 빠져 있습니다. */
export function lateProfit(params: Parameters<typeof breakEven>[0] & { tickets: number }) {
  const keep = 1 - (params.foodCostRatio ?? DEFAULT_FOOD_COST_RATIO);
  const kept = params.tickets * params.ticketKrw * keep;
  const labor = breakEven(params).needKrw * keep;
  return { kept, labor, profit: kept - labor };
}

export interface PilotCheck {
  label: string;
  now: string;
  goal: string;
  state: "pass" | "miss" | "unknown";
}

/**
 * 시범을 넓힐지 판단합니다. 기준은 docs/business-model.md 4장과 같습니다.
 * 아직 자료가 없는 기준은 통과로 치지 않습니다.
 */
/** 손님 쪽 기준 (휴대폰 한 대를 한 팀으로 어림). 2팀은 자료가 아니라 시범 전에 우리가 정한 값입니다. */
export const VISITOR_SEEN_MIN = 25; // 5팀 ÷ 전환율 20%
export const VISITOR_STOP_BELOW = 2;
export const VISITOR_PASS_AT = 5;
export const VISITOR_JUDGE_NIGHTS = 4;

export type VisitorVerdict = "wait" | "fix-exposure" | "stop" | "adjust" | "pass";

/** 함께 연 밤 수와 합계로 하룻밤 평균을 내 판정합니다. 4밤이 안 되면 판단하지 않습니다. */
export function judgeVisitors(params: { nights: number; seen: number; arrived: number }): {
  verdict: VisitorVerdict;
  seenAvg: number;
  arrivedAvg: number;
} {
  const seenAvg = params.nights > 0 ? params.seen / params.nights : 0;
  const arrivedAvg = params.nights > 0 ? params.arrived / params.nights : 0;
  let verdict: VisitorVerdict;
  if (params.nights < VISITOR_JUDGE_NIGHTS) verdict = "wait";
  else if (seenAvg < VISITOR_SEEN_MIN) verdict = "fix-exposure";
  else if (arrivedAvg < VISITOR_STOP_BELOW) verdict = "stop";
  else if (arrivedAvg < VISITOR_PASS_AT) verdict = "adjust";
  else verdict = "pass";
  return { verdict, seenAvg, arrivedAvg };
}

export function judgePilot(nights: PilotNight[], visits: PilotVisitRow[] = []): { verdict: "expand" | "hold" | "stop"; checks: PilotCheck[] } {
  const sum = (key: "confirmed" | "opened" | "reported" | "covered") => nights.reduce((total, n) => total + n[key], 0);
  const made = nights.filter((n) => n.confirmed > 0).length;
  const [confirmed, opened, reported, covered] = [sum("confirmed"), sum("opened"), sum("reported"), sum("covered")];
  const check = (label: string, now: string, goal: string, ok: boolean): PilotCheck => ({ label, now, goal, state: ok ? "pass" : "miss" });
  const percent = (part: number, whole: number) => (whole ? `${Math.floor((part / whole) * 100)}%` : "기록 없음");
  // 야장에서 온 손님만 판정합니다. 공유 링크와 직접 들어온 손님은 야장에서 왔는지 알 수 없습니다.
  const yajang = visits.find((v) => v.from === "yajang");
  const visitor = judgeVisitors({ nights: made, seen: yajang?.seen ?? 0, arrived: yajang?.arrived ?? 0 });
  const visitorCheck: PilotCheck = {
    label: "야장에서 안내를 보고 온 손님",
    now: visitor.verdict === "wait" ? "함께 연 4밤이 지난 뒤에 판단해요" : `하룻밤 ${Math.round(visitor.arrivedAvg * 10) / 10}팀`,
    goal: `${VISITOR_PASS_AT}팀 이상`,
    state: visitor.verdict === "wait" ? "unknown" : visitor.verdict === "pass" ? "pass" : "miss",
  };
  const checks: PilotCheck[] = [
    check("함께 연 밤", `${made}밤`, "4밤 이상", made >= 4),
    check("약속한 가게가 실제로 연 비율", percent(opened, confirmed), "90% 이상", confirmed > 0 && opened / confirmed >= 0.9),
    check("결과를 적은 기록", `${reported}건`, "20건 이상", reported >= 20),
    check("더 연 인건비를 넘긴 비율", percent(covered, reported), "75% 이상", reported > 0 && covered / reported >= 0.75),
    { label: "저녁 6~9시 결제", now: "더 연 탓에 줄지 않았는지 카드 자료로 확인해야 해요", goal: "줄지 않음", state: "unknown" },
    { label: "주민 민원", now: "늘지 않았는지 구청 자료로 확인해야 해요", goal: "늘지 않음", state: "unknown" },
    visitorCheck,
  ];
  const firstFour = nights.filter((n) => n.round <= 4);
  if (firstFour.length === 4 && firstFour.every((n) => n.confirmed === 0)) return { verdict: "stop", checks };
  return { verdict: checks.every((c) => c.state === "pass") ? "expand" : "hold", checks };
}

/**
 * 조건부 공동 연장영업 성사 판정 (1곳 여유: c_k <= k - 1)
 */
export function decidePledges(stores: PledgedStore[]): {
  sorted: PledgedStore[];
  bestCount: number;
  confirmed: PledgedStore[];
} {
  const sorted = [...stores].sort((a, b) => a.n - b.n);
  let bestCount = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].n <= i) {
      bestCount = i + 1;
    }
  }
  return {
    sorted,
    bestCount,
    confirmed: sorted.slice(0, bestCount),
  };
}

/** 이웃 조건이 그대로일 때 성사되는 가장 큰 내 조건 (없으면 0) */
export function maxPassingCondition(neighbors: PledgedStore[], me: PledgedStore): number {
  for (let n = 8; n >= 1; n--) {
    if (decidePledges([...neighbors, { ...me, n }]).bestCount > 0) return n;
  }
  return 0;
}

export function metersBetween(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * 6371000;
}

/** 경로를 따라 걷다가 가게와 가까운 지점에서 빠지는 어림 거리 */
export function metersViaRoute(route: LatLng[], to: LatLng): number {
  let walked = 0;
  let best = Infinity;
  route.forEach((point, i) => {
    if (i > 0) walked += metersBetween(route[i - 1], point);
    best = Math.min(best, walked + metersBetween(point, to));
  });
  return best;
}

/** 경로를 일정 간격으로 나눈 지점과 진행 방향(도, 북쪽이 0) */
export function pointsAlong(route: LatLng[], gap: number): Array<LatLng & { angle: number }> {
  const points: Array<LatLng & { angle: number }> = [];
  let next = gap;
  let walked = 0;
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [route[i - 1], route[i]];
    const length = metersBetween(a, b);
    const angle =
      (Math.atan2((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI;
    while (length > 0 && next <= walked + length) {
      const t = (next - walked) / length;
      points.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t, angle });
      next += gap;
    }
    walked += length;
  }
  return points;
}

/** 직선거리 기준 어림값 (분속 75m) */
export function walkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 75));
}

/** 안내를 본 출발지는 3시간 안에 도착해야 이어집니다. */
export const GUIDE_WINDOW_MS = 3 * 60 * 60 * 1000;

/** 저장한 시각이 3시간 안인지 (정각이면 만료). 시각이 없거나 미래면 만료로 봅니다. */
export function isFreshWithin(savedAt: number | undefined, now: number, windowMs = GUIDE_WINDOW_MS): boolean {
  if (typeof savedAt !== "number" || !Number.isFinite(savedAt)) return false;
  const age = now - savedAt;
  return age >= 0 && age < windowMs;
}

/** 안내를 본 뒤 3시간 안에 와서 직원이 확인한 손님만 이동 성과로 셉니다. 시각이 없는 옛 기록은 세지 않습니다. */
export function countsAsGuidedArrival(visit: { viewed: boolean; arrived: boolean; viewedAt?: number; arrivedAt?: number } | undefined): boolean {
  if (!visit || !visit.viewed || !visit.arrived) return false;
  if (typeof visit.viewedAt !== "number" || typeof visit.arrivedAt !== "number") return false;
  return isFreshWithin(visit.viewedAt, visit.arrivedAt);
}

/** 가게의 그 밤 직원 확인 숫자 4자리. 가게와 밤으로만 정해집니다. 시범에서는 서버가 확인해야 합니다. */
export function staffCode(storeId: string, nightKey: string): string {
  let hash = 2166136261;
  for (const ch of `${storeId}|${nightKey}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return String(hash % 10000).padStart(4, "0");
}

/** 주문 마감 이 시간 전까지 도착해야 주문할 수 있다고 봅니다. */
export const ORDER_MARGIN_MIN = 10;

/** 0시부터 센 분을 "10시 8분"으로 (낮 12시간제, 정각은 "10시") */
export function formatClock(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(total / 60) % 12 || 12;
  const minute = total % 60;
  return minute ? `${hour}시 ${minute}분` : `${hour}시`;
}

/**
 * 지금 출발하면 주문할 수 있는지 (순수 함수, 모든 시각은 0시부터 센 분)
 * 도착이 주문 마감 10분 전 이내(마감 10분 전 정각 포함)면 늦다고 봅니다.
 */
export function arrivalCheck(params: { nowMin: number; walkMin: number; lastOrderMin: number }): {
  arrivalMin: number;
  canOrder: boolean;
} {
  const arrivalMin = params.nowMin + params.walkMin;
  return { arrivalMin, canOrder: arrivalMin < params.lastOrderMin - ORDER_MARGIN_MIN };
}

/** 가게를 지금 갈 수 있는 곳과 늦는 곳으로 나눕니다. 각 묶음의 순서는 입력 순서를 지킵니다. */
export function splitByArrival<T extends { lastOrder: number }>(
  stores: T[],
  nowMin: number,
  walkMinOf: (store: T) => number
): { reachable: Array<{ store: T; arrivalMin: number }>; tooLate: Array<{ store: T; arrivalMin: number }> } {
  const reachable: Array<{ store: T; arrivalMin: number }> = [];
  const tooLate: Array<{ store: T; arrivalMin: number }> = [];
  for (const store of stores) {
    const { arrivalMin, canOrder } = arrivalCheck({ nowMin, walkMin: walkMinOf(store), lastOrderMin: store.lastOrder });
    (canOrder ? reachable : tooLate).push({ store, arrivalMin });
  }
  return { reachable, tooLate };
}

export function matchesFilter(store: PledgedStore, filter: "all" | "meal" | "bar" | "voucher"): boolean {
  if (filter === "all") return true;
  if (filter === "voucher") return store.voucher;
  return store.isBar === (filter === "bar");
}

/** 다음에 갈 만한 가게: 식사와 술집을 번갈아, 그중 가장 가까운 곳 */
export function pickNextStore(current: PledgedStore, confirmed: PledgedStore[]): PledgedStore | null {
  const others = confirmed
    .filter((s) => s.id !== current.id)
    .sort((a, b) => metersBetween(current, a) - metersBetween(current, b));
  return others.find((s) => s.isBar !== current.isBar) ?? others[0] ?? null;
}

/** 골목의 답변. 숫자는 모두 기획안의 값이거나 엔진 계산값입니다. */
export function buildAlleyReply(params: {
  question: string;
  nightLabel: string;
  ratio: number;
  needKrw: number;
  ticketKrw: number;
  cat: string;
  ticketsNeeded: number;
  staff: number;
}): string {
  const has = (...words: string[]) => words.some((w) => params.question.includes(w));

  if (has("손익", "남아", "남나", "직원", "인건비", "얼마")) {
    return params.staff <= 0
      ? "직원을 더 쓰지 않으면 추가 인건비는 없어요. 공과금과 사장님의 시간은 넣지 않은 계산이에요."
      : `직원 ${params.staff}명이면 ${formatWon(params.needKrw)} 넘게 팔아야 남아요. 이 골목 같은 업종(${params.cat})의 밤 결제는 1건에 약 ${formatWon(params.ticketKrw)}이라, 결제 ${params.ticketsNeeded}건이 더 생기면 넘길 수 있어요.`;
  }
  if (has("알고", "홍보", "알려", "유입")) {
    return "함께 열기로 정해지면 손님 지도에 사장님 가게가 나와요. 결과 화면에서 링크를 복사해 단골손님에게 보내실 수도 있어요.";
  }
  if (has("빠지", "취소", "모자라", "안 맞")) {
    return "조건이 모자라면 약속은 없던 일이 돼요. 정해질 때는 한 곳이 빠져도 조건이 깨지지 않게 여유를 두고 정해요.";
  }
  if (has("상품권")) {
    return "달빛상품권은 야장 상권과 같은 행정동의 가맹점에서 오후 5시부터 자정까지 쓸 수 있어요.";
  }
  if (has("날씨", "비 오", "비오", "눈 오", "눈오")) {
    return "비나 눈이 예보되면 같이 쉴지 여쭙고, 남는 가게로 조건을 다시 세는 것이 원칙이에요. 이 시연에는 아직 들어 있지 않아요.";
  }
  if (has("왜", "요일", "유리", "근거", "손님")) {
    return `최근 8주 동안 ${params.nightLabel} 밤 9시부터 자정까지 화양동 지하철 승차가 평소의 ${params.ratio.toFixed(2)}배였어요. 이 손님이 골목까지 올지는 함께 열어 보며 확인해야 해요.`;
  }
  return "그건 제가 아직 답할 수 없어요. 손익, 손님이 많은 요일, 약속이 정해지는 방법, 달빛상품권을 물어봐 주세요.";
}

/** 다듬은 문장의 숫자가 원문과 순서까지 같은지 확인 */
export function keepsNumbers(original: string, rewritten: string): boolean {
  const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).join("|");
  return numbers(original) === numbers(rewritten);
}
