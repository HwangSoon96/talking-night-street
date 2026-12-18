import type { Phase, ShopState } from "@/app/_shared/api/types";

export type OwnerView =
  | "pledge"
  | "confirmed-together"
  | "confirmed-short"
  | "confirmed-briefing"
  | "rain"
  | "resting"
  | "operating"
  | "finished"
  | "finished-short";

export type OwnerViewInput = {
  phase: Phase;
  shopId: string;
  shopState: ShopState;
  rainy: boolean;
  confirmedIds: string[] | undefined;
  rainAnswered: boolean;
};

export function resolveOwnerView(input: OwnerViewInput): OwnerView {
  const confirmed = input.confirmedIds;
  const missedOut = confirmed !== undefined && !confirmed.includes(input.shopId);
  if (input.phase === "collecting") return "pledge";
  if (input.phase === "finished") return missedOut ? "finished-short" : "finished";
  if (input.phase === "operating") return missedOut ? "confirmed-short" : "operating";
  if (input.shopState === "cancelled") return "resting";
  if (missedOut) return "confirmed-short";
  if (input.rainy && !input.rainAnswered) return "rain";
  return confirmed ? "confirmed-together" : "confirmed-briefing";
}

export type OwnerStage = "pledge" | "confirmed" | "operating" | "finished" | "finished-short";

export function stageOf(view: OwnerView): OwnerStage {
  if (
    view === "pledge" ||
    view === "operating" ||
    view === "finished" ||
    view === "finished-short"
  ) {
    return view;
  }
  return "confirmed";
}
