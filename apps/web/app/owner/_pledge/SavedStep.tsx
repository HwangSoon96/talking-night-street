import { AlleySays, Button, Facts, GlassCard, clockLabel, wonLabel } from "@/app/_shared/ui";
import type { Estimate } from "@/app/_shared/api/types";
import { perkOf, type PledgeFormValues } from "./pledgeForm";
import styles from "./PledgeFlow.module.css";

function factRows(values: PledgeFormValues, estimate: Estimate | null): [string, string][] {
  const staff = values.staff === 0 ? "없음" : `${values.staff}명`;
  const rows: [string, string][] = [
    ["여는 조건", `${values.need}집 이상`],
    ["마지막 주문", clockLabel(values.lastOrder)],
    ["더 일할 직원", staff],
    ["그 밤 혜택", perkOf(values) ?? "없음"],
  ];
  return estimate ? [...rows, ["더 파셔야 할 금액", wonLabel(estimate.target)]] : rows;
}

export function SavedBody({
  values,
  estimate,
}: {
  values: PledgeFormValues;
  estimate: Estimate | null;
}) {
  return (
    <>
      <AlleySays title={"이 조건으로\n열기로 했어요"} mark />
      <GlassCard>
        <p role="status" className={styles.savedLine}>
          저장했어요. 수요일 밤 9시에 알려 드릴게요
        </p>
        <p className={styles.small}>저장은 예약이 아니에요. 수요일 밤 9시 전에는 바꿀 수 있어요.</p>
      </GlassCard>
      <Facts rows={factRows(values, estimate)} />
    </>
  );
}

export function SavedDock({ onRevise }: { onRevise: () => void }) {
  return (
    <Button variant="main" onClick={onRevise}>
      조건 바꾸기
    </Button>
  );
}
