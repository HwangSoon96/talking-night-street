import type { Snapshot } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP } from "@/app/_shared/session/store";
import type { Cue } from "@/app/_shared/ui";
import { ALTERNATIVE_SHOP, hintOf, type SceneId } from "./scenes";
import type { StageView } from "./useStageView";

export type Turn = "owner" | "guest";

export type Guidance = { turn: Turn | null; target: Cue | null; hint: string };

export const TURN_LABEL: Record<Turn, string> = { owner: "사장님 차례", guest: "손님 차례" };

const PLEDGE_HINTS: readonly { target: Cue; hint?: string }[] = [
  { target: "save", hint: "내용을 확인하고 사장님 화면에서 “저장할게요”를 눌러 보세요." },
  { target: "look", hint: "몇 집이 모이면 열지 정하고, 사장님 화면에서 “열게요”를 눌러 보세요." },
  { target: "apply" },
  { target: "accept", hint: "사장님 화면에서 이번 금요일 조건을 계산해 보세요." },
];

const BACK_TO_DEMO_SHOP = "사장님 화면과 이어 보려면 “다른 집”을 누르고 달밤한식당을 골라 보세요.";
const ON_THE_WAY_ELSEWHERE = "손님이 다른 집으로 가고 있어요. 다음은 위쪽의 “도착”이에요.";
const ACKNOWLEDGE_DECISION =
  "조건이 맞은 집들이 정해졌어요. 사장님 화면에서 “네, 알겠어요”를 눌러 보세요.";
const SCAN_FOR_PERK = "밤골국수에 도착했어요. 계산대 QR을 눌러 찍고 혜택을 받아 보세요.";
const HAND_OVER_PERK =
  "손님이 밤골국수 사장님께 화면을 보여 주고 있어요. “드렸어요”를 눌러 보세요.";
const START_WALKING =
  "손님 화면에서 “길 찾기”를 눌러 보세요. 카카오맵이 옆에 작은 창으로 열려요.";
const PICK_ALTERNATIVE = "손님 화면에서 지금 갈 수 있는 밤골국수를 골라 보세요.";

function startWalking(view: StageView): Guidance | null {
  if (view.guest?.spots.routed) return null;
  return { turn: "guest", target: "route", hint: START_WALKING };
}

function afterFull(hint: string, view: StageView): Guidance {
  if (view.guest?.shop === ALTERNATIVE_SHOP && view.guest.spots.routed)
    return { turn: "guest", target: null, hint: SCAN_FOR_PERK };
  if (view.guest?.shop)
    return startWalking(view) ?? { turn: null, target: null, hint: ON_THE_WAY_ELSEWHERE };
  return { turn: "guest", target: `shop-${ALTERNATIVE_SHOP}`, hint };
}

export function guidanceOf(snapshot: Snapshot, scene: SceneId, view: StageView): Guidance {
  const hint = hintOf(snapshot, scene);
  const shop = view.guest?.shop;
  switch (scene) {
    case "hello": {
      const step = PLEDGE_HINTS.find(({ target }) => view.owner?.spots[target]);
      return { turn: "owner", target: step?.target ?? null, hint: step?.hint ?? hint };
    }
    case "decided":
      return view.owner?.spots.acknowledge
        ? { turn: "owner", target: "acknowledge", hint: ACKNOWLEDGE_DECISION }
        : { turn: null, target: null, hint };
    case "before":
      return { turn: "owner", target: "open", hint };
    case "open":
      return shop && shop !== DEMO_OWNER_SHOP
        ? { turn: "guest", target: null, hint: BACK_TO_DEMO_SHOP }
        : { turn: "guest", target: `shop-${DEMO_OWNER_SHOP}`, hint };
    case "way":
      return startWalking(view) ?? { turn: "owner", target: "full", hint };
    case "full":
      return afterFull(hint, view);
    case "gone":
      return view.guest && shop !== DEMO_OWNER_SHOP
        ? afterFull(PICK_ALTERNATIVE, view)
        : { turn: "guest", target: "alternative", hint };
    case "arrive":
      if (view.guest?.spots.receive)
        return { turn: "guest", target: "receive", hint: HAND_OVER_PERK };
      return { turn: "guest", target: null, hint };
    case "end":
      return { turn: "owner", target: null, hint };
    default:
      return { turn: null, target: null, hint };
  }
}
