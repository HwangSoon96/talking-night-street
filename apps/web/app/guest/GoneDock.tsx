"use client";

import { routeMeters } from "@/app/_shared/map/walk-link";
import {
  AlleyMark,
  AlleySays,
  Button,
  ButtonRow,
  cueMark,
  josa,
  RetryNotice,
  ShopMark,
} from "@/app/_shared/ui";
import { arrivalClock } from "./arrival";
import { REASON_WORDS, shopNameOf } from "./copy";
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
  showing,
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
  showing: boolean;
  showFailed: boolean;
  onBack: () => void;
  onKeepWaiting: () => void;
  onShow: () => void;
}) {
  const goneName = shopNameOf(shopId);
  const goneMark = (
    <div className={styles.goneMark}>
      <ShopMark shopId={shopId} kind={goneKind} lit={false} shared={false} />
    </div>
  );

  if (!alternative) {
    const reasonWord = reason ? REASON_WORDS[reason] : undefined;
    return (
      <div className={styles.routeCard}>
        <div className={styles.hd}>
          {goneMark}
          <div className={styles.says}>
            <AlleySays
              title={`${josa(goneName, "이", "가")} 지금 손님을 못 받아요`}
              sub={reasonWord ? `${josa(goneName, "이", "가")} ${reasonWord}.` : undefined}
              focusOnChange
            />
          </div>
        </div>
        <div className={styles.actions}>
          <ButtonRow weights="wide-last">
            <Button onClick={onBack}>다른 집</Button>
            <Button variant="main" disabled>
              길 찾기
            </Button>
          </ButtonRow>
        </div>
      </div>
    );
  }

  const card = describeGoneCard({ goneName, reason, alternative, dismissed, othersOpen });
  return (
    <div className={styles.routeCard}>
      <div className={styles.hd}>
        {dismissed ? goneMark : <AlleyMark size="sm" />}
        <div className={styles.says}>
          <AlleySays title={card.title} sub={card.sub} focusOnChange />
        </div>
      </div>
      {card.why ? (
        <p className={styles.why} data-speak>
          <b>추천한 이유</b> {card.why}
        </p>
      ) : null}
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
      <div className={styles.actions}>
        <ButtonRow weights="wide-last">
          {dismissed ? (
            <Button disabled>{card.closedLabel}</Button>
          ) : (
            <Button onClick={onKeepWaiting}>괜찮아요</Button>
          )}
          {card.showLabel ? (
            <Button
              {...cueMark("alternative")}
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
    </div>
  );
}
