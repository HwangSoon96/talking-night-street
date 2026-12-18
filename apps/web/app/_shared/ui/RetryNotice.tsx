"use client";

import { Button } from "./Button";
import glass from "./glass.module.css";
import styles from "./RetryNotice.module.css";

export function RetryNotice({
  message,
  onRetry,
  pending = false,
}: {
  message: string;
  onRetry: () => void;
  pending?: boolean;
}) {
  return (
    <div role="alert" className={`${glass.glass} ${styles.notice}`}>
      <p>{message}</p>
      <Button
        variant="main"
        pending={pending}
        pendingLabel="다시 보내는 중이에요"
        onClick={onRetry}
      >
        다시 보내기
      </Button>
    </div>
  );
}
