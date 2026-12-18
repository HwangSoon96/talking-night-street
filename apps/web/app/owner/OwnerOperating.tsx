"use client";

import { useState, type ReactNode } from "react";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Owner, ShopSummary } from "@/app/_shared/api/types";
import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import {
  AlleySays,
  Button,
  ButtonRow,
  GlassCard,
  Notice,
  QrCode,
  SignBoard,
  clockLabel,
} from "@/app/_shared/ui";
import { minutesUntilLastOrder, nightOf } from "./clock";
import { OwnerFrame } from "./OwnerFrame";
import { StateButton } from "./StateButton";
import { CHOICES, useOwnerConfirm } from "./useOwnerConfirm";
import type { ShopStateChange } from "./useShopStateChange";
import styles from "./owner.module.css";

const RULER_TICKS = 6;
const MINUTES_PER_TICK = 10;

function Ruler({ minutesLeft }: { minutesLeft: number }) {
  const lit = Math.min(RULER_TICKS, Math.ceil(minutesLeft / MINUTES_PER_TICK));
  return (
    <div className={styles.ruler} aria-hidden="true">
      {Array.from({ length: RULER_TICKS }, (_, index) => (
        <i key={index} className={`${styles.tick} ${index < lit ? styles.tickOn : ""}`} />
      ))}
    </div>
  );
}

function ArrivalCounts({ now }: { now: string }) {
  const summary = useNightSummary<ShopSummary>("owner", nightOf(now));
  const data = summary.data?.data;
  return data ? `길 찾기 ${data.routes}팀, 도착 ${data.arrivals}팀` : "길 찾기 확인하는 중이에요";
}

function GuestQr({ owner, onClose }: { owner: Owner; onClose: () => void }) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  if (!spaceId || !invite) return null;
  const value = joinUrl({ path: "/guest", spaceId, invite, params: { from: owner.shop.id } });
  return (
    <>
      <AlleySays
        title="손님에게 이 QR을 보여 주세요"
        sub="휴대폰 카메라로 찍어 주세요."
        focusOnChange
      />
      <QrCode value={value} label={`${owner.shop.name} 안내 QR`} />
      <Button variant="main" onClick={onClose}>
        닫기
      </Button>
    </>
  );
}

function Unknown() {
  return (
    <>
      <AlleySays title="문을 여셨나요?" focusOnChange />
      <SignBoard title="우리 간판" value="열기 전" lit={false} foot="손님에게 보이지 않아요" />
    </>
  );
}

function Open({
  owner,
  now,
  blocked,
  askClose,
}: {
  owner: Owner;
  now: string;
  blocked: boolean;
  askClose: () => void;
}) {
  const minutesLeft = minutesUntilLastOrder(now, owner.shop.last_order);
  return (
    <>
      <AlleySays
        title="손님 받는 중"
        sub={`우리 집 마지막 주문은 ${clockLabel(owner.shop.last_order)}이에요.`}
        focusOnChange
      />
      {owner.stopped ? (
        <Notice
          title="새 손님 안내를 멈췄어요"
          body="이웃 주민의 요청이 있었어요. 지금 계신 손님은 그대로 받으시면 돼요."
        />
      ) : null}
      <SignBoard
        title="마지막 주문까지"
        value={`${minutesLeft}분`}
        lit
        foot={<ArrivalCounts now={now} />}
      />
      <Ruler minutesLeft={minutesLeft} />
      <div className={styles.quietRow}>
        <Button variant="quiet" disabled={blocked} onClick={askClose}>
          오늘은 일찍 닫을게요
        </Button>
      </div>
    </>
  );
}

function Unavailable({
  owner,
  change,
  askClose,
  showQr,
}: {
  owner: Owner;
  change: ShopStateChange;
  askClose: () => void;
  showQr: () => void;
}) {
  return (
    <>
      <AlleySays title="간판을 껐어요" sub="돌아가시는 손님께 QR을 보여 주세요." focusOnChange />
      <SignBoard
        title="우리 간판"
        value={owner.shop.state === "full" ? "만석" : "재료 떨어짐"}
        lit={false}
        foot="손님에게 보이지 않아요"
      />
      <div className={styles.stack}>
        <Button variant="main" onClick={showQr}>
          손님에게 QR 보여 주기
        </Button>
        <StateButton target="open" change={change}>
          다시 손님 받기
        </StateButton>
        <Button variant="quiet" disabled={change.blocked} onClick={askClose}>
          오늘은 그만 받을게요
        </Button>
      </div>
    </>
  );
}

function Closed() {
  return (
    <>
      <AlleySays title="오늘도 고생 많으셨어요" sub="결과는 내일 낮에 봐요." focusOnChange />
      <GlassCard>
        <b>간판을 껐어요</b>손님 화면에서 우리 간판이 꺼졌어요.
      </GlassCard>
    </>
  );
}

function Cancelled() {
  return (
    <>
      <AlleySays title="오늘은 쉬세요" focusOnChange />
      <GlassCard>
        <b>쉰다고 알렸어요</b>손님 화면에는 우리 가게가 나오지 않아요.
      </GlassCard>
    </>
  );
}

function dockFor(
  state: Owner["shop"]["state"],
  change: ShopStateChange,
  askCannotOpen: () => void,
) {
  if (state === "unknown") {
    return (
      <ButtonRow>
        <StateButton target="open" change={change} variant="main">
          열었어요
        </StateButton>
        <Button disabled={change.blocked} onClick={askCannotOpen}>
          오늘은 못 열어요
        </Button>
      </ButtonRow>
    );
  }
  if (state === "open") {
    return (
      <ButtonRow>
        <StateButton target="full" change={change} variant="main">
          만석이에요
        </StateButton>
        <StateButton target="soldout" change={change}>
          재료 떨어졌어요
        </StateButton>
      </ButtonRow>
    );
  }
  return undefined;
}

export function OwnerOperating({
  owner,
  now,
  actions,
  change,
  failing,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  change: ShopStateChange;
  failing: boolean;
}) {
  const confirm = useOwnerConfirm(change);
  const [showingQr, setShowingQr] = useState(false);
  const state = owner.shop.state;
  const unavailable = state === "full" || state === "soldout";
  const askClose = () => confirm.ask(CHOICES.closeEarly);
  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      dock={
        showingQr && unavailable
          ? undefined
          : dockFor(state, change, () => confirm.ask(CHOICES.cannotOpen))
      }
      change={change}
      failing={failing}
      contentKey={`op-${state}-${showingQr}`}
    >
      {state === "unknown" ? <Unknown /> : null}
      {state === "open" ? (
        <Open owner={owner} now={now} blocked={change.blocked} askClose={askClose} />
      ) : null}
      {unavailable && showingQr ? (
        <GuestQr owner={owner} onClose={() => setShowingQr(false)} />
      ) : null}
      {unavailable && !showingQr ? (
        <Unavailable
          owner={owner}
          change={change}
          askClose={askClose}
          showQr={() => setShowingQr(true)}
        />
      ) : null}
      {state === "closed" ? <Closed /> : null}
      {state === "cancelled" ? <Cancelled /> : null}
      {confirm.sheet}
    </OwnerFrame>
  );
}
