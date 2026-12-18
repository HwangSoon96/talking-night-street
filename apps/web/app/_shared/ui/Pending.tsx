"use client";

import styles from "./Pending.module.css";

export function Pending({ fading = false }: { fading?: boolean }) {
  return (
    <span className={`${styles.pend} ${fading ? styles.fading : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
