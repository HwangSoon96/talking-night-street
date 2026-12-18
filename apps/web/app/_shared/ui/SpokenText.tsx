"use client";

import { Fragment, type CSSProperties } from "react";
import styles from "./SpokenText.module.css";

export function wordCount(text: string | undefined): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

export function SpokenText({
  text,
  start = 0,
  delay,
  step,
}: {
  text: string;
  start?: number;
  delay?: number;
  step?: number;
}) {
  const lines = text.split("\n");
  const firstWordOf = (lineIndex: number) => start + wordCount(lines.slice(0, lineIndex).join(" "));
  const style = {
    ...(delay === undefined ? {} : { "--wd0": `${delay}s` }),
    ...(step === undefined ? {} : { "--wstep": `${step}ms` }),
  } as CSSProperties;
  return (
    <span className={styles.spoken} style={style}>
      <span className={styles.plain}>{text.replace(/\s*\n\s*/g, " ")}</span>
      <span aria-hidden="true">
        {lines.map((line, lineIndex) => (
          <Fragment key={`${lineIndex}-${line}`}>
            {lineIndex > 0 ? <br /> : null}
            {line.split(/(\s+)/).map((part, partIndex, parts) =>
              part === "" || /^\s+$/.test(part) ? (
                part
              ) : (
                <span
                  key={`${partIndex}-${part}`}
                  className={styles.word}
                  style={
                    {
                      "--w": firstWordOf(lineIndex) + wordCount(parts.slice(0, partIndex).join("")),
                    } as CSSProperties
                  }
                >
                  {part}
                </span>
              ),
            )}
          </Fragment>
        ))}
      </span>
    </span>
  );
}
