"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AlleyMark, type MarkSize } from "./AlleyIcon";
import { SpokenText, wordCount } from "./SpokenText";
import styles from "./AlleySays.module.css";

const OWNER_VOICE = { delaySeconds: 0.25, blinks: 6 } as const;

export function AlleySays({
  title,
  sub,
  note,
  mark = false,
  spokenSub = false,
  focusOnChange = false,
  sharedMark = false,
  markSize,
  children,
}: {
  title: string;
  sub?: string;
  note?: ReactNode;
  mark?: boolean | "large";
  spokenSub?: boolean;
  focusOnChange?: boolean;
  sharedMark?: boolean;
  markSize?: MarkSize;
  children?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(title);

  useEffect(() => {
    if (focusOnChange && previous.current !== title) heading.current?.focus();
    previous.current = title;
  }, [focusOnChange, title]);

  const titleNode = (
    <h1 ref={heading} tabIndex={-1} className={styles.title}>
      <SpokenText text={title} />
    </h1>
  );
  const subNode = sub ? (
    <p className={styles.sub}>
      {spokenSub ? <SpokenText text={sub} start={wordCount(title) + 2} /> : sub}
    </p>
  ) : null;
  const voice = mark === "large" ? OWNER_VOICE : { delaySeconds: 0.1, blinks: 4 };

  if (mark === "large") {
    return (
      <header className={styles.large}>
        <span className={styles.largeMark}>
          <AlleyMark size={markSize ?? "lg"} speaking={voice} shared={sharedMark} />
        </span>
        {titleNode}
        {subNode}
        {children}
      </header>
    );
  }
  if (mark) {
    return (
      <header className={styles.talk} data-tk>
        <AlleyMark size={markSize ?? "talk"} speaking={voice} shared={sharedMark} />
        <div>
          {titleNode}
          {subNode}
          {note}
        </div>
      </header>
    );
  }
  return (
    <header className={styles.says}>
      {titleNode}
      {subNode}
    </header>
  );
}
