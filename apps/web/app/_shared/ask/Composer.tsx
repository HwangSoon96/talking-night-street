"use client";

import { useState, type KeyboardEvent } from "react";
import styles from "./AskAlley.module.css";

export const MAX_LENGTH = 300;

export function Composer({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (text: string, onAnswered: () => void) => void;
}) {
  const [draft, setDraft] = useState("");
  const text = draft.trim();
  const canSend = text.length > 0 && !busy;

  function send() {
    if (!canSend) return;
    const sent = draft;
    onSend(text, () => setDraft((current) => (current === sent ? "" : current)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <div className={styles.composer}>
      <textarea
        aria-label="골목에게 할 말"
        className={styles.input}
        rows={2}
        maxLength={MAX_LENGTH}
        placeholder="조건은 말로 하셔도 돼요"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <button type="button" className={styles.send} disabled={!canSend} onClick={send}>
        보내기
      </button>
      <span className={styles.count} aria-hidden="true">
        {draft.length}/{MAX_LENGTH}
      </span>
    </div>
  );
}
