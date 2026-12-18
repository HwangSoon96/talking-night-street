"use client";

import Link from "next/link";
import type { Envelope, Guide, Linked } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import {
  AlleySays,
  Button,
  clockLabel,
  cueMark,
  josa,
  MyWords,
  PhoneScreen,
  Small,
  skyTimeOf,
  SpeakPill,
  StaleNotice,
} from "@/app/_shared/ui";
import { PerkPass, ShopCard } from "./TicketCard";
import { useTicketReceipt } from "./useTicketReceipt";
import styles from "./ArrivalScreen.module.css";

export function ArrivalResult(props: {
  shopId: string;
  linked: Linked;
  guide: Envelope<Guide>;
  stale: boolean;
}) {
  const { shopId, linked, guide, stale } = props;
  const spaceId = useSession((state) => state.spaceId) ?? "";
  const { now } = guide;
  const item = guide.data.items.find((row) => row.id === shopId);
  const { receipt, receive } = useTicketReceipt({ spaceId, epoch: guide.epoch, shopId });
  const perk = item?.perk ?? null;
  const again = !linked.counted;
  const frame = {
    time: skyTimeOf(now),
    weather: "sun",
    now,
    label: "도착 확인",
    entrance: "here",
  } as const;
  const footer = (
    <>
      <Small>
        {linked.attributed_from
          ? "한 팀이 왔다고만 남겨요."
          : "어느 안내를 보고 오셨는지는 모른다고 적어요."}
        <br />
        예약이나 결제가 아니에요.
      </Small>
      <Link className={styles.more} href={`/guest?from=${shopId}`}>
        골목 다른 집 보기
      </Link>
    </>
  );

  if (receipt) {
    return (
      <PhoneScreen
        {...frame}
        contentKey="received"
        actions={<SpeakPill resetKey="received" />}
        lead={
          <AlleySays
            mark
            title={`${josa(receipt.perk, "을", "를")} 받았어요`}
            sub={`밤 ${clockLabel(receipt.at)}에 사장님이 확인했어요.`}
            focusOnChange
          />
        }
      >
        <StaleNotice failing={stale} at={now} />
        <ShopCard shopId={shopId} item={item} />
        {footer}
      </PhoneScreen>
    );
  }

  const lead = (
    <AlleySays
      mark
      title={again ? "이미 확인됐어요" : "잘 오셨어요"}
      sub={
        again
          ? `밤 ${clockLabel(now)}에 한 번 적었어요. 두 번 세지 않아요.`
          : item
            ? `마지막 주문은 ${clockLabel(item.last_order)}이에요.`
            : undefined
      }
      focusOnChange
    />
  );

  if (perk) {
    return (
      <PhoneScreen
        {...frame}
        contentKey="perk"
        fill
        actions={<SpeakPill resetKey="arrived" />}
        lead={lead}
        dock={
          <>
            <p className={styles.handover}>사장님께 이 화면을 보여 주세요</p>
            <Button
              {...cueMark("receive")}
              variant="main"
              onClick={() => receive({ perk, at: now })}
            >
              드렸어요
            </Button>
          </>
        }
      >
        <StaleNotice failing={stale} at={now} />
        <PerkPass shopId={shopId} item={item} perk={perk} />
        {footer}
      </PhoneScreen>
    );
  }

  return (
    <PhoneScreen
      {...frame}
      contentKey="arrived"
      actions={<SpeakPill resetKey="arrived" />}
      lead={
        <>
          <MyWords>{again ? "한 번 더 찍었어요" : "도착했어요"}</MyWords>
          {lead}
        </>
      }
    >
      <StaleNotice failing={stale} at={now} />
      <ShopCard shopId={shopId} item={item} />
      {footer}
    </PhoneScreen>
  );
}
