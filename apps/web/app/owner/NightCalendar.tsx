import { Button, GlassCard } from "@/app/_shared/ui";
import { calendarWeeks, daysBetween, dayOf, type CalendarDay } from "./calendarWeeks";
import styles from "./NightCalendar.module.css";

const CANDIDATE_QUESTION = "후보는 어떻게 정해요?";
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const DAYS_LEFT = ["오늘이에요", "내일이에요", "이틀 뒤예요", "사흘 뒤예요"];

const MARK_LABEL: Record<CalendarDay["mark"], string | null> = {
  together: "함께",
  today: "오늘",
  candidate: "후보",
  none: null,
};

function nightLabel(night: string): string {
  const { month, day, weekday } = dayOf(night);
  return `${month}월 ${day}일 ${WEEKDAYS[weekday]}요일`;
}

function daysLeftLabel(today: string, night: string): string | null {
  const days = daysBetween(today, night);
  if (days < 0) return null;
  return DAYS_LEFT[days] ?? `${days}일 뒤예요`;
}

export function NightCalendar({
  today,
  night,
  candidateNights,
  onAsk,
}: {
  today: string;
  night: string;
  candidateNights: readonly string[];
  onAsk?: (question: string) => void;
}) {
  const weeks = calendarWeeks(today, night, candidateNights);
  const daysLeft = daysLeftLabel(today, night);
  return (
    <GlassCard as="section">
      <header className={styles.head}>
        <p className={styles.date}>{nightLabel(night)}</p>
        {daysLeft ? <p className={styles.left}>{daysLeft}</p> : null}
      </header>
      <table className={styles.table} aria-label="함께 여는 밤 달력">
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col">
                {weekday}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].date}>
              {week.map(({ date, mark }) => (
                <td key={date}>
                  <time dateTime={date} className={styles.day} data-mark={mark}>
                    {dayOf(date).day}
                    {MARK_LABEL[mark] ? <span>{MARK_LABEL[mark]}</span> : null}
                  </time>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {onAsk ? (
        <div className={styles.ask}>
          <Button variant="quiet" onClick={() => onAsk(CANDIDATE_QUESTION)}>
            {CANDIDATE_QUESTION}
          </Button>
        </div>
      ) : null}
    </GlassCard>
  );
}
