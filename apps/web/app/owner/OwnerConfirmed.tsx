"use client";

import type { ReactNode } from "react";
import type { Owner } from "@/app/_shared/api/types";
import { AlleySays, Button, ButtonRow, GlassCard, clockLabel } from "@/app/_shared/ui";
import { OwnerFrame } from "./OwnerFrame";
import { CHOICES, useOwnerConfirm } from "./useOwnerConfirm";
import type { ShopStateChange } from "./useShopStateChange";
import type { OwnerView } from "./resolveOwnerView";

const COUNT_WORDS: Record<number, string> = { 2: "두", 3: "세", 4: "네" };

type ConfirmedView = Extract<
  OwnerView,
  "confirmed-together" | "confirmed-short" | "confirmed-briefing" | "rain" | "resting"
>;

function Together({ owner }: { owner: Owner }) {
  const count = owner.confirmed_ids?.length ?? 0;
  const day = owner.rainy ? "오늘" : "금요일";
  return (
    <>
      <AlleySays
        title={`${day} 밤 ${COUNT_WORDS[count] ?? count} 집이 함께 열어요`}
        sub={`사장님의 약속, ${owner.shop.need}집 이상이 지켜졌어요.`}
        focusOnChange
      />
      <GlassCard>
        <b>마지막 주문은 {clockLabel(owner.shop.last_order)}이에요</b>그때까지 주문을 받으시면 돼요.
      </GlassCard>
    </>
  );
}

function Short({ owner }: { owner: Owner }) {
  return (
    <>
      <AlleySays title="이번 금요일은 평소대로 닫으세요" focusOnChange />
      <GlassCard>
        <b>함께 열 가게가 모자랐어요</b>
        사장님의 약속은 {owner.shop.need}집 이상이었어요. 약속은 없던 일이 됐어요.
      </GlassCard>
    </>
  );
}

function Briefing({ owner }: { owner: Owner }) {
  return (
    <>
      <AlleySays title="골목에서 알려 드려요" focusOnChange />
      <GlassCard>{owner.briefing}</GlassCard>
    </>
  );
}

function Resting() {
  return (
    <>
      <AlleySays title="오늘은 쉬세요" focusOnChange />
      <GlassCard>
        <b>쉰다고 알렸어요</b>손님 화면에는 우리 가게가 나오지 않아요.
      </GlassCard>
    </>
  );
}

function Rain() {
  return (
    <>
      <AlleySays title="오늘 밤 비 예보가 있어요. 그래도 여실까요?" focusOnChange />
      <GlassCard>
        <b>편한 쪽으로 정해 주세요</b>
        손님이 줄지는 저희도 몰라요. 오후 5시까지 답이 없으면 약속대로 여는 것으로 볼게요.
      </GlassCard>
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
  onKeepOpen,
}: {
  view: ConfirmedView;
  owner: Owner;
  now: string;
  actions: ReactNode;
  change: ShopStateChange;
  failing: boolean;
  onKeepOpen: () => void;
}) {
  const confirm = useOwnerConfirm(change);
  const dock =
    view === "rain" ? (
      <ButtonRow>
        <Button disabled={change.blocked} onClick={() => confirm.ask(CHOICES.restToday)}>
          오늘은 쉴게요
        </Button>
        <Button disabled={change.blocked} onClick={onKeepOpen}>
          네, 열게요
        </Button>
      </ButtonRow>
    ) : undefined;

  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      dock={dock}
      change={change}
      failing={failing}
      contentKey={view}
    >
      {view === "confirmed-together" ? <Together owner={owner} /> : null}
      {view === "confirmed-short" ? <Short owner={owner} /> : null}
      {view === "confirmed-briefing" ? <Briefing owner={owner} /> : null}
      {view === "resting" ? <Resting /> : null}
      {view === "rain" ? <Rain /> : null}
      {confirm.sheet}
    </OwnerFrame>
  );
}
