"use client";

import glass from "./glass.module.css";
import { ShopWindow } from "./ShopWindow";
import styles from "./ShopLane.module.css";

export type LaneShop = { id: string; name: string; kind: string; lit: boolean; label?: string };

export function ShopLane({ shops }: { shops: readonly LaneShop[] }) {
  return (
    <ul className={styles.lane}>
      {shops.map((shop) => (
        <li key={shop.id} className={`${glass.glass} ${styles.shop} ${shop.lit ? styles.on : ""}`}>
          <ShopWindow kind={shop.kind} lit={shop.lit} size="s" labelled={false} />
          <span className={styles.name}>{shop.name}</span>
          <small>
            {shop.label ? `${shop.label} · ` : ""}
            {shop.lit ? "켜짐" : "꺼짐"}
          </small>
        </li>
      ))}
    </ul>
  );
}
