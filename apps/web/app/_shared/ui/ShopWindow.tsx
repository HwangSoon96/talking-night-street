"use client";

import { Icon, kindIcon } from "./Icon";
import { kindLabel } from "./format";
import styles from "./ShopWindow.module.css";

export function ShopWindow({
  kind,
  lit,
  size = "m",
  labelled = true,
}: {
  kind: string;
  lit: boolean;
  size?: "s" | "m" | "l";
  labelled?: boolean;
}) {
  const classes = `${styles.window} ${styles[size]} ${lit ? "" : styles.off}`;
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
