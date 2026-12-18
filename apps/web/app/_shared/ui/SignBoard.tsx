"use client";

import type { ReactNode } from "react";
import * as m from "motion/react-m";
import glass from "./glass.module.css";
import { ShopWindow } from "./ShopWindow";
import styles from "./SignBoard.module.css";

export function SignBoard({
  title,
  value,
  lit,
  foot,
  kind = "korean",
}: {
  title: string;
  value: ReactNode;
  lit: boolean;
  foot?: ReactNode;
  kind?: string;
}) {
  return (
    <section className={`${glass.glass} ${styles.board} ${lit ? styles.on : ""}`}>
      <div className={styles.who}>
        <m.span
          animate={{ filter: lit ? "brightness(1)" : "brightness(0.6)" }}
          transition={{ duration: 0.65 }}
        >
          <ShopWindow kind={kind} lit={lit} size="l" labelled={false} />
        </m.span>
        <span>
          {title}
          <small className={styles.state}>{lit ? "켜짐" : "꺼짐"}</small>
        </span>
      </div>
      <p className={styles.value}>{value}</p>
      {foot ? <strong className={styles.foot}>{foot}</strong> : null}
    </section>
  );
}
