"use client";

import type { Item } from "@/app/_shared/api/types";
import { clockLabel, SHOP_NAMES, ShopWindow } from "@/app/_shared/ui";
import glass from "@/app/_shared/ui/glass.module.css";
import styles from "./ArrivalScreen.module.css";

function shopLabel(shopId: string, item: Item | undefined) {
  const fallback = SHOP_NAMES[shopId];
  return {
    name: item?.name ?? fallback?.name ?? shopId,
    kind: item?.kind ?? fallback?.kind ?? "",
  };
}

export function PerkPass({
  shopId,
  item,
  perk,
}: {
  shopId: string;
  item: Item | undefined;
  perk: string;
}) {
  const { name, kind } = shopLabel(shopId, item);
  return (
    <div className={`${glass.glass} ${styles.pass}`}>
      <ShopWindow kind={kind} lit size="coupon" labelled={false} />
      <p className={styles.shop}>{name}</p>
      <p className={styles.perk}>{perk}</p>
      {item?.dalbit_voucher ? <p className={styles.voucher}>달빛상품권도 쓸 수 있어요</p> : null}
    </div>
  );
}

export function ShopCard({ shopId, item }: { shopId: string; item: Item | undefined }) {
  const { name, kind } = shopLabel(shopId, item);
  return (
    <div className={`${glass.glass} ${styles.card}`}>
      <ShopWindow kind={kind} lit={item !== undefined} size="coupon" labelled={false} />
      <div>
        <b>{name}</b>
        {item ? `마지막 주문은 ${clockLabel(item.last_order)}이에요` : null}
      </div>
    </div>
  );
}
