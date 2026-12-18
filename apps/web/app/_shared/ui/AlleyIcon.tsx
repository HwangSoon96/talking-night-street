"use client";

import type { CSSProperties } from "react";
import * as m from "motion/react-m";
import { SHARED_ELEMENT } from "./motion";
import styles from "./AlleyIcon.module.css";

const BLINK_MS = 200;
const MS_PER_WORD = 70;
const MIN_BLINKS = 4;
const DEFAULT_BLINKS = 6;

export type Speaking = { delaySeconds: number; words?: number; blinks?: number };

function blinkCount(speaking: Speaking): number {
  if (speaking.blinks !== undefined) return speaking.blinks;
  if (speaking.words === undefined) return DEFAULT_BLINKS;
  const blinks = Math.ceil((speaking.words * MS_PER_WORD) / BLINK_MS);
  return Math.max(MIN_BLINKS, blinks + (blinks % 2));
}

export function AlleyIcon({ className, speaking }: { className?: string; speaking?: Speaking }) {
  const style = speaking
    ? ({
        "--blink-delay": `${speaking.delaySeconds}s`,
        "--blinks": blinkCount(speaking),
      } as CSSProperties)
    : undefined;
  return (
    <svg
      viewBox="0 0 256 256"
      width="1.25em"
      height="1.25em"
      fill="none"
      stroke="currentColor"
      strokeWidth={16}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={`${speaking ? styles.speaking : ""} ${className ?? ""}`}
      style={style}
    >
      <path
        d="M68 40h120a36 36 0 0136 36v76a36 36 0 01-36 36h-62l-42 34v-34H68a36 36 0 01-36-36V76a36 36 0 0136-36z"
        fill="currentColor"
        fillOpacity={0.2}
      />
      <path className={styles.windows} d="M84 88h28v52H84zM144 88h28v52h-28z" fill="currentColor" />
    </svg>
  );
}

export type MarkSize = "lg" | "door" | "talk" | "sm";

export function AlleyMark({
  size = "talk",
  speaking,
  shared = false,
}: {
  size?: MarkSize;
  speaking?: Speaking;
  shared?: boolean;
}) {
  return (
    <m.span
      layoutId={shared ? SHARED_ELEMENT.mk.layoutId : undefined}
      transition={SHARED_ELEMENT.mk.transition}
      className={`${styles.mk} ${styles[size]}`}
      aria-hidden="true"
    >
      <AlleyIcon speaking={speaking} />
    </m.span>
  );
}
