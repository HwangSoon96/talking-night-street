"use client";

import { useRespond } from "@/app/_shared/api/mutations";
import { useMessages } from "@/app/_shared/api/queries";
import { Button, Notice, RetryNotice } from "@/app/_shared/ui";
import { useAnsweredMessage } from "./AnsweredMessage";
import styles from "./owner.module.css";

const ACTION_LABELS: Record<string, string> = {
  mark_full: "만석으로 바꾸기",
  apply_pledge: "조건 채워 보기",
};

export function OwnerMessage() {
  const { latest } = useMessages("owner");
  const respond = useRespond("owner");
  const { id: answeredId, markAnswered } = useAnsweredMessage();

  if (!latest || latest.message_id === answeredId) return null;
  const messageId = latest.message_id;
  const answer = (action: string) =>
    respond.mutate({ message_id: messageId, action }, { onSuccess: () => markAnswered(messageId) });
  const failure =
    respond.isError && respond.variables?.message_id === messageId
      ? { action: respond.variables.action, offline: respond.error.code === "NETWORK" }
      : undefined;

  return (
    <div className={styles.message}>
      <Notice title="골목의 말" body={latest.text} />
      <div className={styles.messageActions}>
        {latest.actions.map((action) => (
          <Button
            key={action}
            pending={respond.isPending}
            pendingLabel="보내는 중이에요"
            onClick={() => answer(action)}
          >
            {ACTION_LABELS[action] ?? "그렇게 해 주세요"}
          </Button>
        ))}
        <Button variant="quiet" onClick={() => markAnswered(messageId)}>
          지금은 괜찮아요
        </Button>
      </div>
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
