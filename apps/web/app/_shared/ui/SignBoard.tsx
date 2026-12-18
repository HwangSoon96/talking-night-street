"use client";

import type { CSSProperties, ReactNode } from "react";
import glass from "./glass.module.css";
import { ShopWindow } from "./ShopWindow";
import styles from "./SignBoard.module.css";

export type BoardTone = "on" | "offs" | "kept" | "ask" | "plain";

export type BoardValueSize = "word" | "amount";

function RollingNumber({ value, unit, from }: { value: number; unit?: string; from?: number }) {
  const style = { "--n1": value, "--n0": from ?? value } as CSSProperties;
  return (
    <b className={`${styles.n} ${styles.roll}`} style={style}>
      <span className={styles.vh}>{value}</span>
      {unit ? <small>{unit}</small> : null}
    </b>
  );
}

export function SignBoard({
  title,
  value,
  unit,
  from,
  lit,
  tone,
  who = "달밤한식당",
  valueSize = "word",
  meter,
  foot,
  extra,
  kind = "korean",
}: {
  title: string;
  value: ReactNode;
  unit?: string;
  from?: number;
  lit: boolean;
  tone?: BoardTone;
  who?: string;
  valueSize?: BoardValueSize;
  meter?: ReactNode;
  foot?: ReactNode;
  extra?: ReactNode;
  kind?: string;
}) {
  const resolved: BoardTone = tone ?? (lit ? "on" : "offs");
  const headless = resolved === "ask" || resolved === "plain";
  const classes = [glass.glass, styles.board, resolved === "plain" ? "" : styles[resolved]]
    .filter(Boolean)
    .join(" ");
  return (
    <section className={classes} data-board={resolved}>
      {headless ? null : (
        <span className={styles.who}>
          <ShopWindow kind={kind} lit={lit} labelled={false} className={styles.lamp} />
          <span>
            {who}
            <span className={styles.vh}>{lit ? "켜짐" : "꺼짐"}</span>
          </span>
        </span>
      )}
      <span className={headless ? styles.lead : undefined}>{title}</span>
      {typeof value === "number" ? (
        <RollingNumber value={value} unit={unit} from={from} />
      ) : (
        <b className={`${styles.n} ${styles.word} ${valueSize === "amount" ? styles.amount : ""}`}>
          {value}
        </b>
      )}
      {meter}
      {foot ? <strong className={styles.foot}>{foot}</strong> : null}
      {extra}
    </section>
  );
}

export function RunBar({
  progress,
  ticks,
  startLabel,
  endLabel,
}: {
  progress: number;
  ticks: number;
  startLabel: string;
  endLabel: string;
}) {
  const percent = `${(Math.min(1, Math.max(0, progress)) * 100).toFixed(1)}%`;
  const style = { "--k": ticks, "--p1": percent } as CSSProperties;
  return (
    <>
      <div className={styles.run} aria-hidden="true" style={style} />
      <div className={styles.ends} aria-hidden="true">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </>
  );
}

export function RangeBar({
  low,
  high,
  at,
  startLabel,
  endLabel,
}: {
  low: number;
  high: number;
  at: number;
  startLabel: string;
  endLabel: string;
}) {
  const style = { "--a": `${low}%`, "--b": `${high}%`, "--c": `${at}%` } as CSSProperties;
  return (
    <>
      <div className={styles.amt} aria-hidden="true" style={style}>
        <i />
      </div>
      <div className={styles.ends} aria-hidden="true">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </>
  );
}
