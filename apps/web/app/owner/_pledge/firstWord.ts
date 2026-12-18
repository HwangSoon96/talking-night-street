import type { Owner } from "@/app/_shared/api/types";

export type FirstWord = { title: string; sub: string; accept: string };

const CALCULATE = "네, 계산해 주세요";

export function firstWordOf(owner: Owner): FirstWord {
  const turnedAway = owner.last_night?.turned_away ?? 0;
  switch (owner.opening) {
    case "turned_away":
      return {
        title: `지난 금요일 밤에\n${turnedAway}팀을 돌려보내셨어요`,
        sub: "이번 금요일, 지난번과 같은\n조건으로 계산해 볼까요?",
        accept: CALCULATE,
      };
    case "all_served":
      return {
        title: "지난번에는 손님을\n모두 받으셨어요",
        sub: "더 여실지는 신중히 정해 주세요.\n비용부터 계산해 볼까요?",
        accept: CALCULATE,
      };
    case "short_twice":
      return {
        title: "지난 두 번은 비용을\n채우지 못하셨어요",
        sub: "직원 수를 바꿔서\n다시 계산해 볼까요?",
        accept: "직원 수 바꿔 보기",
      };
    case "no_record":
      return {
        title: "권해 드릴 만한\n기록이 아직 없어요",
        sub: "비용만 먼저\n보여 드릴까요?",
        accept: "네, 보여 주세요",
      };
    default:
      return {
        title: "이번 금요일,\n함께 열어 볼까요?",
        sub: owner.briefing,
        accept: CALCULATE,
      };
  }
}
