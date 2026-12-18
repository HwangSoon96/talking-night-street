import type { Guide } from "@/app/_shared/api/types";
import { seoulHour } from "@/app/_shared/ui/sky";

export type IdleReason = "before" | "ended" | "outside";

export type GuestView =
  | { kind: "loading" }
  | { kind: "stopped" }
  | { kind: "idle"; reason: IdleReason }
  | { kind: "none" }
  | { kind: "gone"; shopId: string }
  | { kind: "way"; shopId: string }
  | { kind: "list" };

const MORNING_STARTS_AT_HOUR = 6;

function idleReasonBeforeOperating(now: string): IdleReason {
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
