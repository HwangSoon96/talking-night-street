"use client";

import glass from "./glass.module.css";
import styles from "./Notice.module.css";

export function Notice({
  tone = "info",
  title,
  body,
}: {
  tone?: "info" | "crowd";
  title: string;
  body?: string;
}) {
  return (
    <div role="status" className={`${glass.glass} ${styles.notice}`} data-notice>
      {tone === "crowd" ? <i className={styles.crowd} aria-hidden="true" /> : null}
      <div>
        <b>{title}</b>
        {body}
      </div>
    </div>
  );
}
