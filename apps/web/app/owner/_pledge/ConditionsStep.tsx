import { useRef, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import {
  AlleySays,
  Button,
  ButtonRow,
  Icon,
  RetryNotice,
  Stepper,
  clockLabel,
  cueMark,
} from "@/app/_shared/ui";
import { EstimateCard } from "./EstimateCard";
import { NEED_RANGE, perkOf, type PledgeFormValues } from "./pledgeForm";
import type { PledgeStatus } from "./pledgeMachine";
import { TermsDialog } from "./TermsDialog";
import styles from "./PledgeFlow.module.css";

export type RetryState = { message: string; onRetry: () => void; pending: boolean };

export function ConditionsLead({ owner }: { owner: Owner }) {
  return (
    <AlleySays
      title={
        owner.opening === "no_record" ? "함께 여는\n비용이에요" : "지난번 조건으로\n계산했어요"
      }
      sub="바꾸실 것만 고쳐 주세요."
    />
  );
}

type ConditionsBodyProps = {
  form: UseFormReturn<PledgeFormValues>;
  kind: string;
  close: string;
  estimate: Estimate | null;
  stale: boolean;
  notice: string | null;
  retry: RetryState | null;
  onEdited: () => void;
  onCommit: () => void;
};

export function ConditionsBody({
  form,
  kind,
  close,
  estimate,
  stale,
  notice,
  retry,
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
      {notice ? (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      ) : null}
      <EstimateCard estimate={estimate} kind={kind} close={close} stale={stale} />
      <button type="button" className={styles.terms} onClick={openTerms}>
        <span>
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
  onNeedChange: (need: number) => void;
  onRest: () => void;
  resting: boolean;
  onLook: () => void;
};

export function ConditionsDock({
  need,
  status,
  onNeedChange,
  onRest,
  resting,
  onLook,
}: ConditionsDockProps) {
  return (
    <>
      <p className={styles.dockQuestion}>몇 집이 함께 열면 여실까요?</p>
      <Stepper
        label="함께 열 집"
        value={need}
        min={NEED_RANGE.min}
        max={NEED_RANGE.max}
        unit="집 이상"
        onChange={onNeedChange}
      />
      <p className={styles.dockNote}>한 집이 빠질 때를 대비해 {need + 1}집이 모이면 정해져요.</p>
      <ButtonRow weights="wide-last">
        <Button
          disabled={status === "saving"}
          pending={resting}
          pendingLabel="전하고 있어요"
          onClick={onRest}
        >
          쉴게요
        </Button>
        <Button
          {...cueMark("look")}
          variant="main"
          disabled={status !== "reviewing" || resting}
          onClick={onLook}
        >
          {need}집 이상이면 열게요
        </Button>
      </ButtonRow>
    </>
  );
}
