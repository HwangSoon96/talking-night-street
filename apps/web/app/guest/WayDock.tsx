"use client";

import * as m from "motion/react-m";
import type { Item } from "@/app/_shared/api/types";
import { routeMeters, walkLink } from "@/app/_shared/map/walk-link";
import { AlleySays, Button, ButtonRow, clockLabel, josa, ShopWindow } from "@/app/_shared/ui";
import { arrivalClock } from "./arrival";
import { PICK_LAYOUT_ID, SHOP_UNAVAILABLE_COPY } from "./copy";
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
  onBack: () => void;
  onRoute: () => void;
  onRetryRoute: () => void;
}) {
  return (
    <div className={styles.routeCard}>
      <div className={styles.hd}>
        <m.span layoutId={PICK_LAYOUT_ID}>
          <ShopWindow kind={item.kind} lit size="m" />
        </m.span>
        <AlleySays
          title={reopenedText ?? `${josa(item.name, "으로", "로")} 안내할게요`}
          sub={`마지막 주문은 ${clockLabel(item.last_order)}이에요`}
          focusOnChange
        />
      </div>
      <Tiles
        walkMin={walkMin}
        meters={routeMeters(from, item.id)}
        arrival={arrivalClock(now, walkMin)}
      />
      {item.perk ? (
        <p>
          도착하시면 {josa(item.perk, "을", "를")} 드려요.
          {item.dalbit_voucher ? " 달빛상품권도 쓸 수 있어요." : ""}
        </p>
      ) : null}
      <p className={styles.small}>
        가게와 길은 시연용 가상 자료예요. 길 찾기는 카카오맵 도보 길로 열려요.
      </p>
      {routeClosed ? (
        <p role="alert" className={styles.small}>
          {SHOP_UNAVAILABLE_COPY.title}
        </p>
      ) : null}
      {routeFailed ? (
        <p role="alert" className={styles.small}>
          길 안내를 기록하지 못했어요.{" "}
          <button type="button" className={styles.inlineAction} onClick={onRetryRoute}>
            다시 보내기
          </button>
        </p>
      ) : null}
      <ButtonRow weights="wide-last">
        <Button onClick={onBack}>다른 집</Button>
        {routeClosed ? (
          <Button variant="main" disabled>
            길 찾기
          </Button>
        ) : (
          <a
            className={styles.linkButton}
            href={walkLink(from, item.id)}
            target="_blank"
            rel="noopener"
            onClick={onRoute}
          >
            길 찾기
          </a>
        )}
      </ButtonRow>
    </div>
  );
}
