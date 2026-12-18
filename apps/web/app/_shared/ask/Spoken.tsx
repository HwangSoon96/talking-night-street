import type { CSSProperties } from "react";
import styles from "./AskAlley.module.css";

export function Spoken({ text, from = 0 }: { text: string; from?: number }) {
  let index = from;
  return text.split(/( )/).map((part, position) =>
    part === " " || part === "" ? (
      part
    ) : (
      <span key={position} className={styles.word} style={{ "--w": index++ } as CSSProperties}>
        {part}
      </span>
    ),
  );
}
