"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode, Ref } from "react";
import { ENTER, LEAVE } from "./motion";
import styles from "./Swap.module.css";

export function SwappedContent({
  ref,
  pinned = false,
  className,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  pinned?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const present = useIsPresent();
  return (
    <m.div
      ref={ref}
      layout={pinned ? "position" : undefined}
      inert={!present}
      className={className}
      initial={{ opacity: 0, y: pinned ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: LEAVE }}
      transition={ENTER}
    >
      {children}
    </m.div>
  );
}

function SwappedScreen({ ref, children }: { ref?: Ref<HTMLDivElement>; children: ReactNode }) {
  const present = useIsPresent();
  return (
    <m.div ref={ref} inert={!present} exit={{ opacity: 0, transition: ENTER }}>
      {children}
    </m.div>
  );
}

export function ContentSwap({ contentKey, children }: { contentKey: string; children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <AnimatePresence mode="popLayout" initial={false}>
        <SwappedContent key={contentKey}>{children}</SwappedContent>
      </AnimatePresence>
    </div>
  );
}

export function ScreenSwap({ screenKey, children }: { screenKey: string; children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <AnimatePresence mode="popLayout" initial={false}>
        <SwappedScreen key={screenKey}>{children}</SwappedScreen>
      </AnimatePresence>
    </div>
  );
}
