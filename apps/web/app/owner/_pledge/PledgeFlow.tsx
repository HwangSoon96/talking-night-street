"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useReducer, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "@/app/_shared/api/client";
import { usePledgePreview, useRestPledge, useSavePledge } from "@/app/_shared/api/mutations";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import type { PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { PhoneScreen, RetryNotice, StaleNotice, skyTimeOf, type Entrance } from "@/app/_shared/ui";
import { BriefingBody, BriefingDock, BriefingLead } from "./BriefingStep";
import { ConditionsBody, ConditionsDock, ConditionsLead, type RetryState } from "./ConditionsStep";
import { firstWordOf } from "./firstWord";
import { defaultValues, NEED_RANGE, toPledgeInput, type PledgeFormValues } from "./pledgeForm";
import { transition, type PledgeStatus } from "./pledgeMachine";
import { RestingBody, RestingDock, RestingLead } from "./RestingStep";
import { LookBody, LookDock, LookLead, SavedBody, SavedDock, SavedLead } from "./SavedStep";

export type PledgeFlowProps = {
  owner: Owner;
  now: string;
  actions?: ReactNode;
  entrance?: Entrance;
  suggestion?: PledgeSuggestion;
  failing?: boolean;
  greetFirst?: boolean;
  onAsk?: (question: string) => void;
  onRestedAtGreeting?: () => void;
};

type Failure = { message: string; retry: "preview" | "save" | "rest" };

const CONFLICT_NOTICE = "그사이 바뀐 것이 있어 다시 계산했어요";
const CLOSED_NOTICE = "약속을 받는 때가 끝났어요";
const OFFLINE_SAVE = "인터넷이 끊겨서 아직 저장하지 못했어요. 입력한 조건은 그대로 있어요.";
const FAILED_SAVE = "저장하지 못했어요. 입력한 조건은 그대로 있어요.";
const OFFLINE_REST = "인터넷이 끊겨서 쉰다고 아직 전하지 못했어요.";
const FAILED_REST = "쉰다고 전하지 못했어요. 다시 보내 주세요.";
const FAILED_PREVIEW = "계산을 받아 오지 못했어요. 입력한 조건은 그대로 있어요.";

function failureMessage(error: unknown, offline: string, other: string): string {
  return error instanceof ApiError && error.code === "NETWORK" ? offline : other;
}

function firstStatus(owner: Owner, greetFirst: boolean): PledgeStatus {
  if (greetFirst) return "briefing";
  if (owner.resting) return "resting";
  return owner.pledge ? "saved" : "briefing";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function contentKeyOf(status: PledgeStatus): string {
  if (status === "editing" || status === "reviewing") return "conditions";
  if (status === "looking" || status === "saving") return "look";
  return status;
}

export function PledgeFlow({
  owner,
  now,
  actions,
  entrance = "",
  suggestion,
  failing = false,
  greetFirst = false,
  onAsk,
  onRestedAtGreeting,
}: PledgeFlowProps) {
  const queryClient = useQueryClient();
  const preview = usePledgePreview();
  const savePledge = useSavePledge();
  const restPledge = useRestPledge();
  const [status, dispatch] = useReducer(transition, owner, (first) =>
    firstStatus(first, greetFirst),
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
    if (status !== "reviewing" && status !== "looking") return;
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

  async function rest() {
    if (restPledge.isPending) return;
    setFailure(null);
    try {
      await restPledge.mutateAsync();
      if (status === "briefing" && onRestedAtGreeting) onRestedAtGreeting();
      else dispatch("rest");
    } catch (error) {
      setFailure({ message: failureMessage(error, OFFLINE_REST, FAILED_REST), retry: "rest" });
      await queryClient.refetchQueries({ type: "active" });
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

  function fillSuggestion(next: PledgeSuggestion) {
    if (next.need !== undefined)
      form.setValue("need", clamp(next.need, NEED_RANGE.min, NEED_RANGE.max));
    if (next.staff !== undefined) form.setValue("staff", clamp(next.staff, 0, 3));
    void requestPreview();
  }

  function applyRecommendation(next: PledgeSuggestion) {
    dispatch("suggest");
    fillSuggestion(next);
  }

  const applySuggestion = useEffectEvent(fillSuggestion);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 바깥에서 온 제안을 폼에 넣고 미리 보기를 다시 부른다
    if (suggestion) applySuggestion(suggestion);
  }, [suggestion]);

  const restFailure = failure?.retry === "rest" ? failure : null;
  const retry: RetryState | null =
    failure && !restFailure
      ? {
          message: failure.message,
          pending: status === "saving" || preview.isPending,
          onRetry: failure.retry === "save" ? () => void save() : () => void requestPreview(),
        }
      : null;

  const kind = owner.shop.kind;
  const weather = owner.rainy ? "rain" : "sun";
  const contentKey = contentKeyOf(status);
  const [seenKey, setSeenKey] = useState(contentKey);
  const [moved, setMoved] = useState(false);
  const [openedOnBriefing] = useState(status === "briefing");
  if (seenKey !== contentKey) {
    setSeenKey(contentKey);
    setMoved(true);
  }
  const settled = status === "saved" || status === "briefing" || status === "resting";
  const shownEntrance = moved || openedOnBriefing ? "page" : entrance;

  const lead =
    status === "briefing" ? (
      <BriefingLead owner={owner} />
    ) : status === "resting" ? (
      <RestingLead />
    ) : status === "saved" ? (
      <SavedLead values={form.getValues()} />
    ) : status === "looking" || status === "saving" ? (
      <LookLead />
    ) : (
      <ConditionsLead owner={owner} />
    );

  return (
    <PhoneScreen
      time={skyTimeOf(now)}
      weather={weather}
      now={now}
      role="owner"
      fill
      actions={actions}
      entrance={shownEntrance}
      label="오늘 밤 조건"
      contentKey={contentKey}
      lead={lead}
      dockTone={settled || status === "looking" || status === "saving" ? "bare" : "glass"}
      dock={
        status === "briefing" ? (
          <BriefingDock
            acceptLabel={firstWordOf(owner).accept}
            onAccept={accept}
            onRest={() => void rest()}
            resting={restPledge.isPending}
          />
        ) : status === "resting" ? (
          <RestingDock onReconsider={() => dispatch("reconsider")} />
        ) : status === "saved" ? (
          <SavedDock onRevise={revise} />
        ) : status === "looking" || status === "saving" ? (
          <LookDock
            saving={status === "saving"}
            onBack={() => dispatch("back")}
            onSave={() => void save()}
          />
        ) : (
          <ConditionsDock
            need={need}
            status={status}
            onNeedChange={changeNeed}
            onRest={() => void rest()}
            resting={restPledge.isPending}
            onLook={() => dispatch("look")}
          />
        )
      }
    >
      <StaleNotice failing={failing} at={now} />
      {restFailure ? (
        <RetryNotice
          message={restFailure.message}
          pending={restPledge.isPending}
          onRetry={() => void rest()}
        />
      ) : null}
      {status === "briefing" ? (
        <BriefingBody owner={owner} onApply={applyRecommendation} onAsk={onAsk} />
      ) : status === "resting" ? (
        <RestingBody owner={owner} />
      ) : status === "saved" ? (
        <SavedBody />
      ) : status === "looking" || status === "saving" ? (
        <LookBody owner={owner} now={now} values={form.getValues()} estimate={estimate} />
      ) : (
        <ConditionsBody
          form={form}
          kind={kind}
          close={owner.cost.close}
          estimate={estimate}
          stale={status !== "reviewing"}
          notice={notice}
          retry={retry}
          onEdited={markEdited}
          onCommit={() => void requestPreview()}
        />
      )}
    </PhoneScreen>
  );
}
