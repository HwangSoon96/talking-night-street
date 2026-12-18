"use client";

import Link from "next/link";
import type { Envelope, Guide, Linked } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import {
  AlleySays,
  clockLabel,
  MyWords,
  PhoneScreen,
  Small,
  skyTimeOf,
  SpeakPill,
  StaleNotice,
} from "@/app/_shared/ui";
import { TicketCard } from "./TicketCard";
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
  const again = !linked.counted;
  const sub = again
    ? `밤 ${clockLabel(now)}에 한 번 적었어요. 두 번 세지 않아요.`
    : item
      ? `마지막 주문은 ${clockLabel(item.last_order)}이에요.`
      : undefined;
  return (
    <PhoneScreen
      time={skyTimeOf(now)}
      weather="sun"
      now={now}
      label="도착 확인"
      entrance="here"
      actions={<SpeakPill resetKey="arrived" />}
      lead={
        <>
          <MyWords>{again ? "한 번 더 찍었어요" : "도착했어요"}</MyWords>
          <AlleySays
            mark
            title={again ? "이미 확인됐어요" : "잘 오셨어요"}
            sub={sub}
            focusOnChange
          />
        </>
      }
    >
      <StaleNotice failing={stale} at={now} />
      <TicketCard shopId={shopId} item={item} spaceId={spaceId} epoch={guide.epoch} now={now} />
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
    </PhoneScreen>
  );
}
