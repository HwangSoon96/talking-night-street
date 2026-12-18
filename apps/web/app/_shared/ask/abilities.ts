import type { Phase } from "@/app/_shared/api/types";

export type Ability = { title: string; detail: string; question: string };

const ANALYZE = "우리 가게 상황을 분석해 주세요";

export const ABILITIES: Record<Phase, Ability[]> = {
  collecting: [
    {
      title: "우리 가게 분석",
      detail: "지난 금요일 손님, 조건, 비용을 한 번에",
      question: ANALYZE,
    },
    {
      title: "조건 비교",
      detail: "함께 열 곳과 직원 수를 바꿔서 계산",
      question: "직원 수별로 비용을 비교해 주세요",
    },
    {
      title: "매출 따져 보기",
      detail: "그만큼 팔면 추가 비용이 채워지는지",
      question: "10만 원을 더 팔면 비용이 채워져요?",
    },
  ],
  confirmed: [
    {
      title: "정해진 밤 정리",
      detail: "함께 여는 곳 수, 마지막 주문, 비용을 한 번에",
      question: ANALYZE,
    },
    {
      title: "빠지는 집이 생길 때",
      detail: "한 집이 빠지면 무엇이 달라지는지",
      question: "한 집이 빠지면 어떻게 돼요?",
    },
  ],
  operating: [
    {
      title: "지금 우리 가게",
      detail: "오는 손님, 돌려보낸 손님, 마지막 주문을 한 번에",
      question: ANALYZE,
    },
    {
      title: "자리가 찼을 때",
      detail: "말씀하시면 만석 버튼을 바로 건네요",
      question: "자리가 다 찼어요",
    },
  ],
  finished: [
    {
      title: "이번 밤 정리",
      detail: "찾아온 손님, 돌려보낸 손님, 매출을 한 번에",
      question: ANALYZE,
    },
    {
      title: "다음에 열지 생각할 때",
      detail: "지하철 승차와 손님 기록으로. 장담은 하지 않아요",
      question: "다음 주에도 열어야 할까요?",
    },
  ],
};

export const LIMITS =
  "다른 가게의 조건과 매출, 세금, 배달은 답하지 못해요. 물어보셔도 조건은 저장되지 않아요.";
