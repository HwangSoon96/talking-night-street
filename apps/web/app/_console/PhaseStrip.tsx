import type { Phase } from "@/app/_shared/api/types";
import { PHASES } from "./phase";
import styles from "./Operations.module.css";

export function PhaseStrip({ phase }: { phase: Phase }) {
  const currentIndex = PHASES.findIndex((entry) => entry.phase === phase);
  return (
    <ol className={styles.strip} aria-label="밤의 단계">
      {PHASES.map((entry, index) => (
        <li
          key={entry.phase}
          className={index === currentIndex ? styles.now : index < currentIndex ? styles.past : ""}
          aria-current={index === currentIndex ? "step" : undefined}
        >
          {entry.label}
        </li>
      ))}
    </ol>
  );
}
