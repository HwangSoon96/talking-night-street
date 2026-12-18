"use client";

import styles from "./Stepper.module.css";

export function Stepper({
  label,
  value,
  min,
  max,
  unit,
  step = 1,
  shown,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  step?: number;
  shown?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.stepper}>
      <button
        type="button"
        className={styles.button}
        aria-label={`${label} 줄이기`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
      >
        −
      </button>
      <span className={styles.value} aria-live="polite">
        {shown ?? `${value}${unit}`}
      </span>
      <button
        type="button"
        className={styles.button}
        aria-label={`${label} 늘리기`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
      >
        +
      </button>
    </div>
  );
}
