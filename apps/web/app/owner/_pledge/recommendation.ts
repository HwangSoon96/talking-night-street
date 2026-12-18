import type { PledgeInput } from "@/app/_shared/api/mutations";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import type { PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { wonLabel } from "@/app/_shared/ui";
import { defaultValues, NEED_RANGE, toPledgeInput } from "./pledgeForm";

export type Recommendation = {
  title: string;
  reason: string;
  question: string;
  action?: { label: string; suggestion: PledgeSuggestion };
};

type Preview = (input: PledgeInput) => Promise<Estimate>;

const NOT_CONFIRMED = "아직 확정은 아니에요.";

async function recommendFewerStaff(
  base: PledgeInput,
  now: Estimate,
  preview: Preview,
): Promise<Recommendation> {
  const staff = base.cost.staff - 1;
  const next = await preview({ ...base, cost: { ...base.cost, staff } });
  const words = staff === 0 ? "직원을 더 두지 않고" : `직원 ${staff}명으로`;
  return {
    title: `${words} 열어 보세요`,
    reason: `더 파셔야 할 금액이 ${wonLabel(now.target)}에서 ${wonLabel(next.target)}으로 줄어요.`,
    question: `왜 직원 ${staff}명으로 줄이는 게 좋아요?`,
    action: { label: `${words} 계산해 보기`, suggestion: { staff } },
  };
}

export async function recommend(owner: Owner, preview: Preview): Promise<Recommendation | null> {
  const base = toPledgeInput(defaultValues(owner));
  const now = await preview(base);
  if (owner.opening === "short_twice" && base.cost.staff > 0)
    return recommendFewerStaff(base, now, preview);
  if (now.eligible) {
    return {
      title: `${base.need}집 조건 그대로 열어 보세요`,
      reason: `지금 ${now.count}곳이 함께 열 수 있어요. ${NOT_CONFIRMED}`,
      question: `왜 ${base.need}곳 조건 그대로가 좋아요?`,
    };
  }
  if (now.reason !== "insufficient") return null;
  for (let need = base.need - 1; need >= NEED_RANGE.min; need -= 1) {
    const next = await preview({ ...base, need });
    if (!next.eligible) continue;
    return {
      title: `여는 조건을 ${need}집으로 낮춰 보세요`,
      reason: `${base.need}집이면 아직 모자라고, ${need}집이면 지금 ${next.count}곳이 함께 열 수 있어요. ${NOT_CONFIRMED}`,
      question: `왜 ${need}곳으로 낮추는 게 좋아요?`,
      action: { label: `${need}집으로 계산해 보기`, suggestion: { need } },
    };
  }
  return null;
}
