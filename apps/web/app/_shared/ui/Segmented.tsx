"use client";

import type { CSSProperties } from "react";
import styles from "./Segmented.module.css";

export type SegmentedOption = { value: string; label: string };

export function Segmented({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: readonly SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const columns = { gridTemplateColumns: `repeat(${options.length}, 1fr)` } as CSSProperties;
  return (
    <div className={styles.segmented}>
      <h3 className={styles.label}>{label}</h3>
      <div role="radiogroup" aria-label={label} className={styles.options} style={columns}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className={styles.input}
            />
            <span className={styles.face}>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
