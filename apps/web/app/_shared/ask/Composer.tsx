"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import styles from "./AskAlley.module.css";

export const MAX_LENGTH = 300;
const COUNT_FROM = 250;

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

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <form className={styles.composer} onSubmit={onSubmit}>
      <textarea
        aria-label="골목에게 할 말"
        className={styles.input}
        rows={1}
        maxLength={MAX_LENGTH}
        placeholder="편하게 말씀해 주세요"
        enterKeyHint="send"
        autoComplete="off"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <button type="submit" className={styles.send} disabled={!canSend}>
        보내기
      </button>
      {draft.length >= COUNT_FROM ? (
        <span className={styles.count} aria-hidden="true">
          {draft.length}/{MAX_LENGTH}
        </span>
      ) : null}
    </form>
  );
}
