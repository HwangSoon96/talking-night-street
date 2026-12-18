"use client";

import type { ReactNode } from "react";
import glass from "./glass.module.css";
import styles from "./GlassCard.module.css";

export function DraftMark() {
  return <span className={styles.mark}>저장 전 미리 보기</span>;
}

export function GlassCard({
  draft = false,
  tone,
  as: Tag = "div",
  children,
}: {
  draft?: boolean;
  tone?: "plain" | "draft";
  as?: "div" | "section" | "dl";
  children: ReactNode;
}) {
  const isDraft = draft || tone === "draft";
  return (
    <Tag className={`${glass.glass} ${styles.card} ${isDraft ? styles.draft : ""}`} data-card>
      {isDraft ? <DraftMark /> : null}
      {children}
    </Tag>
  );
}
