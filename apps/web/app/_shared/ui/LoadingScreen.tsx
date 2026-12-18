"use client";

import { LOADING_ATTRIBUTE } from "./cue";
import { skyVars } from "./sky";
import styles from "./LoadingScreen.module.css";

export function LoadingScreen({ label = "불러오고 있어요" }: { label?: string }) {
  return (
    <div
      className={styles.screen}
      style={skyVars("night", "sun")}
      role="status"
      {...{ [LOADING_ATTRIBUTE]: "true" }}
    >
      <div className={styles.waiting}>
        <i className={styles.lamp} aria-hidden="true" />
        <p>{label}</p>
      </div>
    </div>
  );
}
