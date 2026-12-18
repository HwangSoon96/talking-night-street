"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/app/_shared/ui";
import styles from "./guest.module.css";

const MAX_WISH_LENGTH = 60;

export function WishForm({
  pending,
  placeholder,
  onSend,
}: {
  pending: boolean;
  placeholder: string;
  onSend: (text: string, done: () => void) => void;
}) {
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function search(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const wish = draft.trim();
    if (!wish) {
      input.current?.focus();
      return;
    }
    const sent = draft;
    onSend(wish, () => setDraft((current) => (current === sent ? "" : current)));
  }

  function clearOnEscape(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape" && !event.nativeEvent.isComposing) setDraft("");
  }

  return (
    <form className={styles.wishForm} role="search" onSubmit={search}>
      <label className={styles.visuallyHidden} htmlFor="guest-wish">
        먹고 싶은 것을 말로 적기
      </label>
      <input
        ref={input}
        id="guest-wish"
        className={styles.wishInput}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={MAX_WISH_LENGTH}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={clearOnEscape}
      />
      <Button
        type="submit"
        variant="main"
        className={styles.wishSend}
        pending={pending}
        pendingLabel="찾는 중이에요"
      >
        찾기
      </Button>
    </form>
  );
}
