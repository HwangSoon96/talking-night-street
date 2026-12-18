import type { Snapshot } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP } from "@/app/_shared/session/store";
import { josa, type Cue } from "@/app/_shared/ui";
import { ALTERNATIVE_SHOP, hintOf, type SceneId } from "./scenes";
import type { StageView } from "./useStageView";

export type Turn = "owner" | "guest";

export type Guidance = { turn: Turn | null; target: Cue | null; hint: string };

export const TURN_LABEL: Record<Turn, string> = { owner: "사장님 차례", guest: "손님 차례" };

const PLEDGE_HINTS: readonly { target: Cue; hint?: string }[] = [
  {
    target: "reconsider",
    hint: "달밤한식당은 이번 주 쉬기로 했어요. 이어 보려면 사장님 화면에서 “다시 생각해 볼게요”를 눌러 보세요.",
  },
  {
    target: "save",
    hint: "손님에게 보일 내용이에요. 맞는지 보고, 사장님 화면 아래 “저장할게요”를 눌러 보세요.",
  },
  {
    target: "look",
    hint: "사장님 화면 아래에서 −, +로 함께 열 집 수를 정하고, “○집 이상이면 열게요”를 눌러 보세요.",
  },
  {
    target: "apply",
    hint: "골목이 이번 금요일에 열 조건을 추천했어요. 사장님 화면에서 “계산해 보기” 버튼을 눌러 보세요.",
  },
  {
    target: "accept",
    hint: "이번 금요일에 함께 열지 정할 차례예요. 사장님 화면에서 “쉴게요” 오른쪽의 큰 버튼을 눌러 보세요.",
  },
];

const FULL_WHILE_GUEST_ELSEWHERE =
  "그사이 달밤한식당도 자리가 다 찼어요. 새 손님이 오지 않게 사장님 화면에서 “만석이에요”를 눌러 보세요.";
const ON_THE_WAY_ELSEWHERE =
  "손님 화면에서 “다른 집”을 눌러 목록으로 돌아간 뒤, 밤골국수를 골라 보세요.";
const ACKNOWLEDGE_DECISION =
  "금요일에 함께 열 집들이 정해졌어요. 결과를 보고 사장님 화면에서 “네, 알겠어요”를 눌러 보세요.";
const START_WALKING =
  "손님 화면에서 “길 찾기”를 눌러 보세요. 카카오맵이 열리면 길을 보고 이 화면으로 돌아오세요.";
const PICK_ALTERNATIVE =
  "달밤한식당은 자리가 없어요. 손님 화면 목록에서 지금 갈 수 있는 밤골국수를 골라 보세요.";

function startWalking(view: StageView): Guidance | null {
  if (view.guest?.spots.routed) return null;
  return { turn: "guest", target: "route", hint: START_WALKING };
}

function pickFromList(
  snapshot: Snapshot,
  view: StageView,
  usual: { shopId: string; hint: string },
): Guidance {
  const found = snapshot.shops.find(({ id }) => view.guest?.found === `shop-${id}`);
  if (!found || found.id === usual.shopId)
    return { turn: "guest", target: `shop-${usual.shopId}`, hint: usual.hint };
  return {
    turn: "guest",
    target: `shop-${found.id}`,
    hint: `손님 화면 목록에서 방금 찾은 ${josa(found.name, "을", "를")} 골라 보세요.`,
  };
}

function afterFull(snapshot: Snapshot, hint: string, view: StageView): Guidance {
  if (view.guest?.shop)
    return startWalking(view) ?? { turn: "guest", target: null, hint: ON_THE_WAY_ELSEWHERE };
  return pickFromList(snapshot, view, { shopId: ALTERNATIVE_SHOP, hint });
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
        ? (startWalking(view) ?? {
            turn: "owner",
            target: "full",
            hint: FULL_WHILE_GUEST_ELSEWHERE,
          })
        : pickFromList(snapshot, view, { shopId: DEMO_OWNER_SHOP, hint });
    case "way":
      return startWalking(view) ?? { turn: "owner", target: "full", hint };
    case "full":
      return afterFull(snapshot, hint, view);
    case "gone":
      return view.guest && shop !== DEMO_OWNER_SHOP
        ? afterFull(snapshot, PICK_ALTERNATIVE, view)
        : { turn: "guest", target: "alternative", hint };
    case "arrive":
      return { turn: "guest", target: null, hint };
    case "end":
      return { turn: "owner", target: null, hint };
    default:
      return { turn: null, target: null, hint };
  }
}
