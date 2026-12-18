"use client";

import { Icon, type IconName } from "./Icon";
import styles from "./FoodChips.module.css";

export type FoodOption = { value: string; label: string; icon: IconName };

export function FoodChips({
  options,
  value,
  onChange,
  disabled = false,
  label = "음식",
}: {
  options: readonly FoodOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className={styles.foods} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          <Icon name={option.icon} />
          {option.label}
        </button>
      ))}
    </div>
  );
}
