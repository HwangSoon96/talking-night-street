"use client";

import type { Reply } from "@/app/_shared/api/types";
import { Button, GlassCard } from "@/app/_shared/ui";
import { FALLBACK_NOTICE } from "./fallbackNotice";
import { factLabels } from "./facts";
import { parsePledgeIntent, type PledgeSuggestion } from "./intent";
import styles from "./AskAlley.module.css";

export function ReplyBlock({
  reply,
  onApplyPledge,
  onMarkFull,
}: {
  reply: Reply;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
}) {
  const labels = factLabels(reply.facts);
  const intent = reply.actions.includes("apply_pledge")
    ? parsePledgeIntent(reply.extracted_intent)
    : null;
  const canMarkFull = reply.actions.includes("mark_full") && onMarkFull;

  return (
    <div className={styles.reply}>
      <p className={styles.answer}>{reply.text}</p>
      {labels.length > 0 ? (
        <details className={styles.evidence}>
          <summary>근거 보기</summary>
          <ul>
            {labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {intent && onApplyPledge ? (
        <GlassCard tone="draft">
          <b>이렇게 알아들었어요</b>
          <ul className={styles.heard}>
            {intent.need !== undefined ? <li>함께 열 곳: 우리 가게까지 {intent.need}곳</li> : null}
            {intent.staff !== undefined ? <li>더 일할 직원: {intent.staff}명</li> : null}
          </ul>
          <Button variant="main" onClick={() => onApplyPledge(intent)}>
            맞아요, 계산해 볼게요
          </Button>
        </GlassCard>
      ) : null}
      {canMarkFull ? (
        <Button variant="main" onClick={onMarkFull}>
          만석이에요
        </Button>
      ) : null}
      {reply.fallback ? <small className={styles.fallback}>{FALLBACK_NOTICE}</small> : null}
    </div>
  );
}
