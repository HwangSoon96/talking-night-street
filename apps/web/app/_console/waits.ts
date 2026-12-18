import type { Snapshot } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP } from "@/app/_shared/session/store";
import { SAVED_PLEDGE_SELECTOR } from "@/app/owner/_pledge/savedPledgeMark";
import { DECIDED_NIGHT_SELECTOR } from "@/app/owner/decidedNightMark";
import { RECORDED_SALES_SELECTOR } from "@/app/owner/recordedSalesMark";
import { ALTERNATIVE_SHOP, type SceneId } from "./scenes";
import type { PageView } from "./useStageView";

export type Wait = {
  from: SceneId;
  to: SceneId;
  selector: string;
  readingMs: number;
  hint: string;
};

const UNTIL_DECISION: Wait = {
  from: "saved",
  to: "decided",
  selector: SAVED_PLEDGE_SELECTOR,
  readingMs: 3_000,
  hint: "저장했어요. 누르지 않고 기다리면 시연이라 곧 수요일 밤 9시 결과로 넘어가요.",
};

const UNTIL_FRIDAY: Wait = {
  from: "decided",
  to: "before",
  selector: DECIDED_NIGHT_SELECTOR,
  readingMs: 4_000,
  hint: "확인했어요. 누르지 않고 기다리면 시연이라 곧 금요일 밤으로 넘어가요.",
};

const UNTIL_MORNING: Wait = {
  from: "end",
  to: "morning",
  selector: RECORDED_SALES_SELECTOR,
  readingMs: 8_000,
  hint: "매출을 적었어요. 누르지 않고 결과를 보고 있으면 시연이라 곧 상인회의 아침으로 넘어가요.",
};

export function hasLeftForAlternative(scene: SceneId, guest: PageView | null): boolean {
  return (
    (scene === "full" || scene === "gone") &&
    guest?.shop === ALTERNATIVE_SHOP &&
    guest.spots.routed !== undefined
  );
}

export function waitOf(snapshot: Snapshot): Wait | null {
  if (snapshot.phase === "collecting") return UNTIL_DECISION;
  if (!snapshot.confirmed_ids.includes(DEMO_OWNER_SHOP)) return null;
  if (snapshot.phase === "confirmed") return UNTIL_FRIDAY;
  if (snapshot.phase === "finished") return UNTIL_MORNING;
  return null;
}
