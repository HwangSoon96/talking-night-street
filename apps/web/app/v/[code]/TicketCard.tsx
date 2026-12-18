"use client";

import type { Item } from "@/app/_shared/api/types";
import { Button, clockLabel, cueMark, SHOP_NAMES, ShopWindow } from "@/app/_shared/ui";
import glass from "@/app/_shared/ui/glass.module.css";
import { useTicketReceipt } from "./useTicketReceipt";
import styles from "./ArrivalScreen.module.css";

function PerkTear(props: { receipt: ReturnType<typeof useTicketReceipt>; receivedAt: string }) {
  const { receipt, ask, receive } = props.receipt;
  if (receipt === "received") {
    return (
      <p role="status">
        <b>받았어요</b>밤 {clockLabel(props.receivedAt)}
      </p>
    );
  }
  if (receipt === "asked") {
    return (
      <>
        <p>사장님께 이 화면을 보여 주세요.</p>
        <Button {...cueMark("confirm")} variant="main" onClick={receive}>
          사장님이 확인했어요
        </Button>
      </>
    );
  }
  return (
    <Button {...cueMark("receive")} variant="main" onClick={ask}>
      사장님 앞에서 받기
    </Button>
  );
}

export function TicketCard(props: {
  shopId: string;
  item: Item | undefined;
  spaceId: string;
  epoch: number;
  now: string;
}) {
  const { shopId, item } = props;
  const receipt = useTicketReceipt({ spaceId: props.spaceId, epoch: props.epoch, shopId });
  const fallback = SHOP_NAMES[shopId];
  const name = item?.name ?? fallback?.name ?? shopId;
  const kind = item?.kind ?? fallback?.kind ?? "";
  const perk = item?.perk ?? null;
  return (
    <div
      className={`${glass.glass} ${styles.coupon} ${receipt.receipt === "received" ? styles.used : ""}`}
    >
      <div className={styles.head}>
        <ShopWindow kind={kind} lit={item !== undefined} size="coupon" labelled={false} />
        <div>
          <b>{perk ?? name}</b>
          {perk ? name : item ? `마지막 주문은 ${clockLabel(item.last_order)}이에요` : null}
          {perk && item?.dalbit_voucher ? <span className={styles.gift}>상품권</span> : null}
        </div>
      </div>
      {perk ? (
        <div className={styles.tear}>
          <PerkTear receipt={receipt} receivedAt={props.now} />
        </div>
      ) : null}
    </div>
  );
}
