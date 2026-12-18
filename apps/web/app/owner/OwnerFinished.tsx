"use client";

import { useState, type ReactNode } from "react";
import type { ApiError } from "@/app/_shared/api/client";
import { useRecordSales } from "@/app/_shared/api/mutations";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Outcome, Owner, ShopSummary } from "@/app/_shared/api/types";
import {
  AlleySays,
  Button,
  ChoiceRow,
  Facts,
  Notice,
  OPEN_ENDED_WON,
  RangeBar,
  RetryNotice,
  ShopList,
  SignBoard,
  clockLabel,
  wonLabel,
  type Entrance,
} from "@/app/_shared/ui";
import { nightOf } from "./clock";
import { OwnerFrame } from "./OwnerFrame";
import { RECORDED_SALES_MARK } from "./recordedSalesMark";

type SalesRange = { label: string; low: number; high: number };

const RANGES: SalesRange[] = [
  { label: "없었어요", low: 0, high: 0 },
  { label: "3만 원 미만", low: 1, high: 29999 },
  { label: "3만~7만 원", low: 30000, high: 69999 },
  { label: "7만~15만 원", low: 70000, high: 149999 },
  { label: "15만 원 이상", low: 150000, high: OPEN_ENDED_WON },
];

const OUTCOME_TITLES: Record<Outcome["outcome"], string> = {
  below: "더 연 비용에는\n못 미쳤어요",
  above: "어젯밤 더 연 시간은\n손해가 아니에요",
  uncertain: "비용을 채웠는지는\n아직 알 수 없어요",
};

const NEXT_STEPS: Record<Outcome["outcome"], string> = {
  below: "직원 수나 닫는 시간을 바꿔서 다시 계산해 보세요.",
  above: "이번과 같은 조건으로 먼저 계산해 보세요.",
  uncertain: "한 번 더 열면 금액을 또 적어 보고 정하세요.",
};

const RANGE_FULL_WON = 150000;

const percentOf = (won: number) => Math.min(100, (won / RANGE_FULL_WON) * 100);

function salesFailureMessage(error: ApiError): string {
  return error.code === "NETWORK"
    ? "인터넷이 끊겨 아직 전해지지 않았어요"
    : "저장하지 못했어요. 다시 보내 주세요";
}

function Counts({ now }: { now: string }) {
  const summary = useNightSummary<ShopSummary>("owner", nightOf(now));
  const data = summary.data?.data;
  if (!data) return null;
  return (
    <Facts
      rows={[
        ["길 찾기를 누른 휴대폰", `${data.routes}대`],
        ["가게 QR을 찍은 휴대폰", `${data.arrivals}대`],
      ]}
    />
  );
}

export function OwnerFinished({
  owner,
  now,
  actions,
  failing,
  entrance,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  failing: boolean;
  entrance: Entrance;
}) {
  const sales = useRecordSales();
  const [picked, setPicked] = useState<SalesRange | null>(null);
  const [later, setLater] = useState(false);
  const outcome = sales.data?.data.outcome;
  const editing = () => {
    sales.reset();
    setPicked(null);
    setLater(false);
  };

  function pick(range: SalesRange) {
    setPicked(range);
    sales.mutate({ low: range.low, high: range.high });
  }

  const target = owner.history.find((entry) => entry.night === nightOf(now))?.target;

  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      entrance={entrance}
      dock={
        outcome ? (
          <Button {...RECORDED_SALES_MARK} onClick={editing}>
            고치기
          </Button>
        ) : later ? (
          <Button onClick={editing}>금액 적기</Button>
        ) : (
          <Button onClick={() => setLater(true)}>나중에 적을게요</Button>
        )
      }
      lead={
        later && !outcome ? (
          <AlleySays
            title={"금액은 나중에\n적으셔도 돼요"}
            sub="골목을 보고 온 손님이에요."
            focusOnChange
          />
        ) : outcome ? (
          <AlleySays
            title={OUTCOME_TITLES[outcome]}
            sub={"이 금액은 사장님만 봐요.\n상인회에는 골목 합계만 보여요."}
            focusOnChange
          />
        ) : (
          <AlleySays
            title={`어젯밤 ${clockLabel(owner.cost.close)} 이후에\n얼마나 파셨어요?`}
            sub="사장님만 볼 수 있어요."
            focusOnChange
          />
        )
      }
      failing={failing}
      contentKey={outcome ?? (later ? "later" : "ask")}
    >
      {outcome ? (
        <>
          {picked ? (
            <SignBoard
              tone="plain"
              title="사장님이 적어 주신 금액"
              value={picked.label}
              lit={false}
              valueSize="amount"
              meter={
                target === undefined ? undefined : (
                  <RangeBar
                    low={percentOf(picked.low)}
                    high={percentOf(picked.high)}
                    at={percentOf(target)}
                    startLabel="0원"
                    endLabel="15만 원"
                  />
                )
              }
              foot={
                target === undefined
                  ? undefined
                  : target === 0
                    ? "직원을 더 쓰지 않으셨어요"
                    : `재료비와 인건비는 ${wonLabel(target)}이었어요`
              }
            />
          ) : null}
          <Counts now={now} />
          <Notice title="다음에 여실 때는" body={NEXT_STEPS[outcome]} />
          {owner.briefing ? <Notice title="다음 밤에 알아 둘 것" body={owner.briefing} /> : null}
        </>
      ) : later ? (
        <Counts now={now} />
      ) : (
        <>
          <ShopList>
            {RANGES.map((range) => (
              <ChoiceRow
                key={range.label}
                onSelect={() => {
                  if (!sales.isPending) pick(range);
                }}
              >
                {sales.isPending && picked === range ? "보내는 중이에요" : range.label}
              </ChoiceRow>
            ))}
          </ShopList>
          {sales.isError && picked ? (
            <RetryNotice
              message={salesFailureMessage(sales.error)}
              pending={sales.isPending}
              onRetry={() => pick(picked)}
            />
          ) : null}
        </>
      )}
    </OwnerFrame>
  );
}
