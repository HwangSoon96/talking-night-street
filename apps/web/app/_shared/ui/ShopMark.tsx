"use client";

import * as m from "motion/react-m";
import { ENTER } from "./motion";
import { ShopWindow } from "./ShopWindow";
import styles from "./ShopWindow.module.css";

export function ShopMark({
  shopId,
  kind,
  lit,
  labelled,
}: {
  shopId: string;
  kind: string;
  lit: boolean;
  labelled?: boolean;
}) {
  return (
    <m.span layoutId={`shop-mark-${shopId}`} transition={ENTER} className={styles.mark}>
      <ShopWindow kind={kind} lit={lit} labelled={labelled} />
    </m.span>
  );
}
