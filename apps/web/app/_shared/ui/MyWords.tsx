"use client";

import type { ReactNode } from "react";
import styles from "./MyWords.module.css";

export function MyWords({ children }: { children: ReactNode }) {
  return <p className={styles.words}>{children}</p>;
}
