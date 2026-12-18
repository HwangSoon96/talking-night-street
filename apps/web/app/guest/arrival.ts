const SEOUL_OFFSET_MINUTES = 9 * 60;

export function arrivalClock(now: string, walkMin: number): string {
  const arrivedAt = new Date(Date.parse(now) + (walkMin + SEOUL_OFFSET_MINUTES) * 60_000);
  const hour = arrivedAt.getUTCHours() % 12 || 12;
  return `${hour}:${String(arrivedAt.getUTCMinutes()).padStart(2, "0")}`;
}
