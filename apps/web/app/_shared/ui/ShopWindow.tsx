"use client";

import { Icon, kindIcon } from "./Icon";
import { kindLabel } from "./format";
import styles from "./ShopWindow.module.css";

export type WindowSize = "s" | "m" | "l" | "hero" | "coupon";

export function ShopWindow({
  kind,
  lit,
  size,
  labelled = true,
  className,
}: {
  kind: string;
  lit: boolean;
  size?: WindowSize;
  labelled?: boolean;
  className?: string;
}) {
  const classes = [styles.window, size ? styles[size] : "", lit ? "" : styles.off, className]
    .filter(Boolean)
    .join(" ");
  return (
    <span
      className={classes}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? `${kindLabel(kind)} ${lit ? "켜짐" : "꺼짐"}` : undefined}
      aria-hidden={labelled ? undefined : true}
    >
      <Icon name={kindIcon(kind)} />
    </span>
  );
}
