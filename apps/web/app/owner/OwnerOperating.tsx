"use client";

import { useState, type ReactNode } from "react";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Entrance } from "@/app/_shared/ui";
import type { Owner, ShopSummary } from "@/app/_shared/api/types";
import { joinUrl } from "@/app/_shared/session/links";
import { useSession } from "@/app/_shared/session/store";
import {
  AlleySays,
  Button,
  ButtonRow,
  GlassCard,
  Notice,
  QrBox,
  QrCode,
  RunBar,
  ShopLane,
  SignBoard,
  clockLabel,
  type LaneShop,
} from "@/app/_shared/ui";
import { confirmedLane } from "./laneOf";
import { minutesUntilLastOrder, nightOf, runBarOf } from "./clock";
import { OwnerFrame } from "./OwnerFrame";
import { StateButton } from "./StateButton";
import { TurnedAwayStepper } from "./TurnedAwayStepper";
import { CHOICES, useOwnerConfirm } from "./useOwnerConfirm";
import type { ShopStateChange } from "./useShopStateChange";
import styles from "./owner.module.css";

const COUNT_WORDS: Record<number, string> = { 1: "한", 2: "두", 3: "세", 4: "네" };

function ArrivalCounts({ now }: { now: string }) {
  const summary = useNightSummary<ShopSummary>("owner", nightOf(now));
  const data = summary.data?.data;
  return data
    ? `길 찾기 휴대폰 ${data.routes}대, 가게 QR ${data.arrivals}대`
    : "길 찾기 확인하는 중이에요";
}

function useFromPrevious(value: number): number {
  const [track, setTrack] = useState({ current: value, previous: value });
  if (track.current !== value) setTrack({ current: value, previous: track.current });
  return track.previous;
}

function otherShops(owner: Owner): LaneShop[] {
  return confirmedLane(owner, true)
    .filter((shop) => shop.id !== owner.shop.id)
    .map((shop) => ({ ...shop, status: "" }));
}

function GuestQr({ owner }: { owner: Owner }) {
  const spaceId = useSession((state) => state.spaceId);
  const invite = useSession((state) => state.guestInvite);
  if (!spaceId || !invite) return null;
  const value = joinUrl({ path: "/guest", spaceId, invite, params: { from: owner.shop.id } });
  const others = otherShops(owner);
  return (
    <>
      <QrBox>
        <QrCode value={value} label={`${owner.shop.name} 안내 QR`} />
      </QrBox>
      <p className={styles.scanHint}>휴대폰 카메라로 찍어 주세요.</p>
      {others.length ? <ShopLane shops={others} columns={3} /> : null}
    </>
  );
}

function UnknownBoard() {
  return <SignBoard title="우리 간판" value="꺼짐" lit={false} foot="손님에게 보이지 않아요" />;
}

function OpenBoard({ owner, now }: { owner: Owner; now: string }) {
  const minutesLeft = minutesUntilLastOrder(now, owner.shop.last_order);
  const from = useFromPrevious(minutesLeft);
  const run = runBarOf(now, owner.shop.last_order);
  return (
    <SignBoard
      title="마지막 주문까지"
      value={minutesLeft}
      unit="분"
      from={from}
      lit
      meter={
        <RunBar
          progress={run.progress}
          ticks={run.ticks}
          startLabel="저녁 6시"
          endLabel={`밤 ${clockLabel(owner.shop.last_order)}`}
        />
      }
      foot={<ArrivalCounts now={now} />}
    />
  );
}

function UnavailableBoard({ owner }: { owner: Owner }) {
  return (
    <SignBoard
      title="우리 간판"
      value={owner.shop.state === "full" ? "만석" : "재료 떨어짐"}
      lit={false}
      foot="손님에게 보이지 않아요"
      extra={<TurnedAwayStepper />}
    />
  );
}

function QuietClose({
  label,
  blocked,
  onClick,
}: {
  label: string;
  blocked: boolean;
  onClick: () => void;
}) {
  return (
    <Button variant="quiet" disabled={blocked} onClick={onClick}>
      {label}
    </Button>
  );
}

function leadOf(
  owner: Owner,
  now: string,
  state: Owner["shop"]["state"],
  showingQr: boolean,
  late: boolean,
) {
  if (state === "unknown") {
    return (
      <>
        <AlleySays title="문을 여셨나요?" focusOnChange />
        <UnknownBoard />
      </>
    );
  }
  if (state === "open") {
    return (
      <>
        <AlleySays title="손님 받는 중" focusOnChange />
        {owner.stopped ? (
          <Notice
            title="새 손님 안내를 멈췄어요"
            body="이웃 주민의 요청이 있었어요. 지금 계신 손님은 그대로 받으시면 돼요."
          />
        ) : null}
        <OpenBoard owner={owner} now={now} />
      </>
    );
  }
  if (state === "full" || state === "soldout") {
    if (late && !showingQr) {
      return (
        <>
          <AlleySays title="아직 만석인가요?" sub="만석이 된 지 30분이 지났어요." focusOnChange />
          <UnavailableBoard owner={owner} />
        </>
      );
    }
    if (!showingQr) {
      return (
        <>
          <AlleySays
            title="간판을 껐어요"
            sub="돌아가시는 손님께 QR을 보여 주세요."
            focusOnChange
          />
          <UnavailableBoard owner={owner} />
        </>
      );
    }
    const word = COUNT_WORDS[otherShops(owner).length];
    return (
      <AlleySays
        title={word ? `이 골목에 ${word} 집이\n더 함께 열어요` : "손님에게 이 QR을\n보여 주세요"}
        focusOnChange
      />
    );
  }
  if (state === "closed") return <AlleySays title={"오늘도 고생\n많으셨어요"} focusOnChange />;
  if (state === "cancelled") return <AlleySays title="오늘은 쉬세요" focusOnChange />;
  return null;
}

function Closed() {
  return (
    <>
      <GlassCard>
        <b>결과는 내일 낮에 봐요</b>지금 적으실 것은 없어요.
      </GlassCard>
    </>
  );
}

function Cancelled() {
  return (
    <>
      <GlassCard>
        <b>쉰다고 알렸어요</b>손님 화면에는 우리 가게가 나오지 않아요.
      </GlassCard>
    </>
  );
}

function dockFor(
  state: Owner["shop"]["state"],
  change: ShopStateChange,
  showingQr: boolean,
  askCannotOpen: () => void,
  showQr: () => void,
  hideQr: () => void,
  late: boolean,
  stillFull: () => void,
) {
  if (state === "unknown") {
    return (
      <>
        <StateButton target="open" change={change} variant="main" cue="open">
          열었어요
        </StateButton>
        <Button disabled={change.blocked} onClick={askCannotOpen}>
          오늘은 못 열어요
        </Button>
      </>
    );
  }
  if (state === "open") {
    return (
      <ButtonRow>
        <StateButton target="full" change={change} variant="main" cue="full">
          만석이에요
        </StateButton>
        <StateButton target="soldout" change={change}>
          재료 떨어졌어요
        </StateButton>
      </ButtonRow>
    );
  }
  if (state === "full" || state === "soldout") {
    if (showingQr) return <Button onClick={hideQr}>닫기</Button>;
    if (late) {
      return (
        <>
          <Button variant="main" onClick={stillFull}>
            네, 아직 만석이에요
          </Button>
          <StateButton target="open" change={change}>
            다시 손님 받기
          </StateButton>
        </>
      );
    }
    return (
      <>
        <Button variant="main" onClick={showQr}>
          손님에게 QR 보여 주기
        </Button>
        <StateButton target="open" change={change}>
          다시 손님 받기
        </StateButton>
      </>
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
  entrance,
  showingQr,
  onShowQr,
  late,
  onStillFull,
  onHideQr,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  change: ShopStateChange;
  failing: boolean;
  entrance: Entrance;
  showingQr: boolean;
  onShowQr: () => void;
  onHideQr: () => void;
  late: boolean;
  onStillFull: () => void;
}) {
  const confirm = useOwnerConfirm(change);
  const state = owner.shop.state;
  const unavailable = state === "full" || state === "soldout";
  const qr = showingQr && unavailable;
  const askClose = () => confirm.ask(CHOICES.closeEarly);
  const isLate = late && state === "full";
  const lead = leadOf(owner, now, state, qr, isLate);
  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      dock={dockFor(
        state,
        change,
        qr,
        () => confirm.ask(CHOICES.cannotOpen),
        onShowQr,
        onHideQr,
        isLate,
        onStillFull,
      )}
      entrance={entrance}
      lead={lead}
      change={change}
      failing={failing}
      contentKey={`op-${state}-${qr}-${isLate}`}
    >
      {state === "open" ? (
        <QuietClose label="오늘은 일찍 닫을게요" blocked={change.blocked} onClick={askClose} />
      ) : null}
      {qr ? <GuestQr owner={owner} /> : null}
      {unavailable && !qr && !isLate ? (
        <QuietClose label="오늘은 그만 받을게요" blocked={change.blocked} onClick={askClose} />
      ) : null}
      {state === "closed" ? <Closed /> : null}
      {state === "cancelled" ? <Cancelled /> : null}
      {confirm.sheet}
    </OwnerFrame>
  );
}
