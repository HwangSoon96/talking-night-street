"use client";

import * as m from "motion/react-m";
import { routeMeters } from "@/app/_shared/map/walk-link";
import { AlleySays, Button, ButtonRow, josa, RetryNotice, ShopWindow } from "@/app/_shared/ui";
import { arrivalClock } from "./arrival";
import { PICK_LAYOUT_ID, REASON_WORDS, shopNameOf } from "./copy";
import { describeGoneCard, type Alternative } from "./goneCard";
import { Tiles } from "./Tiles";
import styles from "./guest.module.css";

export function GoneDock({
  shopId,
  goneKind,
  reason,
  alternative,
  othersOpen,
  dismissed,
  from,
  now,
  walkMin,
  dismissing,
  showing,
  dismissFailed,
  showFailed,
  onBack,
  onKeepWaiting,
  onShow,
}: {
  shopId: string;
  goneKind: string;
  reason: string | undefined;
  alternative: Alternative | undefined;
  othersOpen: boolean;
  dismissed: boolean;
  from: string;
  now: string;
  walkMin: number;
  dismissing: boolean;
  showing: boolean;
  dismissFailed: boolean;
  showFailed: boolean;
  onBack: () => void;
  onKeepWaiting: () => void;
  onShow: () => void;
}) {
  const goneName = shopNameOf(shopId);
  const mark = (
    <m.span layoutId={PICK_LAYOUT_ID}>
      <ShopWindow kind={goneKind} lit={false} size="m" />
    </m.span>
  );

  if (!alternative) {
    const reasonWord = reason ? REASON_WORDS[reason] : undefined;
    return (
      <div className={styles.routeCard}>
        <div className={styles.hd}>
          {mark}
          <AlleySays
            title={`${josa(goneName, "이", "가")} 지금 손님을 못 받아요`}
            sub={reasonWord ? `${josa(goneName, "이", "가")} ${reasonWord}.` : undefined}
            focusOnChange
          />
        </div>
        <ButtonRow weights="wide-last">
          <Button onClick={onBack}>다른 집</Button>
          <Button variant="main" disabled>
            길 찾기
          </Button>
        </ButtonRow>
      </div>
    );
  }

  const card = describeGoneCard({ goneName, reason, alternative, dismissed, othersOpen });
  return (
    <div className={styles.routeCard}>
      <div className={styles.hd}>
        {mark}
        <AlleySays title={card.title} sub={card.sub} focusOnChange />
      </div>
      {card.suggested && !dismissed ? (
        <Tiles
          walkMin={walkMin}
          meters={routeMeters(from, card.suggested.id)}
          arrival={arrivalClock(now, walkMin)}
        />
      ) : null}
      {showFailed ? (
        <RetryNotice message="다른 집을 불러오지 못했어요" pending={showing} onRetry={onShow} />
      ) : null}
      {dismissFailed ? (
        <RetryNotice
          message="괜찮다는 말을 전하지 못했어요"
          pending={dismissing}
          onRetry={onKeepWaiting}
        />
      ) : null}
      <ButtonRow weights="wide-last">
        {dismissed ? (
          <Button disabled>{card.closedLabel}</Button>
        ) : (
          <Button pending={dismissing} pendingLabel="전하는 중이에요" onClick={onKeepWaiting}>
            괜찮아요
          </Button>
        )}
        {card.showLabel ? (
          <Button
            variant="main"
            pending={showing}
            pendingLabel="불러오는 중이에요"
            onClick={onShow}
          >
            {card.showLabel}
          </Button>
        ) : null}
      </ButtonRow>
    </div>
  );
}
