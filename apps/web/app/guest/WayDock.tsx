"use client";

import type { MouseEvent } from "react";
import type { Item } from "@/app/_shared/api/types";
import { routeMeters, walkLink } from "@/app/_shared/map/walk-link";
import { openedByConsole } from "@/app/_shared/map/walkWindow";
import {
  AlleySays,
  Button,
  ButtonLink,
  ButtonRow,
  clockLabel,
  cueMark,
  josa,
  ShopMark,
} from "@/app/_shared/ui";
import { arrivalClock } from "./arrival";
import { SHOP_UNAVAILABLE_COPY } from "./copy";
import { Tiles } from "./Tiles";
import styles from "./guest.module.css";

export function WayDock({
  item,
  from,
  now,
  walkMin,
  reopenedText,
  routeFailed,
  routeClosed,
  routed,
  onBack,
  onRoute,
  onRetryRoute,
}: {
  item: Item;
  from: string;
  now: string;
  walkMin: number;
  reopenedText: string | null;
  routeFailed: boolean;
  routeClosed: boolean;
  routed: boolean;
  onBack: () => void;
  onRoute: () => void;
  onRetryRoute: () => void;
}) {
  const href = walkLink(from, item.id);
  const startWalking = (event: MouseEvent) => {
    const opensBehind = event.metaKey || event.ctrlKey;
    if (!opensBehind && openedByConsole({ href, shopId: item.id })) event.preventDefault();
    onRoute();
  };
  return (
    <div className={styles.routeCard}>
      <div className={styles.hd}>
        <ShopMark shopId={item.id} kind={item.kind} lit />
        <div className={styles.says}>
          <AlleySays
            title={reopenedText ?? `${josa(item.name, "으로", "로")} 안내할게요`}
            sub={`마지막 주문은 ${clockLabel(item.last_order)}이에요`}
            focusOnChange
          />
        </div>
      </div>
      <Tiles
        walkMin={walkMin}
        meters={routeMeters(from, item.id)}
        arrival={arrivalClock(now, walkMin)}
      />
      {item.perk ? (
        <p data-speak>
          가게 계산대의 QR을 찍으면 {josa(item.perk, "을", "를")} 드려요.
          {item.dalbit_voucher ? " 달빛상품권도 쓸 수 있어요." : ""}
        </p>
      ) : null}
      <p>가게와 길은 시연용 가상 자료예요. 길 찾기는 카카오맵 도보 길로 열려요.</p>
      {routeClosed ? <p role="alert">{SHOP_UNAVAILABLE_COPY.title}</p> : null}
      {routeFailed ? (
        <p role="alert">
          길 안내를 기록하지 못했어요.{" "}
          <button type="button" className={styles.inlineAction} onClick={onRetryRoute}>
            다시 보내기
          </button>
        </p>
      ) : null}
      <div className={styles.actions}>
        <ButtonRow weights="wide-last">
          <Button onClick={onBack}>다른 집</Button>
          {routeClosed ? (
            <Button variant="main" disabled>
              길 찾기
            </Button>
          ) : (
            <ButtonLink
              {...cueMark(routed ? "routed" : "route")}
              href={href}
              target="_blank"
              rel="noopener"
              onClick={startWalking}
            >
              길 찾기
            </ButtonLink>
          )}
        </ButtonRow>
      </div>
    </div>
  );
}
