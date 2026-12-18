const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const NIGHT_STARTS_AT_HOUR = 6;

function seoulParts(iso: string) {
  const shifted = new Date(Date.parse(iso) + SEOUL_OFFSET_MS);
  return {
    date: shifted.toISOString().slice(0, 10),
    minuteOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    shifted,
  };
}

export function minutesUntilLastOrder(now: string, lastOrder: string): number {
  const [hour, minute] = lastOrder.split(":").map(Number);
  return Math.max(0, hour * 60 + minute - seoulParts(now).minuteOfDay);
}

export function nightOf(now: string): string {
  const { shifted, date } = seoulParts(now);
  if (shifted.getUTCHours() >= NIGHT_STARTS_AT_HOUR) return date;
  return new Date(shifted.getTime() - 24 * 60 * MINUTE_MS).toISOString().slice(0, 10);
}
