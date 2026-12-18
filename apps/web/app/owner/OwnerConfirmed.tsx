"use client";

import { useState, type ReactNode } from "react";
import type { Owner } from "@/app/_shared/api/types";
import {
  AlleySays,
  Button,
  ButtonRow,
  cueMark,
  Facts,
  GlassCard,
  ShopLane,
  SignBoard,
  Small,
  lastOrderLabel,
  clockLabel,
  type Entrance,
  type FactRow,
} from "@/app/_shared/ui";
import { START_OVER_LABEL, askShowToStartOver, isInsideShow } from "@/app/_shared/startOverRequest";
import { dateOf, isFridayNight } from "./clock";
import { DECIDED_NIGHT_MARK } from "./decidedNightMark";
import { confirmedLane } from "./laneOf";
import { NightCalendar } from "./NightCalendar";
import { OwnerFrame } from "./OwnerFrame";
import { CHOICES, useOwnerConfirm } from "./useOwnerConfirm";
import type { ShopStateChange } from "./useShopStateChange";
import type { OwnerView } from "./resolveOwnerView";

const COUNT_WORDS: Record<number, string> = { 1: "한", 2: "두", 3: "세", 4: "네" };

type ConfirmedView = Extract<
  OwnerView,
  "confirmed-together" | "confirmed-short" | "confirmed-briefing" | "rain" | "resting"
>;

function togetherCount(owner: Owner): number {
  return owner.confirmed_ids?.length ?? 0;
}

function memberRows(owner: Owner): FactRow[] {
  const lane = confirmedLane(owner, false);
  const ordered = [...lane.filter((shop) => shop.mine), ...lane.filter((shop) => !shop.mine)];
  return ordered.map((shop) => [
    shop.mine ? "우리 가게" : shop.name,
    shop.mine ? lastOrderLabel(owner.shop.last_order) : "함께 열어요",
    shop.kind,
  ]);
}

function leadOf(view: ConfirmedView, owner: Owner, tonight: boolean, acknowledged: boolean) {
  const count = togetherCount(owner);
  const word = COUNT_WORDS[count] ?? String(count);
  if (view === "confirmed-together" && acknowledged) {
    return (
      <AlleySays
        title={"금요일 저녁에\n다시 만나요"}
        sub="그날은 이 화면이 문 여는 화면으로 바뀌어요. 그때까지 하실 일은 없어요."
        focusOnChange
      />
    );
  }
  if (view === "confirmed-together") {
    return tonight ? (
      <AlleySays
        title={`오늘 밤 ${word} 집이\n함께 열어요`}
        sub={`우리 집 마지막 주문은 ${clockLabel(owner.shop.last_order)}이에요.`}
        focusOnChange
      />
    ) : (
      <AlleySays
        title={`금요일 밤 ${word} 집이\n함께 열어요`}
        sub={`사장님의 약속, ${owner.shop.need}집 이상이 지켜졌어요.`}
        focusOnChange
      />
    );
  }
  if (view === "confirmed-short") {
    return owner.resting ? (
      <AlleySays title={"이번 금요일은\n평소대로 닫으세요"} focusOnChange />
    ) : (
      <AlleySays
        title={"이번 금요일은\n함께 열지 못해요"}
        sub="평소대로 닫으시면 돼요."
        focusOnChange
      />
    );
  }
  if (view === "confirmed-briefing")
    return <AlleySays title="골목에서 알려 드려요" focusOnChange />;
  if (view === "resting") {
    return <AlleySays title={tonight ? "오늘은 쉬세요" : "금요일은 쉬세요"} focusOnChange />;
  }
  return <AlleySays title={"오늘 밤 비 예보가 있어요.\n그래도 여실까요?"} focusOnChange />;
}

function Together({
  owner,
  now,
  tonight,
  acknowledged,
  onAsk,
}: {
  owner: Owner;
  now: string;
  tonight: boolean;
  acknowledged: boolean;
  onAsk: (question: string) => void;
}) {
  const lane = confirmedLane(owner, false);
  const calendar = (
    <NightCalendar
      today={dateOf(now)}
      night={owner.night}
      candidateNights={owner.candidate_nights}
      onAsk={acknowledged ? onAsk : undefined}
    />
  );
  if (acknowledged) {
    return (
      <>
        {calendar}
        <GlassCard>
          <b>마지막 주문은 {clockLabel(owner.shop.last_order)}이에요</b>그때까지 주문을 받으시면
          돼요.
        </GlassCard>
        <ShopLane shops={lane} />
      </>
    );
  }
  if (tonight) {
    return (
      <>
        <GlassCard>
          <b>문을 열면 눌러 주세요</b>누르셔야 손님 화면에 우리 간판이 켜져요.
        </GlassCard>
        <ShopLane shops={lane} />
      </>
    );
  }
  const spare = COUNT_WORDS[Math.max(0, togetherCount(owner) - 1)];
  return (
    <>
      {calendar}
      <Facts rows={memberRows(owner)} />
      {spare ? <Small>한 집이 못 열어도 {spare} 집이 남아요.</Small> : null}
    </>
  );
}

function Short({ owner }: { owner: Owner }) {
  if (owner.resting) {
    return (
      <GlassCard>
        <b>이번 주는 쉬기로 하셨어요</b>
        평소대로 닫으시면 돼요. 다음 금요일에 다시 여쭤볼게요.
      </GlassCard>
    );
  }
  const together = togetherCount(owner);
  const leftOutDespiteEnough = together >= owner.shop.need;
  if (leftOutDespiteEnough) {
    return (
      <GlassCard>
        <b>우리 가게는 이번 셈에서 빠졌어요</b>
        약속한 밤에 두 번 열지 못하셔서 이번에는 세지 않았어요.
      </GlassCard>
    );
  }
  return (
    <>
      <SignBoard
        who={owner.shop.name}
        kind={owner.shop.kind}
        lit={false}
        title="우리 가게 말고 필요한"
        value={owner.shop.need}
        unit="집이 안 모였어요"
        foot="그래서 약속은 없던 일이 됐어요."
      />
      <Facts
        rows={[
          ["사장님이 정한 조건", `${owner.shop.need}집 이상`],
          ["함께 열기로 정해진 집", `${together}집`],
        ]}
      />
      <Small>가게마다 정한 조건이 서로 맞아야 함께 열려요.</Small>
    </>
  );
}

function Resting() {
  return (
    <GlassCard>
      <b>쉰다고 알렸어요</b>손님 화면에는 우리 가게가 나오지 않아요.
    </GlassCard>
  );
}

function Rain({ owner }: { owner: Owner }) {
  return (
    <>
      <GlassCard>
        <b>편한 쪽으로 정해 주세요</b>
        손님이 줄지는 저희도 몰라요. 오후 5시까지 답이 없으면 약속대로 여는 것으로 볼게요.
      </GlassCard>
      <ShopLane shops={confirmedLane(owner, false)} />
    </>
  );
}

export function OwnerConfirmed({
  view,
  owner,
  now,
  actions,
  change,
  failing,
  entrance,
  onKeepOpen,
  onAsk,
}: {
  view: ConfirmedView;
  owner: Owner;
  now: string;
  actions: ReactNode;
  change: ShopStateChange;
  failing: boolean;
  entrance: Entrance;
  onKeepOpen: () => void;
  onAsk: (question: string) => void;
}) {
  const confirm = useOwnerConfirm(change);
  const [acknowledged, setAcknowledged] = useState(false);
  const tonight = isFridayNight(now) || owner.rainy === true;
  let dock: ReactNode;
  if (view === "rain") {
    dock = (
      <ButtonRow>
        <Button disabled={change.blocked} onClick={() => confirm.ask(CHOICES.restToday)}>
          오늘은 쉴게요
        </Button>
        <Button disabled={change.blocked} onClick={onKeepOpen}>
          네, 열게요
        </Button>
      </ButtonRow>
    );
  } else if (view === "confirmed-together") {
    const askCannotOpen = (
      <Button
        {...(acknowledged ? DECIDED_NIGHT_MARK : {})}
        disabled={change.blocked}
        onClick={() => confirm.ask(CHOICES.cannotOpen)}
      >
        {tonight ? "오늘은 못 열어요" : "저는 못 열게 됐어요"}
      </Button>
    );
    dock =
      tonight || acknowledged ? (
        askCannotOpen
      ) : (
        <>
          <Button {...cueMark("acknowledge")} variant="main" onClick={() => setAcknowledged(true)}>
            네, 알겠어요
          </Button>
          {askCannotOpen}
        </>
      );
  } else if (view === "confirmed-short" && isInsideShow()) {
    dock = (
      <Button variant="main" onClick={askShowToStartOver}>
        {START_OVER_LABEL}
      </Button>
    );
  }

  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      dock={dock}
      entrance={acknowledged && view === "confirmed-together" ? "page" : entrance}
      lead={leadOf(view, owner, tonight, acknowledged)}
      change={change}
      failing={failing}
      contentKey={acknowledged && view === "confirmed-together" ? "confirmed-ok" : view}
    >
      {view === "confirmed-together" ? (
        <Together
          owner={owner}
          now={now}
          tonight={tonight}
          acknowledged={acknowledged}
          onAsk={onAsk}
        />
      ) : null}
      {view === "confirmed-short" ? <Short owner={owner} /> : null}
      {view === "confirmed-briefing" ? <GlassCard>{owner.briefing}</GlassCard> : null}
      {view === "resting" ? <Resting /> : null}
      {view === "rain" ? <Rain owner={owner} /> : null}
      {confirm.sheet}
    </OwnerFrame>
  );
}
