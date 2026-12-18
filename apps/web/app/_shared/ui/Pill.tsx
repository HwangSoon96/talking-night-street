"use client";

import type { ButtonHTMLAttributes } from "react";
import glass from "./glass.module.css";
import { Icon, type IconName } from "./Icon";
import styles from "./Pill.module.css";

export type PillProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  icon?: IconName;
  compact?: boolean;
  floating?: boolean;
  children: string;
};

export function Pill({
  icon,
  compact = false,
  floating = false,
  className,
  type = "button",
  children,
  ...rest
}: PillProps) {
  const classes = [
    glass.glass,
    styles.pill,
    compact ? styles.compact : "",
    floating ? styles.floating : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button {...rest} type={type} className={classes}>
      {icon ? <Icon name={icon} /> : null}
      <span>{children}</span>
    </button>
  );
}
