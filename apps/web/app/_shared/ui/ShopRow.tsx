"use client";

import type { ReactNode } from "react";
import * as m from "motion/react-m";
import type { Item } from "@/app/_shared/api/types";
import glass from "./glass.module.css";
import { Icon } from "./Icon";
import { ShopMark } from "./ShopMark";
import { clockLabel, lastOrderLabel } from "./format";
import styles from "./ShopRow.module.css";

export function ShopList({ children }: { children: ReactNode }) {
  return <ul className={`${glass.glass} ${styles.list}`}>{children}</ul>;
}

export function ShopRow({
  item,
  onSelect,
  note,
  leaving,
}: {
  item: Item;
  onSelect: () => void;
  note?: string;
  leaving?: string;
}) {
  return (
    <m.li layout className={styles.item}>
      <button type="button" className={styles.row} onClick={onSelect}>
        <ShopMark shopId={item.id} kind={item.kind} lit={!leaving} labelled={false} />
        <span className={styles.main}>
          <b className={styles.name}>
            <span>{item.name}</span>
            {item.dalbit_voucher ? <span className={styles.gift}>상품권</span> : null}
          </b>
          {item.perk}
        </span>
        <span className={styles.end}>
          <b>{leaving ?? lastOrderLabel(item.last_order)}</b>
          {clockLabel(item.confirmed_at)} 확인
        </span>
        <Icon name="펼침" className={styles.chevron} />
        {note ? <span className={styles.note}>{note}</span> : null}
      </button>
    </m.li>
  );
}
