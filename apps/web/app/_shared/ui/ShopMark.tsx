"use client";

import * as m from "motion/react-m";
import { SHARED_ELEMENT } from "./motion";
import { ShopWindow, type WindowSize } from "./ShopWindow";
import styles from "./ShopWindow.module.css";

export function ShopMark({
  shopId,
  kind,
  lit,
  labelled,
  size,
  className,
  shared = true,
}: {
  shopId: string;
  kind: string;
  lit: boolean;
  labelled?: boolean;
  size?: WindowSize;
  className?: string;
  shared?: boolean;
}) {
  return (
    <m.span
      layoutId={shared ? `${SHARED_ELEMENT.pick.layoutId}-${shopId}` : undefined}
      transition={SHARED_ELEMENT.pick.transition}
      className={styles.mark}
    >
      <ShopWindow kind={kind} lit={lit} labelled={labelled} size={size} className={className} />
    </m.span>
  );
}
