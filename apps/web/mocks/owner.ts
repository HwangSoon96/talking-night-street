import type { Answer, Cost, Estimate, Owner, Reply, Shop, ShopId } from "@/app/_shared/api/types";
import { addMinutes, atClock, dateOf, parseIso } from "./clock";
import { invalidPhase } from "./errors";
import { CANDIDATE, DEFAULT_COST, KIND_NOUN, LAST_NIGHT, SHOP_ORDER } from "./night";
import { settlementOf, type PledgeDraft } from "./operations";
import { breakEvenTarget, judgeSettlement, laborCost, teamsFor } from "./pledge";
import { shopList, type MockState, type ShopRecord } from "./state";
import { eulReul, won } from "./text";

const HOLD_NOTICE = "최근 4주 안에 성사로 끝난 밤이 없어서 이번 조건은 보류해 두었어요.";
const RAIN_NOTICE = "비나 눈 예보가 있어요. 그래도 문을 여시는지 다시 확인해 주세요.";

export function shopView(shop: ShopRecord): Shop {
  return {
    id: shop.id,
    name: shop.name,
    kind: shop.kind,
    dalbit_voucher: shop.dalbit_voucher,
    perk: shop.perk,
    last_order: shop.last_order,
    tags: shop.tags,
    need: shop.need,
    state: shop.state,
    no_show_count: shop.no_show_count,
  };
}

export function costOf(shop: ShopRecord): Cost {
  return shop.pledge?.cost ?? DEFAULT_COST;
}

export function estimate(
  state: MockState,
  shop: ShopRecord,
  draft: PledgeDraft,
  saved: boolean,
): Estimate {
  const settlement = settlementOf(state, { id: shop.id, need: draft.need });
  const eligible = settlement.ids.includes(shop.id);
  const excluded = settlement.excludedNoShow.includes(shop.id);
  const reason = excluded ? "excluded_no_show" : eligible ? null : "insufficient";
  const target = breakEvenTarget(draft.cost);
  return {
    eligible,
    count: settlement.count,
    reason,
    target,
    teams: teamsFor(target, draft.cost.ticket),
    saved,
  };
}

function ownHistory(state: MockState, shopId: ShopId): Owner["history"] {
  return state.history.filter((row) => row.shop === shopId);
}

function profitNotice(shop: ShopRecord): string {
  const cost = costOf(shop);
  const target = breakEvenTarget(cost);
  const teams = teamsFor(target, cost.ticket);
  const noun = KIND_NOUN[shop.kind] ?? shop.name;
  const base = `${noun} 손익 기준은 ${won(target)}이에요.`;
  if (teams === null || cost.ticket === null) return base;
  return `${base} 객단가 ${won(cost.ticket)} 기준으로 결제 ${teams}건이 더 생기면 남아요.`;
}

function unmetCount(state: MockState, shop: ShopRecord): number {
  return state.searches.filter((row) => row.unmet && row.kind === shop.kind).length;
}

function shortTwice(recent: Owner["history"]): boolean {
  return recent.length === 2 && recent.every((row) => row.high < row.target);
}

function openingOf(state: MockState, shop: ShopRecord): Owner["opening"] {
  if (shortTwice(ownHistory(state, shop.id).slice(-2))) return "short_twice";
  const lastNight = LAST_NIGHT[shop.id];
  if (!lastNight) return "no_record";
  return lastNight.turned_away > 0 ? "turned_away" : "all_served";
}

function costWarning(state: MockState, shop: ShopRecord): string | null {
  const recent = ownHistory(state, shop.id).slice(-2);
  if (!shortTwice(recent)) return null;
  return `최근 2밤 모두 매출이 비용 기준 ${won(recent[1].target)}에 못 미쳤어요. 이번에도 같은지 확인해 보세요.`;
}

export function briefing(state: MockState, shop: ShopRecord): string {
  const noun = KIND_NOUN[shop.kind] ?? shop.name;
  const unmet = state.phase === "finished" ? unmetCount(state, shop) : 0;
  const sentences = [
    state.rainy ? RAIN_NOTICE : null,
    state.phase === "finished" && state.confirmed_ids.length === 0 ? HOLD_NOTICE : null,
    costWarning(state, shop),
    unmet > 0 ? `지난밤 ${eulReul(noun)} 찾다 못 찾은 손님이 ${unmet}팀 있었어요.` : null,
    profitNotice(shop),
  ].filter((sentence): sentence is string => sentence !== null);
  return sentences.slice(0, 2).join(" ");
}

const CALENDAR_DAYS = 14;
const DAY_MINUTES = 24 * 60;
const CANDIDATE_WEEKDAYS = [5, 6];

function candidateNights(now: string): string[] {
  const noon = atClock(dateOf(now), "12:00");
  const weekday = new Date(parseIso(noon)).getUTCDay();
  const monday = addMinutes(noon, -((weekday + 6) % 7) * DAY_MINUTES);
  return Array.from({ length: CALENDAR_DAYS }, (_day, index) =>
    addMinutes(monday, index * DAY_MINUTES),
  )
    .filter((day) => CANDIDATE_WEEKDAYS.includes(new Date(parseIso(day)).getUTCDay()))
    .map(dateOf);
}

export function ownerView(state: MockState, shop: ShopRecord): Owner {
  return {
    shop: shopView(shop),
    cost: costOf(shop),
    candidate: CANDIDATE,
    pledge: shop.pledge ? { ...shop.pledge, expected_version: state.version } : null,
    night: state.night,
    candidate_nights: candidateNights(state.now),
    resting: shop.resting,
    phase: state.phase,
    briefing: briefing(state, shop),
    history: ownHistory(state, shop.id),
    last_night: LAST_NIGHT[shop.id] ?? null,
    opening: openingOf(state, shop),
    stopped: state.stopped,
    rainy: state.rainy,
    confirmed_ids: state.confirmed_ids,
  };
}

type Parsed = { need: number | null; staff: number | null };

function parseCondition(text: string): Parsed {
  const need = /(\d+)\s*곳/.exec(text);
  const staff = /(?:알바|직원|아르바이트)\s*(\d+)\s*명|(\d+)\s*명/.exec(text);
  return {
    need: need ? Number(need[1]) : null,
    staff: staff ? Number(staff[1] ?? staff[2]) : null,
  };
}

function complexReply(state: MockState, shop: ShopRecord, parsed: Parsed): Reply {
  const need = parsed.need ?? shop.need;
  const staff = parsed.staff ?? costOf(shop).staff;
  const cost: Cost = { ...costOf(shop), staff };
  const draft: PledgeDraft = { need, last_order: shop.last_order, cost };
  const result = estimate(state, shop, draft, false);
  const unmet = unmetCount(state, shop);
  const noun = KIND_NOUN[shop.kind] ?? shop.name;
  const candidate = `이번 금요일은 지하철 승차가 평소의 ${CANDIDATE.ratio}배라 후보일이고, 알바 ${staff}명을 쓰면 손익 기준은 ${won(result.target)}이에요.`;
  const settled = result.eligible
    ? `${need}곳으로 낮추면 ${result.count}곳이 모여 열 수 있어요.`
    : `${need}곳 조건으로는 아직 성사되지 않아요.`;
  const unmetText =
    unmet > 0
      ? `${eulReul(noun)} 찾다 못 찾은 손님이 ${unmet}팀 기록돼 있어요.`
      : `${eulReul(noun)} 찾다 못 찾은 손님은 아직 기록에 없어요.`;
  return {
    text: `${candidate} ${settled} ${unmetText}`,
    facts: [
      `candidate.ratio_${CANDIDATE.ratio}`,
      `break_even.${result.target}`,
      `settle.count_${result.count}`,
      `unmet.${shop.kind}_${unmet}`,
    ],
    extracted_intent: { need, staff },
    actions: [],
    fallback: false,
  };
}

function plain(text: string, facts: string[] = [], actions: string[] = []): Reply {
  return { text, facts, actions, extracted_intent: {}, fallback: false };
}

export function ownerChat(state: MockState, shop: ShopRecord, text: string): Reply {
  const parsed = parseCondition(text);
  if (parsed.need !== null || parsed.staff !== null) return complexReply(state, shop, parsed);
  const cost = costOf(shop);
  const target = breakEvenTarget(cost);
  if (/다른\s*(집|가게)|옆\s*(집|가게)|이웃/.test(text)) {
    return plain("다른 가게의 조건은 말씀드리지 않아요. 몇 곳이 모이는지만 알려 드려요.");
  }
  if (/다 찼|만석|자리가 없/.test(text)) {
    return plain("만석으로 바꾸시려면 화면의 만석 버튼을 눌러 주세요.", [
      `${shop.id}.${shop.state}`,
    ]);
  }
  if (/손님.*(올|와|늘|많)|매출.*(늘|오를)|올까/.test(text)) {
    return plain(
      `손님이나 매출이 늘어난다고는 약속드릴 수 없어요. 대신 ${won(target)}을 넘는 결제가 몇 건 필요한지는 알려 드릴 수 있어요.`,
      [`break_even.${target}`],
    );
  }
  if (/후보/.test(text)) {
    return plain(
      "밤 9시부터 자정까지 화양동 지하철 승차(서울특별시 자료)가 평소의 1.1배 이상인 요일과, 근처에 하루짜리 행사가 있는 날을 후보로 올려요. 11월 29일까지 8주를 저장해 둔 시연값으로는 금요일 1.25배, 토요일 1.24배예요. 동네 전체 승차라 우리 골목 손님 수는 아니에요.",
      ["candidate.threshold_1.1"],
    );
  }
  if (/왜|금요일/.test(text)) {
    return plain(
      `금요일은 21~23시 지하철 승차가 평소 평균의 ${CANDIDATE.ratio}배라 후보일이에요. 기준일은 ${CANDIDATE.as_of}이에요.`,
      [`candidate.ratio_${CANDIDATE.ratio}`],
    );
  }
  if (/비용|인건비|손익|얼마/.test(text)) {
    const labor = laborCost(cost);
    return plain(
      `자정까지 직원 ${cost.staff}명이 일하면 추가 인건비가 ${won(labor)}이고, 재료비를 빼고 계산하면 ${won(target)}을 벌어야 남아요. 수수료·공과금·사장님 노동은 빠져 있어요.`,
      [`break_even.${target}`],
    );
  }
  return {
    ...plain("잘 못 알아들었어요. 조건이나 비용, 후보일에 대해 물어봐 주세요."),
    fallback: true,
  };
}

export function respondOwnerAction(state: MockState, shop: ShopRecord, action: string): Answer {
  if (action === "withdraw") {
    if (state.phase !== "confirmed" || !state.confirmed_ids.includes(shop.id)) {
      throw invalidPhase();
    }
    const remaining = shopList(state).filter(
      (row) => state.confirmed_ids.includes(row.id) && row.id !== shop.id,
    );
    const settlement = judgeSettlement(
      remaining.map((row) => ({ id: row.id, need: row.need, no_show_count: row.no_show_count })),
    );
    state.confirmed_ids = SHOP_ORDER.filter((id) => settlement.ids.includes(id));
    state.version += 1;
    return { status: "ok", text: "참여를 철회했어요.", facts: [], actions: [], fallback: false };
  }
  return { status: "ok", text: "유지했어요.", facts: [], actions: [], fallback: false };
}
