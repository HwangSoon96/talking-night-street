import type { Guide } from "@/app/_shared/api/types";
import { seoulHour, seoulWeekday } from "@/app/_shared/ui/sky";

export type IdleReason = "deciding" | "before" | "ended" | "outside";

export type GuestView =
  | { kind: "loading" }
  | { kind: "stopped" }
  | { kind: "idle"; reason: IdleReason }
  | { kind: "none" }
  | { kind: "gone"; shopId: string }
  | { kind: "way"; shopId: string }
  | { kind: "list" };

const MORNING_STARTS_AT_HOUR = 6;
const MONDAY = 1;
const WEDNESDAY = 3;
const DECIDED_AT_HOUR = 21;

function isDeciding(now: string): boolean {
  const weekday = seoulWeekday(now);
  if (weekday === WEDNESDAY) return seoulHour(now) < DECIDED_AT_HOUR;
  return weekday >= MONDAY && weekday < WEDNESDAY;
}

function idleReasonBeforeOperating(now: string): IdleReason {
  if (isDeciding(now)) return "deciding";
  return seoulHour(now) < MORNING_STARTS_AT_HOUR ? "ended" : "before";
}

export function resolveGuestView(input: {
  guide: Guide | undefined;
  now: string;
  shopId: string | null;
}): GuestView {
  const { guide, now, shopId } = input;
  if (!guide) return { kind: "loading" };
  if (guide.status === "stopped" || guide.status === "blocked") return { kind: "stopped" };
  if (guide.status === "not_operating")
    return { kind: "idle", reason: idleReasonBeforeOperating(now) };
  if (guide.status !== "active") return { kind: "idle", reason: "outside" };
  if (shopId) {
    const listed = guide.items.some((item) => item.id === shopId);
    return listed ? { kind: "way", shopId } : { kind: "gone", shopId };
  }
  return guide.items.length === 0 ? { kind: "none" } : { kind: "list" };
}
