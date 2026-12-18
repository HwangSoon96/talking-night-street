import type { Phase, ShopState } from "@/app/_shared/api/types";

export const KILLER_QUESTION =
  "3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번 한식 찾다가 돌아간 사람 많았어?";

const ANALYZE_QUESTION = "우리 가게 상황을 분석해 주세요";

const BY_PHASE: Record<Phase, string[]> = {
  collecting: [
    KILLER_QUESTION,
    ANALYZE_QUESTION,
    "왜 금요일이에요?",
    "열면 손님이 올까요?",
    "비용은 어떻게 계산했어요?",
  ],
  confirmed: ["한 집이 빠지면 어떻게 돼요?", "몇 시까지 주문 받아요?", "왜 금요일이에요?"],
  operating: ["지금 오는 손님 있어요?", "자리가 다 찼어요", "몇 시까지 주문 받아요?"],
  finished: [
    "결과는 언제 봐요?",
    "오늘 몇 팀 돌려보냈어요?",
    "다음 주에도 열어야 할까요?",
    ANALYZE_QUESTION,
  ],
};

const WHEN_FULL = [
  "돌아간 손님은 어디로 가요?",
  "몇 시까지 주문 받아요?",
  "오늘 몇 팀 돌려보냈어요?",
];

export function suggestionsFor(
  phase: Phase,
  shopState: ShopState,
  asked: readonly string[],
  next: readonly string[] = [],
): string[] {
  const pool = phase === "operating" && shopState === "full" ? WHEN_FULL : BY_PHASE[phase];
  return [...new Set([...next, ...pool])]
    .filter((question) => !asked.includes(question))
    .slice(0, 3);
}
