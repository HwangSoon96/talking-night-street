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

const BACK_TO_DEMO_SHOP = "사장님 화면과 이어 보려면 “다른 집”을 누르고 한식집을 골라 보세요.";
const ON_THE_WAY_ELSEWHERE = "손님이 다른 집으로 가고 있어요. 다음은 위쪽의 “도착”이에요.";
const ACKNOWLEDGE_DECISION =
  "조건이 맞은 집들이 정해졌어요. 사장님 화면에서 “네, 알겠어요”를 눌러 보세요.";
const PICK_ALTERNATIVE = "손님 화면에서 지금 갈 수 있는 국수집을 골라 보세요.";

function afterFull(hint: string, view: StageView): Guidance {
  if (view.guest?.shop) return { turn: null, target: null, hint: ON_THE_WAY_ELSEWHERE };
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
      return { turn: "owner", target: "full", hint };
    case "full":
      return afterFull(hint, view);
    case "gone":
      return view.guest && shop !== DEMO_OWNER_SHOP
        ? afterFull(PICK_ALTERNATIVE, view)
        : { turn: "guest", target: "alternative", hint };
    case "end":
      return { turn: "owner", target: null, hint };
    default:
      return { turn: null, target: null, hint };
  }
}
