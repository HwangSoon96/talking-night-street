"use client";

import type { ReactNode } from "react";
import * as m from "motion/react-m";
import { SHARED_ELEMENT } from "./motion";
import styles from "./MyWords.module.css";

export function MyWords({
  children,
  shared = false,
  sharedId = SHARED_ELEMENT.me.layoutId,
}: {
  children: ReactNode;
  shared?: boolean;
  sharedId?: string;
}) {
  return (
    <m.p
      layoutId={shared ? sharedId : undefined}
      transition={SHARED_ELEMENT.me.transition}
      className={styles.words}
    >
      {children}
    </m.p>
  );
}
