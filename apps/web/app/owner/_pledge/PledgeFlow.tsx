"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useReducer, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/app/_shared/api/client";
import { usePledgePreview, useSavePledge } from "@/app/_shared/api/mutations";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import type { PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { PhoneScreen, StaleNotice, skyTimeOf } from "@/app/_shared/ui";
import { BriefingBody, BriefingDock } from "./BriefingStep";
import { ConditionsBody, ConditionsDock, type RetryState } from "./ConditionsStep";
import { defaultValues, NEED_RANGE, toPledgeInput, type PledgeFormValues } from "./pledgeForm";
import { transition, type PledgeStatus } from "./pledgeMachine";
import { RestingBody, RestingDock } from "./RestingStep";
import { SavedBody, SavedDock } from "./SavedStep";

export type PledgeFlowProps = {
  owner: Owner;
  now: string;
  actions?: ReactNode;
  suggestion?: PledgeSuggestion;
  failing?: boolean;
};

type Failure = { message: string; retry: "preview" | "save" };

const CONFLICT_NOTICE = "그사이 바뀐 것이 있어 다시 계산했어요";
const CLOSED_NOTICE = "약속을 받는 때가 끝났어요";
const OFFLINE_SAVE = "인터넷이 끊겨서 아직 저장하지 못했어요. 입력한 조건은 그대로 있어요.";
const FAILED_SAVE = "저장하지 못했어요. 입력한 조건은 그대로 있어요.";
const FAILED_PREVIEW = "계산을 받아 오지 못했어요. 입력한 조건은 그대로 있어요.";

function failureMessage(error: unknown, offline: string, other: string): string {
  return error instanceof ApiError && error.code === "NETWORK" ? offline : other;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function contentKeyOf(status: PledgeStatus): string {
  if (status === "editing" || status === "reviewing" || status === "saving") return "conditions";
  return status;
}

export function PledgeFlow({ owner, now, actions, suggestion, failing = false }: PledgeFlowProps) {
  const queryClient = useQueryClient();
  const preview = usePledgePreview();
  const savePledge = useSavePledge();
  const [status, dispatch] = useReducer(transition, owner, (first): PledgeStatus =>
    first.pledge ? "saved" : "briefing",
  );
  const form = useForm<PledgeFormValues>({ defaultValues: defaultValues(owner) });
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const latestPreview = useRef(0);
  const need = useWatch({ control: form.control, name: "need" });

  async function requestPreview() {
    const ticket = ++latestPreview.current;
    try {
      const envelope = await preview.mutateAsync(toPledgeInput(form.getValues()));
      if (ticket !== latestPreview.current) return;
      setFailure(null);
      setEstimate(envelope.data);
      dispatch("previewed");
    } catch (error) {
      if (ticket !== latestPreview.current) return;
      setFailure({
        message: failureMessage(error, FAILED_PREVIEW, FAILED_PREVIEW),
        retry: "preview",
      });
    }
  }

  function markEdited() {
    setNotice(null);
    dispatch("edit");
  }

  function changeNeed(next: number) {
    form.setValue("need", next);
    markEdited();
    void requestPreview();
  }

  async function save() {
    if (status !== "reviewing") return;
    dispatch("save");
    setNotice(null);
    setFailure(null);
    try {
      const envelope = await savePledge.mutateAsync(toPledgeInput(form.getValues()));
      setEstimate(envelope.data);
      dispatch("saved");
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        dispatch("conflict");
        setNotice(CONFLICT_NOTICE);
        await queryClient.refetchQueries({ type: "active" });
        await requestPreview();
        return;
      }
      if (error instanceof ApiError && error.code === "PLEDGE_CLOSED") {
        dispatch("failed");
        setNotice(CLOSED_NOTICE);
        await queryClient.refetchQueries({ type: "active" });
        return;
      }
      dispatch("failed");
      setFailure({ message: failureMessage(error, OFFLINE_SAVE, FAILED_SAVE), retry: "save" });
    }
  }

  function accept() {
    dispatch("accept");
    void requestPreview();
  }

  function revise() {
    dispatch("revise");
    void requestPreview();
  }

  const [seenSuggestion, setSeenSuggestion] = useState<PledgeSuggestion | undefined>(undefined);
  if (suggestion !== seenSuggestion) {
    setSeenSuggestion(suggestion);
    if (suggestion) {
      setNotice(null);
      dispatch("suggest");
    }
  }

  const applySuggestion = useEffectEvent((next: PledgeSuggestion) => {
    if (next.need !== undefined)
      form.setValue("need", clamp(next.need, NEED_RANGE.min, NEED_RANGE.max));
    if (next.staff !== undefined) form.setValue("staff", clamp(next.staff, 0, 3));
    void requestPreview();
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 바깥에서 온 제안을 폼에 넣고 미리 보기를 다시 부른다
    if (suggestion) applySuggestion(suggestion);
  }, [suggestion]);

  const retry: RetryState | null = failure
    ? {
        message: failure.message,
        pending: status === "saving" || preview.isPending,
        onRetry: failure.retry === "save" ? () => void save() : () => void requestPreview(),
      }
    : null;

  const kind = owner.shop.kind;
  const weather = owner.rainy ? "rain" : "sun";

  return (
    <PhoneScreen
      time={skyTimeOf(now)}
      weather={weather}
      now={now}
      actions={actions}
      label="오늘 밤 조건"
      contentKey={contentKeyOf(status)}
      dock={
        status === "briefing" ? (
          <BriefingDock onAccept={accept} onRest={() => dispatch("rest")} />
        ) : status === "resting" ? (
          <RestingDock onReconsider={() => dispatch("reconsider")} />
        ) : status === "saved" ? (
          <SavedDock onRevise={revise} />
        ) : (
          <ConditionsDock
            need={need}
            status={status}
            onRest={() => dispatch("rest")}
            onSave={() => void save()}
          />
        )
      }
    >
      <StaleNotice failing={failing} at={now} />
      {status === "briefing" ? (
        <BriefingBody briefing={owner.briefing} candidate={owner.candidate} />
      ) : status === "resting" ? (
        <RestingBody />
      ) : status === "saved" ? (
        <SavedBody values={form.getValues()} estimate={estimate} />
      ) : (
        <ConditionsBody
          form={form}
          kind={kind}
          estimate={estimate}
          stale={status !== "reviewing"}
          notice={notice}
          retry={retry}
          need={need}
          onNeedChange={changeNeed}
          onEdited={markEdited}
          onCommit={() => void requestPreview()}
        />
      )}
    </PhoneScreen>
  );
}
