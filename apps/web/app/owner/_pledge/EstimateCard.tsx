import type { Estimate } from "@/app/_shared/api/types";
import { GlassCard, SignBoard, kindLabel, wonLabel } from "@/app/_shared/ui";
import styles from "./PledgeFlow.module.css";

const REASON_WORDS: Record<string, string> = {
  insufficient: "함께 열겠다는 집이 아직 모자라요.",
  excluded_no_show: "약속한 밤에 두 번 열지 못하셔서 이번에는 세지 않았어요.",
  withdrawn: "이번 밤은 빠지겠다고 하셔서 세지 않았어요.",
  already_open: "이미 열려 있는 시간이라 함께 열 필요가 없어요.",
};

const HOURS_PER_DAY = 24;

function crowdLine(estimate: Estimate): string {
  if (estimate.eligible)
    return `이 조건이면 지금 ${estimate.count}곳이 함께 열 것으로 보여요. 아직 확정이 아니에요.`;
  return `이 조건으로는 지금 ${estimate.count}곳만 모여서 아직 함께 열지 못해요. 아직 확정이 아니에요.`;
}

function extraHours(close: string): number {
  return HOURS_PER_DAY - Number(close.split(":")[0]);
}

export function EstimateCard({
  estimate,
  kind,
  close,
  stale,
}: {
  estimate: Estimate | null;
  kind: string;
  close: string;
  stale: boolean;
}) {
  if (!estimate) {
    return (
      <GlassCard draft>
        <p role="status">계산하고 있어요</p>
      </GlassCard>
    );
  }
  const reason = estimate.reason ? REASON_WORDS[estimate.reason] : null;
  return (
    <div aria-live="polite" aria-busy={stale} className={stale ? styles.stale : undefined}>
      <SignBoard
        tone="ask"
        title={
          estimate.target > 0
            ? `${extraHours(close)}시간 더 열면 이만큼 더 파셔야 해요`
            : "더 여는 비용"
        }
        value={wonLabel(estimate.target)}
        valueSize="amount"
        lit={false}
        foot={
          estimate.teams === null
            ? undefined
            : `${kindLabel(kind)} 결제 ${estimate.teams}건이 더 있으면 채워요`
        }
      />
      <GlassCard draft>
        <p className={styles.exact}>({estimate.target.toLocaleString("ko-KR")}원)</p>
        <p>{crowdLine(estimate)}</p>
        {reason ? <p>{reason}</p> : null}
        <p className={styles.small}>
          카드 수수료, 공과금, 사장님 노동은 이 계산에 빠져 있어요. 손님이나 매출이 늘어난다는
          약속이 아니에요.
        </p>
      </GlassCard>
    </div>
  );
}
