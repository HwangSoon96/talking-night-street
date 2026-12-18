import type { Owner } from "@/app/_shared/api/types";
import { AlleySays, Button, ButtonRow, Icon } from "@/app/_shared/ui";
import styles from "./PledgeFlow.module.css";

const DEFAULT_SOURCE = "서울 열린데이터";

function monthDay(isoDate: string): string {
  const [, month, day] = isoDate.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

function modeLabel(mode: string): string {
  return mode === "snapshot" ? "저장된 자료" : mode;
}

function ratioLabel(ratio: number | null): string {
  return ratio === null ? "자료 없음" : `평소의 ${ratio}배`;
}

export function BriefingBody({
  briefing,
  candidate,
}: {
  briefing: string;
  candidate: Owner["candidate"];
}) {
  return (
    <>
      <AlleySays title={"이번 금요일,\n함께 열어 볼까요?"} sub={briefing} mark />
      <details className={styles.why}>
        <summary>
          왜 이번 금요일이에요?
          <Icon name="펼침" />
        </summary>
        <dl className={styles.whyRows}>
          <div>
            <dt>금요일 밤 지하철 승차</dt>
            <dd>{ratioLabel(candidate.ratio)}</dd>
          </div>
        </dl>
        <p>화양동, 밤 9시부터 자정까지예요. 우리 골목에 오실지는 따로 봐야 해요.</p>
        <p>
          {candidate.source ?? DEFAULT_SOURCE} · {monthDay(candidate.as_of)} 기준 ·{" "}
          {modeLabel(candidate.mode)}
        </p>
      </details>
    </>
  );
}

export function BriefingDock({ onAccept, onRest }: { onAccept: () => void; onRest: () => void }) {
  return (
    <ButtonRow weights="wide-last">
      <Button onClick={onRest}>쉴게요</Button>
      <Button variant="main" onClick={onAccept}>
        네, 계산해 주세요
      </Button>
    </ButtonRow>
  );
}
