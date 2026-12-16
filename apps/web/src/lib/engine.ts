import {
  AVG_TICKET_KRW,
  DEFAULT_FOOD_COST_RATIO,
  DEFAULT_WAGE_KRW,
  StoreItem,
} from "@/data/hwayang";

export function formatWon(amount: number): string {
  const rounded = Math.round(amount / 1000) * 1000;
  if (rounded <= 0) return "0원";
  const man = Math.floor(rounded / 10000);
  const cheon = Math.round((rounded % 10000) / 1000);
  return `${man ? `${man}만 ` : ""}${cheon ? `${cheon}천 ` : ""}원`;
}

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
  const ticketsNeeded = needKrw <= 0 ? 0 : Math.ceil(needKrw / AVG_TICKET_KRW);
  return { needKrw, ticketsNeeded, extendedHours };
}

/**
 * 조건부 공동 연장영업 성사 판정 (1곳 여유: c_k <= k - 1)
 */
export function decidePledges(stores: StoreItem[]): {
  sorted: StoreItem[];
  bestCount: number;
  confirmed: StoreItem[];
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

export function maxPassingCondition(
  neighbors: StoreItem[],
  myBase: Omit<StoreItem, "n">
): { maxN: number; altBest: number } {
  let maxN = 0;
  let altBest = 0;
  for (let k = 1; k <= 8; k++) {
    const res = decidePledges([...neighbors, { ...myBase, n: k }]);
    if (res.bestCount > 0) {
      maxN = k;
      altBest = res.bestCount;
    }
  }
  return { maxN, altBest };
}

/** 1차 가게 QR 완료 시 걸어서 1분 거리 다른 업종(분위기) 옆집 2차 릴레이 선정 */
export function pickRelayStore(
  current: StoreItem,
  confirmed: StoreItem[]
): StoreItem | null {
  return (
    confirmed.find((s) => s.id !== current.id && s.mood !== current.mood) ??
    confirmed.find((s) => s.id !== current.id) ??
    null
  );
}

/** 규칙 엔진 수치 기반 1인칭 골목 자연어 응답 (Gemini 미연동 시에도 자유 질문 응답) */
export function buildAlleyReply(params: {
  question: string;
  wishCount: number;
  needKrw: number;
  ticketsNeeded: number;
  staff: number;
  is5Plus: boolean;
  crowd: "calm" | "normal" | "busy";
  bestCount: number;
  lit: boolean;
  qrCount: number;
}): string {
  const q = params.question.trim();
  const needStr = params.staff === 0 ? "0원" : formatWon(params.needKrw);
  const crowdKo =
    params.crowd === "busy"
      ? "붐빔"
      : params.crowd === "normal"
        ? "보통"
        : "여유";

  if (q.includes("손익") || q.includes("남아") || q.includes("직원") || q.includes("인건비") || q.includes("얼마")) {
    if (params.staff === 0) {
      return `사장님 혼자 여시면 추가 인건비가 0원이라 재료비(40.7%)만 남기면 바로 흑자예요. 화양사거리 한식 밤 결제는 1건당 약 6만 7천 원이라 한 팀만 받아도 여유 있게 남아요.`;
    }
    return `직원 ${params.staff}명${params.is5Plus ? "(5인 이상 야간가산 1.5배 반영)" : ""} 기준 손익분기는 ${needStr}이에요. 이 골목 한식집 밤 결제가 1건에 약 6만 7천 원이라, 딱 ${params.ticketsNeeded}팀만 더 받으시면 바로 흑자로 돌아서요.`;
  }

  if (q.includes("홍보") || q.includes("어떻게") || q.includes("알고") || q.includes("유입")) {
    return `불을 켜는 순간 3중 자동 홍보가 동시에 켜져요. ① 참여 5곳의 저녁 6~9시 1차 손님 테이블 QR로 10시 이후 옆집 2차를 묶고, ② 건대 야장(현재 '${crowdKo}')에서 능동로13길 7분 도보 흐름선과 달빛상품권을 안내하며, ③ 5곳이 같은 골목 지도를 공동 공유해 노출을 5배 키워요.`;
  }

  if (q.includes("금요일") || q.includes("유리") || q.includes("왜") || q.includes("데이터") || q.includes("근거")) {
    return `지난 8주간 금요일 밤 9시~자정 화양동 지하철 승차가 평소보다 1.25배 많았고, 바로 580m 옆 건대 달빛야장 스파이크가 붉게 치솟아요. 지난 성사 밤에는 참여 5곳에 QR 손님 14팀(평균 2.8팀)이 왔고, 오늘도 벌써 ${params.wishCount}팀이 혜택을 찜해 뒀어요.`;
  }

  if (q.includes("비") || q.includes("눈") || q.includes("날씨") || q.includes("민원") || q.includes("주민")) {
    return `금요일 낮 24시간 날씨 예보에 비·눈이 잡히면 "같이 쉴까요?"를 묻고 남은 가게로 조건을 다시 세요. 또 밤 11시 30분이 되거나 주민 불편이 접수되면 야장에서의 새 이동 안내를 바로 멈춰 질서 있는 마감을 지켜요.`;
  }

  if (q.includes("상품권") || q.includes("달빛")) {
    return `화양사거리는 건대 달빛야장과 같은 화양동이라 달빛상품권(오후 5시~자정)을 그대로 쓸 수 있어요. 야장에서 쓰고 남은 상품권 잔액을 우리 골목 2차 결제로 자연스럽게 끌어와요.`;
  }

  if (q.includes("찜") || q.includes("수요") || q.includes("손님")) {
    return `지금 손님 지도에서 벌써 ${params.wishCount}팀이 화양사거리 야간 드롭을 찜했어요. ${params.bestCount > 0 ? `${params.bestCount}곳이 나누면 가게당 약 ${Math.max(2, Math.round(params.wishCount / params.bestCount))}팀` : "5곳이 나누면 가게당 4~5팀"}이 이미 대기 중이라 빈 밤 걱정을 크게 줄일 수 있어요.`;
  }

  return `좋은 질문이에요! 지금 화양사거리 골목 기준 금요일 밤 유동은 평소 1.25배, 손님 찜은 ${params.wishCount}팀이고 사장님 손익분기는 ${needStr}(결제 ${params.ticketsNeeded || 1}건)이에요. ${params.lit ? `현재 ${params.bestCount}곳에 불이 켜져 있고 우리 가게 QR 방문은 ${params.qrCount}팀이에요.` : "오른쪽 아래에서 조건과 야간 드롭을 골라 실제 카카오맵 위에 함께 불을 켜 보세요!"}`;
}
