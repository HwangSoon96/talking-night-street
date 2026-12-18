"use client";

import { useState, type ReactNode } from "react";
import glass from "./glass.module.css";
import { Icon } from "./Icon";
import { useScreenKind } from "./useScreenLayout";
import styles from "./Why.module.css";

export type WhyRow = readonly [label: string, value: string];

export function Why({
  summary,
  rows,
  note,
}: {
  summary: string;
  rows?: readonly WhyRow[];
  note?: ReactNode;
}) {
  const wide = useScreenKind() === "wide";
  const [open, setOpen] = useState(false);
  return (
    <details
      className={`${glass.glass} ${styles.why}`}
      open={wide || open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        {summary}
        <Icon name="펼침" />
      </summary>
      {rows?.length ? (
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {note ? <p>{note}</p> : null}
    </details>
  );
}
