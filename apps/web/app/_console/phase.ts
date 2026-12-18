import type { Phase, Shop, Step } from "@/app/_shared/api/types";

export const PHASES: readonly { phase: Phase; label: string }[] = [
  { phase: "collecting", label: "모으는 중" },
  { phase: "confirmed", label: "함께 열기 확정" },
  { phase: "operating", label: "영업 중" },
  { phase: "finished", label: "밤 끝" },
];

export const NEXT_STEP: Record<Phase, { step: Step; label: string; pendingLabel: string } | null> =
  {
    collecting: { step: "settle", label: "함께 열기 확정하기", pendingLabel: "확정하는 중이에요" },
    confirmed: { step: "open", label: "영업 시작하기", pendingLabel: "시작하는 중이에요" },
    operating: { step: "finish", label: "밤 끝내기", pendingLabel: "끝내는 중이에요" },
    finished: null,
  };

export const SHOP_STATE_WORDS: Record<Shop["state"], string> = {
  unknown: "아직 답이 없어요",
  open: "주문 받는 중",
  full: "만석",
  soldout: "재료가 떨어졌어요",
  closed: "문을 닫았어요",
  cancelled: "오늘은 열지 않아요",
};

const LAST_WAIT_AT = "22:30";

export function canWait(phase: Phase, now: string): boolean {
  return phase === "operating" && now.slice(11, 16) <= LAST_WAIT_AT;
}

export const CROWD_BUSY = "보통";
