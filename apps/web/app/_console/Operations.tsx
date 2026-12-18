import Link from "next/link";
import { useStep } from "@/app/_shared/api/mutations";
import type { Snapshot, Step } from "@/app/_shared/api/types";
import { Button, RetryNotice, clockLabel } from "@/app/_shared/ui";
import { CROWD_BUSY, NEXT_STEP, canWait } from "./phase";
import { PhaseStrip } from "./PhaseStrip";
import { ResetControls } from "./ResetControls";
import { ShopStatus } from "./ShopStatus";
import { Toggle } from "./Toggle";
import styles from "./Operations.module.css";

const REFUSED_STEP_MESSAGES: Record<string, string> = {
  NO_CONFIRMED_SHOPS:
    "함께 열 가게가 아직 없어요. 처음부터 다시 한 뒤 사장님 약속을 먼저 저장해 주세요.",
  INVALID_PHASE: "지금 단계에서는 보낼 수 없어요. 화면을 지금 단계로 맞췄어요.",
};

const SWITCHED_ON = "켜짐";

export function Operations({
  snapshot,
  now,
  creatingSpace,
  onNewSpace,
}: {
  snapshot: Snapshot;
  now: string;
  creatingSpace: boolean;
  onNewSpace: (done: () => void) => void;
}) {
  const step = useStep();
  const send = (next: Step) => step.mutate(next);
  const next = NEXT_STEP[snapshot.phase];
  const refusal = step.isError ? REFUSED_STEP_MESSAGES[step.error.code] : undefined;
  const failedStep = step.isError && !refusal ? step.variables : undefined;
  const busy = snapshot.crowd_level === CROWD_BUSY;
  const nobodyTogether = snapshot.phase === "collecting" && snapshot.expected_count === 0;
  return (
    <div className={styles.operations}>
      <PhaseStrip phase={snapshot.phase} />
      <p className={styles.clock}>시연 시각 {clockLabel(now)}</p>
      {failedStep ? (
        <RetryNotice
          message="보내지 못했어요. 누른 내용은 그대로예요."
          onRetry={() => send(failedStep)}
          pending={step.isPending}
        />
      ) : null}
      {refusal ? (
        <p role="alert" className={styles.refused}>
          {refusal}
        </p>
      ) : null}
      {nobodyTogether ? (
        <div className={styles.advice}>
          <p>
            지금 확정하면 함께 열 집이 없어요. 사장님 화면에서 약속을 저장한 뒤 확정해 주세요. 시연
            순서로는 달밤한식당이 3집 이상이면 열겠다고 저장해요.
          </p>
          <Link href="/owner" className={styles.ownerLink}>
            사장님 화면에서 약속하기
          </Link>
        </div>
      ) : null}
      {next ? (
        <Button
          variant={nobodyTogether ? "plain" : "main"}
          pending={step.isPending}
          pendingLabel={next.pendingLabel}
          onClick={() => send(next.step)}
        >
          {next.label}
        </Button>
      ) : (
        <p className={styles.quiet}>밤이 끝났어요. 처음부터 다시 할 수 있어요.</p>
      )}
      <div className={styles.toggles}>
        <Toggle
          label="야장 붐빔"
          value={busy ? "지금 보통이에요" : "지금 여유로워요"}
          pressed={busy}
          disabled={step.isPending}
          onClick={() => send("crowd")}
        />
        {snapshot.phase === "operating" ? (
          <Toggle
            label="30분 뒤로"
            value={`지금 ${clockLabel(now)}이에요`}
            pressed={!canWait(snapshot.phase, now)}
            disabled={step.isPending || !canWait(snapshot.phase, now)}
            onClick={() => send("wait")}
          />
        ) : null}
        {snapshot.phase === "confirmed" ? (
          <Toggle
            label="비 예보"
            value={snapshot.rainy ? `${SWITCHED_ON}, 비가 온다고 해요` : "비 소식이 없어요"}
            pressed={snapshot.rainy}
            disabled={step.isPending || snapshot.rainy}
            onClick={() => send("rain")}
          />
        ) : null}
        <Toggle
          label="안내 멈춤"
          value={snapshot.stopped ? `${SWITCHED_ON}, 안내를 멈췄어요` : "안내하고 있어요"}
          pressed={snapshot.stopped}
          disabled={step.isPending || snapshot.stopped}
          onClick={() => send("stop")}
        />
      </div>
      <ShopStatus snapshot={snapshot} />
      <ResetControls creatingSpace={creatingSpace} onNewSpace={onNewSpace} />
    </div>
  );
}
