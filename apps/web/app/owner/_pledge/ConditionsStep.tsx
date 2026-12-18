import { useRef, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import type { Estimate } from "@/app/_shared/api/types";
import {
  AlleySays,
  Button,
  ButtonRow,
  GlassCard,
  Icon,
  RetryNotice,
  Stepper,
  clockLabel,
} from "@/app/_shared/ui";
import { EstimateCard } from "./EstimateCard";
import { NEED_RANGE, perkOf, type PledgeFormValues } from "./pledgeForm";
import type { PledgeStatus } from "./pledgeMachine";
import { TermsDialog } from "./TermsDialog";
import styles from "./PledgeFlow.module.css";

export type RetryState = { message: string; onRetry: () => void; pending: boolean };

type ConditionsBodyProps = {
  form: UseFormReturn<PledgeFormValues>;
  kind: string;
  estimate: Estimate | null;
  stale: boolean;
  notice: string | null;
  retry: RetryState | null;
  need: number;
  onNeedChange: (need: number) => void;
  onEdited: () => void;
  onCommit: () => void;
};

export function ConditionsBody({
  form,
  kind,
  estimate,
  stale,
  notice,
  retry,
  need,
  onNeedChange,
  onEdited,
  onCommit,
}: ConditionsBodyProps) {
  const [termsOpen, setTermsOpen] = useState(false);
  const valuesBeforeTerms = useRef<PledgeFormValues | null>(null);
  const lastOrder = useWatch({ control: form.control, name: "lastOrder" });
  const staff = useWatch({ control: form.control, name: "staff" });
  const perkKind = useWatch({ control: form.control, name: "perkKind" });
  const perkText = useWatch({ control: form.control, name: "perkText" });
  const perk = perkOf({ perkKind, perkText });

  function openTerms() {
    valuesBeforeTerms.current = form.getValues();
    setTermsOpen(true);
  }

  async function finishTerms() {
    if (!(await form.trigger())) return;
    setTermsOpen(false);
    onCommit();
  }

  async function dismissTerms() {
    const valid = await form.trigger();
    if (!valid && valuesBeforeTerms.current) form.reset(valuesBeforeTerms.current);
    setTermsOpen(false);
    onCommit();
  }

  return (
    <>
      <AlleySays title={"지난번 조건으로\n계산했어요"} sub="아직 저장하지 않았어요" mark />
      {notice ? (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      ) : null}
      <EstimateCard estimate={estimate} kind={kind} stale={stale} />
      <GlassCard>
        <p>몇 집이 함께 열면 여실까요?</p>
        <Stepper
          label="함께 열 집"
          value={need}
          min={NEED_RANGE.min}
          max={NEED_RANGE.max}
          unit="집 이상"
          onChange={onNeedChange}
        />
        <p className={styles.small}>한 집이 빠질 때를 대비해 {need + 1}집이 모이면 정해져요.</p>
      </GlassCard>
      <button type="button" className={styles.terms} onClick={openTerms}>
        <span>
          <b>우리 가게 조건</b>
          <br />
          마지막 주문 {clockLabel(lastOrder)}, 직원 {staff === 0 ? "없음" : `${staff}명`}
          <br />
          {perk ? `${perk} 드리기` : "혜택 없음"}
        </span>
        <Icon name="펼침" />
      </button>
      {retry ? (
        <RetryNotice message={retry.message} onRetry={retry.onRetry} pending={retry.pending} />
      ) : null}
      <TermsDialog
        form={form}
        open={termsOpen}
        onOpenChange={(open) => (open ? openTerms() : void dismissTerms())}
        onEdited={onEdited}
        onDone={finishTerms}
      />
    </>
  );
}

type ConditionsDockProps = {
  need: number;
  status: PledgeStatus;
  onRest: () => void;
  onSave: () => void;
};

export function ConditionsDock({ need, status, onRest, onSave }: ConditionsDockProps) {
  return (
    <ButtonRow weights="wide-last">
      <Button onClick={onRest} disabled={status === "saving"}>
        쉴게요
      </Button>
      <Button
        variant="main"
        disabled={status !== "reviewing"}
        pending={status === "saving"}
        pendingLabel="저장하고 있어요"
        onClick={onSave}
      >
        {need}집 이상이면 열게요
      </Button>
    </ButtonRow>
  );
}
