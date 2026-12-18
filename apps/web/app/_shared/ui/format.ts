import { seoulHour } from "./sky";

const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000;

const CLOCK_ONLY = /^(\d{1,2}):(\d{2})/;

const KIND_LABELS: Record<string, string> = {
  noodle: "국수",
  snack: "분식",
  cafe: "카페",
  korean: "한식",
};

export const SHOP_NAMES: Record<string, { name: string; kind: string }> = {
  N: { name: "밤골국수", kind: "noodle" },
  S: { name: "골목분식점", kind: "snack" },
  C: { name: "늦은밤카페", kind: "cafe" },
  H: { name: "달밤한식당", kind: "korean" },
};

function seoulClock(isoOrClock: string): { hour: number; minute: number } {
  const plain = CLOCK_ONLY.exec(isoOrClock);
  if (plain && !isoOrClock.includes("T"))
    return { hour: Number(plain[1]), minute: Number(plain[2]) };
  const shifted = new Date(Date.parse(isoOrClock) + SEOUL_OFFSET_MS);
  return { hour: seoulHour(isoOrClock), minute: shifted.getUTCMinutes() };
}

const twelveHour = (hour: number) => hour % 12 || 12;

export function clockLabel(isoOrClock: string): string {
  const { hour, minute } = seoulClock(isoOrClock);
  return minute === 0 ? `${twelveHour(hour)}시` : `${twelveHour(hour)}시 ${minute}분`;
}

export function lastOrderLabel(isoOrClock: string): string {
  const { hour, minute } = seoulClock(isoOrClock);
  return `주문 ${twelveHour(hour)}:${String(minute).padStart(2, "0")}까지`;
}

export function wonLabel(amount: number): string {
  const rounded = Math.round(amount / 1000) * 1000;
  if (rounded === 0) return amount === 0 ? "0원" : "1천 원 미만";
  const tenThousands = Math.floor(rounded / 10000);
  const thousands = (rounded % 10000) / 1000;
  const parts = [
    tenThousands > 0 ? `${tenThousands}만` : "",
    thousands > 0 ? `${thousands}천` : "",
  ];
  return `약 ${parts.filter(Boolean).join(" ")} 원`;
}

export const OPEN_ENDED_WON = 1_000_000_000;

export function wonRangeLabel({ low, high }: { low: number; high: number }): string {
  if (high >= OPEN_ENDED_WON) return `${wonLabel(low)} 이상`;
  return `${wonLabel(low)} ~ ${wonLabel(high)}`;
}

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;

export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1);
  const hasFinal = code >= HANGUL_START && code <= HANGUL_END && (code - HANGUL_START) % 28 !== 0;
  return word + (hasFinal ? withFinal : withoutFinal);
}

export function kindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? kind;
}
