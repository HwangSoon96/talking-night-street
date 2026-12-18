"use client";

import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import type { CSSProperties, ReactNode, Ref } from "react";
import { ENTER, SWAP_EXIT, swapEnter } from "./motion";
import styles from "./Swap.module.css";

export function SwappedContent({
  ref,
  skyChanged = false,
  className,
  style,
  data,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  skyChanged?: boolean;
  className?: string;
  style?: CSSProperties;
  data?: Record<`data-${string}`, string>;
  children: ReactNode;
}) {
  const present = useIsPresent();
  return (
    <m.div
      ref={ref}
      inert={!present}
      className={className}
      style={style}
      {...data}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: swapEnter(skyChanged) }}
      exit={{ opacity: 0, transition: SWAP_EXIT }}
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
