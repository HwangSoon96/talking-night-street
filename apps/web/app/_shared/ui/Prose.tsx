"use client";

import type { ReactNode } from "react";
import styles from "./Prose.module.css";

export function Small({ children }: { children: ReactNode }) {
  return <p className={styles.small}>{children}</p>;
}

export function Subhead({ children }: { children: ReactNode }) {
  return (
    <h3 className={styles.subhead} data-h2>
      {children}
    </h3>
  );
}
