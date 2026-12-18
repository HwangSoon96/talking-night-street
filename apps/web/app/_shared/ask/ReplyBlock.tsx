"use client";

import { useState, type CSSProperties } from "react";
import type { Reply } from "@/app/_shared/api/types";
import { factLabels } from "./facts";
import { parsePledgeIntent, type PledgeSuggestion } from "./intent";
import { Spoken } from "./Spoken";
import { wordCount } from "./speech";
import styles from "./AskAlley.module.css";

export function ReplyBlock({
  reply,
  fresh,
  onApplyPledge,
  onMarkFull,
}: {
  reply: Reply;
  fresh: boolean;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
}) {
  const [declined, setDeclined] = useState(false);
  const labels = factLabels(reply.facts);
  const intent = reply.actions.includes("apply_pledge")
    ? parsePledgeIntent(reply.extracted_intent)
    : null;
  const canMarkFull = reply.actions.includes("mark_full") && onMarkFull;
  const style = { "--n": wordCount(reply.text) } as CSSProperties;

  return (
    <div className={`${styles.it} ${fresh ? styles.fresh : ""}`} style={style}>
      <p>{fresh ? <Spoken text={reply.text} /> : reply.text}</p>
      {reply.sections?.map((section) => (
        <section key={section.title} className={styles.part}>
          <h3>{section.title}</h3>
          <ul>
            {section.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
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
        <div className={`${styles.prop} ${styles.draft}`}>
          {declined ? null : <span className={styles.mark}>아직 저장 전</span>}
          <h3>{reply.sections ? "이 조건으로 계산해 볼까요?" : "이렇게 알아들었어요"}</h3>
          <dl>
            {intent.need !== undefined ? (
              <div>
                <dt>함께 열 곳</dt>
                <dd>우리 가게 말고 {intent.need}곳 이상</dd>
              </div>
            ) : null}
            {intent.staff !== undefined ? (
              <div>
                <dt>더 일할 직원</dt>
                <dd>{intent.staff}명</dd>
              </div>
            ) : null}
          </dl>
          {declined ? (
            <p className={styles.done}>그대로 두었어요</p>
          ) : (
            <div className={styles.two}>
              <button type="button" className={styles.bt} onClick={() => setDeclined(true)}>
                아니에요
              </button>
              <button
                type="button"
                className={`${styles.bt} ${styles.main}`}
                onClick={() => onApplyPledge(intent)}
              >
                {reply.sections ? "네, 계산해 볼게요" : "맞아요, 계산해 볼게요"}
              </button>
            </div>
          )}
        </div>
      ) : null}
      {canMarkFull ? (
        <div className={styles.acts}>
          <button type="button" className={`${styles.bt} ${styles.main}`} onClick={onMarkFull}>
            만석이에요
          </button>
        </div>
      ) : null}
    </div>
  );
}
