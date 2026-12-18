const KST_OFFSET_MS = 9 * 3600 * 1000;

export function parseIso(iso: string): number {
  return Date.parse(iso);
}

export function formatIso(ms: number): string {
  return `${new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 19)}+09:00`;
}

export function addMinutes(iso: string, minutes: number): string {
  return formatIso(parseIso(iso) + minutes * 60_000);
}

export function clockOf(iso: string): string {
  return iso.slice(11, 16);
}

export function dateOf(iso: string): string {
  return iso.slice(0, 10);
}

export function atClock(date: string, clock: string): string {
  return `${date}T${clock}:00+09:00`;
}

export function minutesOfDay(clock: string): number {
  const [hour, minute] = clock.split(":").map(Number);
  return hour * 60 + minute;
}

export function laterOf(a: string, b: string): string {
  return parseIso(a) >= parseIso(b) ? a : b;
}

export function earlierOf(a: string, b: string): string {
  return parseIso(a) <= parseIso(b) ? a : b;
}

export function withCommas(amount: number): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
