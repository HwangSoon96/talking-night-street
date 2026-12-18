"use client";

import glass from "./glass.module.css";
import styles from "./Stepper.module.css";

export function Stepper({
  label,
  value,
  min,
  max,
  unit,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.stepper}>
      <button
        type="button"
        className={`${glass.glass} ${styles.button}`}
        aria-label={`${label} 줄이기`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        −
      </button>
      <span className={styles.value} aria-live="polite">
        {value}
        {unit}
      </span>
      <button
        type="button"
        className={`${glass.glass} ${styles.button}`}
        aria-label={`${label} 늘리기`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        +
      </button>
    </div>
  );
}
