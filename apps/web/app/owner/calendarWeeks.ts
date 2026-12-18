const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;
const WEEKS_SHOWN = 2;

export type CalendarDay = {
  date: string;
  mark: "together" | "today" | "candidate" | "none";
};

function utcMs(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function dayOf(date: string) {
  const parsed = new Date(utcMs(date));
  return {
    month: parsed.getUTCMonth() + 1,
    day: parsed.getUTCDate(),
    weekday: (parsed.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK,
  };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utcMs(to) - utcMs(from)) / DAY_MS);
}

export function calendarWeeks(
  today: string,
  night: string,
  candidateNights: readonly string[],
): CalendarDay[][] {
  const monday = utcMs(today) - dayOf(today).weekday * DAY_MS;
  const markOf = (date: string): CalendarDay["mark"] => {
    if (date === night) return "together";
    if (date === today) return "today";
    return date > today && candidateNights.includes(date) ? "candidate" : "none";
  };
  return Array.from({ length: WEEKS_SHOWN }, (_week, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_day, day) => {
      const date = new Date(monday + (week * DAYS_PER_WEEK + day) * DAY_MS)
        .toISOString()
        .slice(0, 10);
      return { date, mark: markOf(date) };
    }),
  );
}
