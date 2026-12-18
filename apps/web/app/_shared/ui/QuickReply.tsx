"use client";

import type { CSSProperties, ReactNode } from "react";
import * as m from "motion/react-m";
import { SHARED_ELEMENT } from "./motion";
import styles from "./QuickReply.module.css";

export function QuickReplies({
  hidden = false,
  again = false,
  words,
  children,
}: {
  hidden?: boolean;
  again?: boolean;
  words?: number;
  children: ReactNode;
}) {
  const style = words === undefined ? undefined : ({ "--q": words } as CSSProperties);
  return (
    <div
      className={`${styles.reps} ${hidden ? styles.hidden : ""} ${again ? styles.again : ""}`}
      style={style}
      inert={hidden}
      data-dock="true"
      data-bare="true"
    >
      {children}
    </div>
  );
}

export function QuickReply({
  index = 0,
  alt = false,
  shared = false,
  sharedId = SHARED_ELEMENT.me.layoutId,
  onClick,
  children,
}: {
  index?: number;
  alt?: boolean;
  shared?: boolean;
  sharedId?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <m.button
      type="button"
      layoutId={shared ? sharedId : undefined}
      transition={SHARED_ELEMENT.me.transition}
      className={`${styles.rep} ${alt ? styles.alt : ""}`}
      style={{ "--i": index } as CSSProperties}
      onClick={onClick}
    >
      {children}
    </m.button>
  );
}
