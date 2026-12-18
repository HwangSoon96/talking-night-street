import type { Owner } from "@/app/_shared/api/types";
import type { PledgeSuggestion } from "@/app/_shared/ask/AskAlley";
import { AlleySays, Button, ButtonRow, cueMark, GlassCard, Why, kindLabel } from "@/app/_shared/ui";
import { firstWordOf } from "./firstWord";
import type { Recommendation } from "./recommendation";
import { useRecommendation } from "./useRecommendation";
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

function Recommended({
  recommendation,
  onApply,
  onAsk,
}: {
  recommendation: Recommendation;
  onApply: (suggestion: PledgeSuggestion) => void;
  onAsk?: (question: string) => void;
}) {
  const { title, reason, question, action } = recommendation;
  return (
    <section aria-label="골목의 추천">
      <GlassCard>
        <p className={styles.small}>골목의 추천</p>
        <h2 className={styles.recommendedTitle}>{title}</h2>
        <p>{reason}</p>
        <div className={styles.recommendedActions}>
          {action ? (
            <Button {...cueMark("apply")} onClick={() => onApply(action.suggestion)}>
              {action.label}
            </Button>
          ) : null}
          {onAsk ? (
            <Button variant="quiet" onClick={() => onAsk(question)}>
              골목에게 이유 묻기
            </Button>
          ) : null}
        </div>
      </GlassCard>
    </section>
  );
}

export function BriefingLead({ owner }: { owner: Owner }) {
  const { title, sub } = firstWordOf(owner);
  return <AlleySays title={title} sub={sub} mark="large" spokenSub />;
}

export function BriefingBody({
  owner,
  onApply,
  onAsk,
}: {
  owner: Owner;
  onApply: (suggestion: PledgeSuggestion) => void;
  onAsk?: (question: string) => void;
}) {
  const recommendation = useRecommendation(owner);
  const { candidate, last_night: lastNight } = owner;
  const rows: [string, string][] = [["금요일 밤 지하철 승차", ratioLabel(candidate.ratio)]];
  if (lastNight) {
    rows.push(
      ["적어 두신 돌려보낸 손님", `${lastNight.turned_away}팀`],
      [`골목에서 ${kindLabel(owner.shop.kind)}을 못 찾은 손님`, `${lastNight.unmet}팀`],
    );
  }
  return (
    <>
      {recommendation ? (
        <Recommended recommendation={recommendation} onApply={onApply} onAsk={onAsk} />
      ) : null}
      <Why
        summary="왜 이번 금요일이에요?"
        rows={rows}
        note={
          <>
            화양동, 밤 9시부터 자정까지예요. 우리 골목에 오실지는 따로 봐야 해요.
            <br />
            {candidate.source ?? DEFAULT_SOURCE} · {monthDay(candidate.as_of)} 기준 ·{" "}
            {modeLabel(candidate.mode)}
          </>
        }
      />
      {lastNight ? (
        <p className={styles.virtual}>
          {monthDay(lastNight.night)} 손님 수는 시연용 가상 자료예요.
        </p>
      ) : null}
    </>
  );
}

export function BriefingDock({
  acceptLabel,
  onAccept,
  onRest,
  resting,
}: {
  acceptLabel: string;
  onAccept: () => void;
  onRest: () => void;
  resting: boolean;
}) {
  return (
    <ButtonRow weights="wide-last">
      <Button pending={resting} pendingLabel="전하고 있어요" onClick={onRest}>
        쉴게요
      </Button>
      <Button {...cueMark("accept")} variant="main" disabled={resting} onClick={onAccept}>
        {acceptLabel}
      </Button>
    </ButtonRow>
  );
}
