"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { MyWords, ShopWindow } from "@/app/_shared/ui";
import type { PledgeSuggestion } from "./intent";
import { ReplyBlock } from "./ReplyBlock";
import type { Entry } from "./useConversation";
import styles from "./AskAlley.module.css";

const WAITING_KINDS = ["noodle", "snack", "cafe", "korean"];

function Waiting() {
  return (
    <p role="status" className={styles.waiting}>
      <span className={styles.windows} aria-hidden="true">
        {WAITING_KINDS.map((kind) => (
          <ShopWindow key={kind} kind={kind} lit size="s" labelled={false} />
        ))}
      </span>
      확인하고 있어요
    </p>
  );
}

export function ChatLog({
  entries,
  greeting,
  onRetry,
  onApplyPledge,
  onMarkFull,
}: {
  entries: Entry[];
  greeting: string;
  onRetry: (id: number) => void;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const settled = entries.map((entry) => entry.status).join(",");

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "end" });
  }, [settled, reduced]);

  return (
    <div role="log" aria-label="대화" className={styles.log}>
      <p className={styles.greeting}>{greeting}</p>
      {entries.map((entry) => (
        <div key={entry.id}>
          <MyWords>{entry.question}</MyWords>
          {entry.status === "pending" ? <Waiting /> : null}
          {entry.status === "failed" ? (
            <div className={styles.failed}>
              <p>답을 받지 못했어요. 쓰신 말은 그대로 있어요.</p>
              <button type="button" className={styles.retry} onClick={() => onRetry(entry.id)}>
                다시 묻기
              </button>
            </div>
          ) : null}
          {entry.status === "answered" && entry.reply ? (
            <ReplyBlock reply={entry.reply} onApplyPledge={onApplyPledge} onMarkFull={onMarkFull} />
          ) : null}
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
