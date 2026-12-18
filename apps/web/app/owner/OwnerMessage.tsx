"use client";

import { useState } from "react";
import { useRespond } from "@/app/_shared/api/mutations";
import { useMessages, useOwner } from "@/app/_shared/api/queries";
import { Button, ConfirmSheet, Notice, RetryNotice } from "@/app/_shared/ui";
import { useAnsweredMessage } from "./AnsweredMessage";
import { useAskQuestion } from "./AskQuestion";
import styles from "./owner.module.css";

const WITHDRAW = "withdraw";

const ACTION_LABELS: Record<string, string> = {
  keep: "그대로 열게요",
  [WITHDRAW]: "이번엔 빠질게요",
};

const QUESTIONS: Record<string, string> = {
  ask_estimate: "영업 조건과 비용을 계산해 주세요",
};

const WITHDRAW_CONFIRM = {
  title: "이번 밤은 빠지시나요?",
  body: "빠진다고 알리면 되돌릴 수 없어요. 손님 화면에는 우리 가게가 나오지 않아요.",
  confirmLabel: "네, 빠질게요",
};

export function OwnerMessage() {
  const { latest } = useMessages("owner");
  const respond = useRespond("owner");
  const askQuestion = useAskQuestion();
  const rainAskedOnScreen = useOwner().data?.data.rainy === true;
  const { id: answeredId, markAnswered } = useAnsweredMessage();
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);

  if (!latest || latest.message_id === answeredId) return null;
  if (rainAskedOnScreen && latest.actions.includes(WITHDRAW)) return null;
  const messageId = latest.message_id;
  const answer = (action: string) =>
    respond.mutate({ message_id: messageId, action }, { onSuccess: () => markAnswered(messageId) });
  const question = latest.actions.map((action) => QUESTIONS[action]).find(Boolean);
  const replies = latest.actions.filter((action) => !QUESTIONS[action]);
  const failure =
    respond.isError && respond.variables?.message_id === messageId
      ? { action: respond.variables.action, offline: respond.error.code === "NETWORK" }
      : undefined;

  return (
    <div className={styles.message}>
      <Notice
        title="골목의 말"
        body={latest.text}
        action={
          question
            ? {
                label: "묻기",
                onSelect: () => {
                  markAnswered(messageId);
                  askQuestion(question);
                },
              }
            : undefined
        }
      />
      <div className={styles.messageActions}>
        {replies.map((action) => (
          <Button
            key={action}
            pending={respond.isPending}
            pendingLabel="보내는 중이에요"
            onClick={() => (action === WITHDRAW ? setConfirmingWithdraw(true) : answer(action))}
          >
            {ACTION_LABELS[action] ?? "그렇게 해 주세요"}
          </Button>
        ))}
        <Button variant="quiet" onClick={() => markAnswered(messageId)}>
          지금은 괜찮아요
        </Button>
      </div>
      <ConfirmSheet
        open={confirmingWithdraw}
        onOpenChange={setConfirmingWithdraw}
        title={WITHDRAW_CONFIRM.title}
        body={WITHDRAW_CONFIRM.body}
        confirmLabel={WITHDRAW_CONFIRM.confirmLabel}
        cancelLabel="아니요"
        pending={respond.isPending}
        onConfirm={() => {
          setConfirmingWithdraw(false);
          answer(WITHDRAW);
        }}
      />
      {failure ? (
        <RetryNotice
          message={
            failure.offline ? "인터넷이 끊겨 아직 전해지지 않았어요" : "답을 전하지 못했어요"
          }
          pending={respond.isPending}
          onRetry={() => answer(failure.action)}
        />
      ) : null}
    </div>
  );
}
