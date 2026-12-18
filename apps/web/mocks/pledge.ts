import type { Cost } from "@/app/_shared/api/types";
import { minutesOfDay } from "./clock";

const MIDNIGHT = 24 * 60;
const PREMIUM_FROM = 22 * 60;
const BASIS_POINTS = 10_000;
const MINUTES_PER_HOUR = 60;

export type Candidate = { id: string; need: number; no_show_count: number };
export type Settlement = { count: number; ids: string[]; excludedNoShow: string[] };

export function judgeSettlement(candidates: Candidate[]): Settlement {
  const excludedNoShow = candidates.filter((c) => c.no_show_count >= 2).map((c) => c.id);
  const counted = candidates
    .filter((c) => c.no_show_count < 2)
    .map((c, order) => ({ ...c, order }))
    .sort((a, b) => a.need - b.need || a.order - b.order);
  let count = 0;
  counted.forEach((candidate, index) => {
    if (candidate.need <= index) count = index + 1;
  });
  return { count, ids: counted.slice(0, count).map((c) => c.id), excludedNoShow };
}

function weightedMinutes(cost: Cost): number {
  const closeMinute = Math.min(Math.max(minutesOfDay(cost.close), 0), MIDNIGHT);
  const normalMinutes = Math.max(0, PREMIUM_FROM - closeMinute);
  const premiumMinutes = MIDNIGHT - Math.max(closeMinute, PREMIUM_FROM);
  return normalMinutes * BASIS_POINTS + premiumMinutes * (BASIS_POINTS + cost.premium_bp);
}

export function breakEvenTarget(cost: Cost): number {
  const numerator = cost.wage * cost.staff * weightedMinutes(cost);
  return Math.ceil(numerator / (MINUTES_PER_HOUR * (BASIS_POINTS - cost.food_bp)));
}

export function laborCost(cost: Cost): number {
  return Math.ceil(
    (cost.wage * cost.staff * weightedMinutes(cost)) / (MINUTES_PER_HOUR * BASIS_POINTS),
  );
}

export function teamsFor(target: number, ticket: number | null): number | null {
  if (ticket === null || ticket <= 0) return null;
  return Math.ceil(target / ticket);
}
