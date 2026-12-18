"use client";

import glass from "./glass.module.css";
import { DraftMark } from "./GlassCard";
import { ShopWindow } from "./ShopWindow";
import styles from "./Facts.module.css";

export type FactRow = readonly [label: string, value: string, shopKind?: string];

export function Facts({ rows, draft = false }: { rows: readonly FactRow[]; draft?: boolean }) {
  return (
    <div className={`${glass.glass} ${styles.facts} ${draft ? styles.draft : ""}`} data-facts>
      {draft ? <DraftMark /> : null}
      <dl>
        {rows.map(([label, value, shopKind]) => (
          <div key={label} className={styles.row}>
            {shopKind ? <ShopWindow kind={shopKind} lit={false} size="s" labelled={false} /> : null}
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
