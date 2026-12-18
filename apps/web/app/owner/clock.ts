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

export function dateOf(now: string): string {
  return seoulParts(now).date;
}

export function nightOf(now: string): string {
  const { shifted, date } = seoulParts(now);
  if (shifted.getUTCHours() >= NIGHT_STARTS_AT_HOUR) return date;
  return new Date(shifted.getTime() - 24 * 60 * MINUTE_MS).toISOString().slice(0, 10);
}

const RUN_STARTS_AT_MINUTE = 18 * 60;
const MINUTES_PER_RUN_TICK = 10;

export function minuteOfDay(iso: string): number {
  return seoulParts(iso).minuteOfDay;
}

export function runBarOf(now: string, lastOrder: string) {
  const [hour, minute] = lastOrder.split(":").map(Number);
  const last = hour * 60 + minute;
  const span = Math.max(1, last - RUN_STARTS_AT_MINUTE);
  const at = Math.min(last, Math.max(RUN_STARTS_AT_MINUTE, minuteOfDay(now)));
  return { progress: (at - RUN_STARTS_AT_MINUTE) / span, ticks: span / MINUTES_PER_RUN_TICK };
}

const FRIDAY = 5;

export function isFridayNight(now: string): boolean {
  return seoulParts(now).shifted.getUTCDay() === FRIDAY;
}

export function minutesBetween(from: string, to: string): number {
  return Math.floor((Date.parse(to) - Date.parse(from)) / MINUTE_MS);
}
