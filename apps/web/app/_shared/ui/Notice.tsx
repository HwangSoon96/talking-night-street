"use client";

import glass from "./glass.module.css";
import styles from "./Notice.module.css";

export function Notice({
  tone = "info",
  title,
  body,
  action,
}: {
  tone?: "info" | "crowd";
  title: string;
  body?: string;
  action?: { label: string; onSelect: () => void };
}) {
  return (
    <div role="status" className={`${glass.glass} ${styles.notice}`} data-notice>
      {tone === "crowd" ? <i className={styles.crowd} aria-hidden="true" /> : null}
      <div>
        <b>{title}</b>
        {body}
      </div>
      {action ? (
        <button
          type="button"
          className={styles.action}
          aria-label={`${body ?? title} ${action.label}`}
          onClick={action.onSelect}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
