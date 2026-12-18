"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import styles from "./office.module.css";

const CROSSFADE = { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] } as const;

function FadedTab({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <m.div
      inert={!present}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={CROSSFADE}
    >
      {children}
    </m.div>
  );
}

export function TabFade({ tabKey, children }: { tabKey: string; children: ReactNode }) {
  return (
    <div className={styles.fadeFrame}>
      <AnimatePresence mode="popLayout" initial={false}>
        <FadedTab key={tabKey}>{children}</FadedTab>
      </AnimatePresence>
    </div>
  );
}
