"use client";

import { useState, type ReactNode } from "react";
import type { ApiError } from "@/app/_shared/api/client";
import { useRecordSales } from "@/app/_shared/api/mutations";
import { useNightSummary } from "@/app/_shared/api/queries";
import type { Outcome, Owner, ShopSummary } from "@/app/_shared/api/types";
import { AlleySays, Button, Facts, Notice, RetryNotice, clockLabel } from "@/app/_shared/ui";
import { nightOf } from "./clock";
import { OwnerFrame } from "./OwnerFrame";
import styles from "./owner.module.css";

type SalesRange = { label: string; low: number; high: number };

const RANGES: SalesRange[] = [
  { label: "없었어요", low: 0, high: 0 },
  { label: "3만 원 미만", low: 1, high: 29999 },
  { label: "3만~7만 원", low: 30000, high: 69999 },
  { label: "7만~15만 원", low: 70000, high: 149999 },
  { label: "15만 원 이상", low: 150000, high: 1_000_000_000 },
];

const OUTCOME_TITLES: Record<Outcome["outcome"], string> = {
  below: "더 연 비용에는 못 미쳤어요",
  above: "어젯밤 더 연 시간은 손해가 아니에요",
  uncertain: "비용을 채웠는지는 아직 알 수 없어요",
};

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
        ["우리 가게로 길 찾기", `${data.routes}팀`],
        ["우리 가게에 도착", `${data.arrivals}팀`],
      ]}
    />
  );
}

export function OwnerFinished({
  owner,
  now,
  actions,
  failing,
}: {
  owner: Owner;
  now: string;
  actions: ReactNode;
  failing: boolean;
}) {
  const sales = useRecordSales();
  const [picked, setPicked] = useState<SalesRange | null>(null);
  const outcome = sales.data?.data.outcome;

  function pick(range: SalesRange) {
    setPicked(range);
    sales.mutate({ low: range.low, high: range.high });
  }

  return (
    <OwnerFrame
      owner={owner}
      now={now}
      actions={actions}
      failing={failing}
      contentKey={outcome ?? "ask"}
    >
      {outcome ? (
        <>
          <AlleySays
            title={OUTCOME_TITLES[outcome]}
            sub="이 내용은 사장님만 볼 수 있어요."
            focusOnChange
          />
          <Counts now={now} />
          {owner.briefing ? <Notice title="다음 밤에 알아 둘 것" body={owner.briefing} /> : null}
        </>
      ) : (
        <>
          <AlleySays
            title={`어젯밤 ${clockLabel(owner.cost.close)} 이후에 얼마나 파셨어요?`}
            sub="사장님만 볼 수 있어요."
            focusOnChange
          />
          <ul className={styles.rangeList}>
            {RANGES.map((range) => (
              <li key={range.label}>
                <Button
                  pending={sales.isPending && picked === range}
                  pendingLabel="보내는 중이에요"
                  disabled={sales.isPending}
                  onClick={() => pick(range)}
                >
                  {range.label}
                </Button>
              </li>
            ))}
          </ul>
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
