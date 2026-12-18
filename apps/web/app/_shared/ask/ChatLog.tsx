"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import type { Phase } from "@/app/_shared/api/types";
import { AlleyIcon } from "@/app/_shared/ui";
import { AbilityList } from "./AbilityList";
import type { PledgeSuggestion } from "./intent";
import { ReplyBlock } from "./ReplyBlock";
import { Spoken } from "./Spoken";
import type { Entry } from "./useConversation";
import styles from "./AskAlley.module.css";

const SIX_BLINKS_WORDS = 17;
const GREETING_BLINK_DELAY_S = 0.3;
const SCROLL_MARGIN_PX = 6;

function Greeting({ text, fresh }: { text: string; fresh: boolean }) {
  const style = { "--n": 0 } as CSSProperties;
  return (
    <div className={`${styles.it} ${fresh ? styles.fresh : ""}`} style={style}>
      <div className={styles.qn}>
        <span className={styles.mk}>
          <AlleyIcon
            speaking={
              fresh ? { delaySeconds: GREETING_BLINK_DELAY_S, words: SIX_BLINKS_WORDS } : undefined
            }
          />
        </span>
        <p>{fresh ? <Spoken text={text} /> : text}</p>
      </div>
    </div>
  );
}

function Waiting() {
  return (
    <div role="status" className={styles.wait}>
      <span className={styles.pend} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <p>분석 중이에요</p>
    </div>
  );
}

export function ChatLog({
  phase,
  entries,
  greeting,
  greetingFresh,
  onRetry,
  onApplyPledge,
  onMarkFull,
}: {
  phase: Phase;
  entries: Entry[];
  greeting: string;
  greetingFresh: boolean;
  onRetry: (id: number) => void;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
}) {
  const log = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [settledIds] = useState(
    () => new Set(entries.filter((entry) => entry.status !== "pending").map((entry) => entry.id)),
  );
  const [freshGreeting] = useState(greetingFresh);
  const settled = entries.map((entry) => entry.status).join(",");

  useEffect(() => {
    const element = log.current;
    if (!element) return;
    const mine = element.querySelectorAll<HTMLElement>("[data-mine]");
    const last = mine[mine.length - 1];
    element.scrollTo?.({
      top: last ? last.offsetTop - SCROLL_MARGIN_PX : 0,
      behavior: reduced ? "auto" : "smooth",
    });
  }, [settled, entries.length, reduced]);

  return (
    <div role="log" aria-label="대화" tabIndex={-1} className={styles.log} ref={log}>
      <Greeting text={greeting} fresh={freshGreeting} />
      <AbilityList phase={phase} />
      {entries.map((entry) => (
        <EntryView
          key={entry.id}
          entry={entry}
          fresh={!settledIds.has(entry.id)}
          onRetry={onRetry}
          onApplyPledge={onApplyPledge}
          onMarkFull={onMarkFull}
        />
      ))}
    </div>
  );
}

function EntryView({
  entry,
  fresh,
  onRetry,
  onApplyPledge,
  onMarkFull,
}: {
  entry: Entry;
  fresh: boolean;
  onRetry: (id: number) => void;
  onApplyPledge?: (suggestion: PledgeSuggestion) => void;
  onMarkFull?: () => void;
}) {
  return (
    <>
      <p className={styles.me} data-mine="true">
        {entry.question}
      </p>
      {entry.status === "pending" ? <Waiting /> : null}
      {entry.status === "failed" ? (
        <div className={styles.it}>
          <p>답을 받지 못했어요. 쓰신 말은 그대로 있어요.</p>
          <div className={styles.acts}>
            <button type="button" className={styles.bt} onClick={() => onRetry(entry.id)}>
              다시 묻기
            </button>
          </div>
        </div>
      ) : null}
      {entry.status === "answered" && entry.reply ? (
        <ReplyBlock
          reply={entry.reply}
          fresh={fresh}
          onApplyPledge={onApplyPledge}
          onMarkFull={onMarkFull}
        />
      ) : null}
    </>
  );
}
