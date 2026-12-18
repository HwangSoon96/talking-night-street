"use client";

import { Icon, kindIcon } from "./Icon";
import styles from "./ShopLane.module.css";

export type LaneShop = {
  id: string;
  name: string;
  kind: string;
  lit: boolean;
  label?: string;
  status?: string;
  mine?: boolean;
};

export function ShopLane({ shops, columns = 4 }: { shops: readonly LaneShop[]; columns?: 3 | 4 }) {
  return (
    <ul className={`${styles.lane} ${columns === 3 ? styles.three : ""}`}>
      {shops.map((shop) => (
        <li key={shop.id} className={`${shop.lit ? styles.on : ""} ${shop.mine ? styles.me : ""}`}>
          <Icon name={kindIcon(shop.kind)} />
          {shop.name}
          <small>
            {shop.label ? `${shop.label} · ` : ""}
            {shop.status ?? (shop.lit ? "켜짐" : "꺼짐")}
          </small>
        </li>
      ))}
    </ul>
  );
}
