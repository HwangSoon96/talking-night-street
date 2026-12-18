import type { ShopState } from "@/app/_shared/api/types";
import { addMinutes, atClock, clockOf, dateOf, parseIso } from "./clock";

export const YAJANG_WALK_MIN = 8;
export const ALLEY_WALK_MIN = 2;
export const UNKNOWN_FROM_WALK_MIN = YAJANG_WALK_MIN;
export const ORDER_BUFFER_MIN = 5;
export const GUIDE_OPENS = "18:00";
export const GUIDE_CLOSES = "23:30";
const NEXT_DAY_BEFORE = "06:00";

export function walkMinutes(from: string | null | undefined, alleyCodes: string[] = []): number {
  if (from && alleyCodes.includes(from)) return ALLEY_WALK_MIN;
  if (from && from.toUpperCase().startsWith("Y")) return YAJANG_WALK_MIN;
  return UNKNOWN_FROM_WALK_MIN;
}

function shiftDate(date: string, days: number): string {
  return dateOf(addMinutes(atClock(date, "12:00"), days * 24 * 60));
}

export function lastOrderAt(now: string, lastOrder: string): string {
  const today = dateOf(now);
  const nightDate = clockOf(now) < NEXT_DAY_BEFORE ? shiftDate(today, -1) : today;
  const day = lastOrder < NEXT_DAY_BEFORE ? shiftDate(nightDate, 1) : nightDate;
  return atClock(day, lastOrder);
}

export function arrivalAt(now: string, walkMin: number): string {
  return addMinutes(now, walkMin);
}

export function canOrder(now: string, walkMin: number, lastOrder: string): boolean {
  const arrival = parseIso(arrivalAt(now, walkMin)) + ORDER_BUFFER_MIN * 60_000;
  return arrival <= parseIso(lastOrderAt(now, lastOrder));
}

export function marginMinutes(now: string, walkMin: number, lastOrder: string): number {
  const left = parseIso(lastOrderAt(now, lastOrder)) - parseIso(arrivalAt(now, walkMin));
  return Math.floor(left / 60_000);
}

export function guideHours(now: string): boolean {
  const clock = clockOf(now);
  return clock >= GUIDE_OPENS && clock < GUIDE_CLOSES;
}

export const SHOP_TRANSITIONS: Record<ShopState, ShopState[]> = {
  unknown: ["open", "cancelled"],
  open: ["full", "soldout", "closed"],
  full: ["open", "closed"],
  soldout: ["open", "closed"],
  closed: [],
  cancelled: [],
};

export const UNAVAILABLE_STATES: ShopState[] = ["full", "soldout", "closed"];

export function canTransition(current: ShopState, requested: ShopState): boolean {
  return SHOP_TRANSITIONS[current].includes(requested);
}

export function isUnavailable(state: ShopState): boolean {
  return UNAVAILABLE_STATES.includes(state);
}

export function salesOutcome(
  low: number,
  high: number,
  target: number,
): "below" | "above" | "uncertain" {
  if (high < target) return "below";
  if (low >= target) return "above";
  return "uncertain";
}
