"use client";

import type { KeyboardEvent, ReactNode, Ref } from "react";
import * as m from "motion/react-m";
import type { Item } from "@/app/_shared/api/types";
import glass from "./glass.module.css";
import { cueMark, FOUND_ATTRIBUTE } from "./cue";
import { Icon } from "./Icon";
import { ShopMark } from "./ShopMark";
import { ShopWindow } from "./ShopWindow";
import { clockLabel, kindLabel, lastOrderLabel } from "./format";
import styles from "./ShopRow.module.css";

export function ShopList({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "draft" | "shut";
}) {
  const toneClass = tone === "plain" ? "" : styles[tone];
  return <ul className={`${glass.glass} ${styles.list} ${toneClass}`}>{children}</ul>;
}

function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
}

export function ShopRow({
  item,
  onSelect,
  note,
  leaving,
  hideConfirmed = false,
  found = false,
  rowRef,
}: {
  item: Item;
  onSelect: () => void;
  note?: string;
  leaving?: string;
  hideConfirmed?: boolean;
  found?: boolean;
  rowRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <m.li layout className={styles.item}>
      <button
        {...cueMark(`shop-${item.id}`)}
        ref={rowRef}
        type="button"
        className={`${styles.row} ${leaving ? styles.dying : ""}`}
        {...(found ? { [FOUND_ATTRIBUTE]: "true" } : {})}
        onKeyDown={ignoreHeldEnter}
        onClick={onSelect}
      >
        <ShopMark shopId={item.id} kind={item.kind} lit labelled={false} className={styles.lamp} />
        <span className={styles.main}>
          <b>{item.name}</b>
          <span className={styles.kind}>
            {kindLabel(item.kind)}
            {item.dalbit_voucher ? <span className={styles.gift}>상품권</span> : null}
          </span>
          {item.perk}
        </span>
        <span className={styles.end}>
          <b>{leaving ?? lastOrderLabel(item.last_order)}</b>
          {hideConfirmed ? null : `${clockLabel(item.confirmed_at)} 확인`}
        </span>
        <Icon name="펼침" className={styles.chevron} />
        {note ? <span className={styles.note}>{note}</span> : null}
      </button>
    </m.li>
  );
}

export function ClosedRow({
  kind,
  name,
  note,
  status,
}: {
  kind: string;
  name: string;
  note: string;
  status: string;
}) {
  return (
    <li className={styles.item}>
      <button type="button" className={styles.row} disabled>
        <ShopWindow kind={kind} lit={false} labelled={false} />
        <span className={styles.main}>
          <b>{name}</b>
          {`${kindLabel(kind)} · ${note}`}
        </span>
        <span className={styles.end}>
          <b>{status}</b>
        </span>
      </button>
    </li>
  );
}

export function ChoiceRow({ children, onSelect }: { children: ReactNode; onSelect: () => void }) {
  return (
    <li className={styles.item}>
      <button type="button" className={`${styles.row} ${styles.choice}`} onClick={onSelect}>
        <span className={styles.main}>{children}</span>
        <Icon name="펼침" className={styles.chevron} />
      </button>
    </li>
  );
}

export function RowButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`${glass.glass} ${styles.row} ${styles.single}`}
      onClick={onClick}
    >
      <span className={styles.main}>{children}</span>
      <Icon name="펼침" className={styles.chevron} />
    </button>
  );
}
