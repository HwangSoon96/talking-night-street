"use client";

import { GlassCard } from "./GlassCard";
import styles from "./Facts.module.css";

export function Facts({
  rows,
  draft = false,
}: {
  rows: readonly (readonly [string, string])[];
  draft?: boolean;
}) {
  return (
    <GlassCard draft={draft}>
      <dl className={styles.facts}>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}
