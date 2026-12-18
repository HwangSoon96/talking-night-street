import { useStep } from "@/app/_shared/api/mutations";
import type { Snapshot, Step } from "@/app/_shared/api/types";
import { Button, RetryNotice, clockLabel } from "@/app/_shared/ui";
import { CROWD_BUSY, NEXT_STEP } from "./phase";
import { PhaseStrip } from "./PhaseStrip";
import { ResetControls } from "./ResetControls";
import { ShopStatus } from "./ShopStatus";
import { Toggle } from "./Toggle";
import styles from "./Operations.module.css";

const REFUSED_STEP_MESSAGES: Record<string, string> = {
  NO_CONFIRMED_SHOPS: "함께 열 가게가 아직 없어요. 사장님 약속이 모인 뒤에 영업을 시작해 주세요.",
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
      {next ? (
        <Button
          variant="main"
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
