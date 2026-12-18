import type { Phase, Snapshot } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP } from "@/app/_shared/session/store";
import type { SkyTime } from "@/app/_shared/ui";
import { GUEST_FROM } from "./JoinQr";
import { CROWD_BUSY } from "./phase";

export type SceneId =
  | "hello"
  | "saved"
  | "decided"
  | "before"
  | "open"
  | "full"
  | "way"
  | "gone"
  | "arrive"
  | "end"
  | "morning";

export type SceneAction =
  | "reset"
  | "pledge"
  | "settle"
  | "open"
  | "finish"
  | "crowd"
  | "shopOpen"
  | "shopFull"
  | "guestSelects"
  | "guestGoesElsewhere"
  | "guestArrives";

export const PLEDGED_NEED = 3;
export const ALTERNATIVE_SHOP = "N";
export const GUEST_HOME = `/guest?from=${GUEST_FROM}`;
export const OWNER_HOME = "/owner";
export const ARRIVAL_PATH = `/v/${ALTERNATIVE_SHOP}`;
const GUEST_ON_THE_WAY = `${GUEST_HOME}&shop=${DEMO_OWNER_SHOP}`;

type Scene = { id: SceneId; label: string; when: string; sky: SkyTime; phase: Phase; hint: string };

export const SCENES: readonly Scene[] = [
  {
    id: "hello",
    label: "첫마디",
    when: "화요일 저녁",
    sky: "dusk",
    phase: "collecting",
    hint: "골목이 먼저 말을 걸었어요. 사장님 화면에서 골목의 추천을 눌러 보세요.",
  },
  {
    id: "saved",
    label: "조건 저장",
    when: "화요일 저녁",
    sky: "dusk",
    phase: "collecting",
    hint: "달밤한식당이 3집 이상이면 열기로 했어요. 다음은 “함께 열지 결정”이에요.",
  },
  {
    id: "decided",
    label: "함께 열지 결정",
    when: "수요일 밤",
    sky: "night",
    phase: "confirmed",
    hint: "조건이 맞은 집들이 정해졌어요. 다음은 “문 열기 전”이에요.",
  },
  {
    id: "before",
    label: "문 열기 전",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "사장님 화면에서 “열었어요”를 눌러 보세요. 손님 휴대폰이 켜져요.",
  },
  {
    id: "open",
    label: "손님 받는 중",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "손님 화면에 먹고 싶은 것을 적거나, 달밤한식당을 골라 보세요.",
  },
  {
    id: "full",
    label: "만석",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "달밤한식당이 손님 화면에서도 빠졌어요. 손님 화면에서 밤골국수를 골라 보세요.",
  },
  {
    id: "way",
    label: "고른 집까지",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "손님이 오는 사이 달밤한식당 자리가 다 찼어요. 헛걸음하지 않게 사장님 화면에서 “만석이에요”를 눌러 알려 주세요.",
  },
  {
    id: "gone",
    label: "가는 길에 만석",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "골목이 다른 집을 한 번만 권해요. 손님 화면에서 “밤골국수 보기”를 눌러 보세요.",
  },
  {
    id: "arrive",
    label: "도착",
    when: "금요일 밤",
    sky: "night",
    phase: "operating",
    hint: "한 팀이 밤골국수로 이어졌어요. 다음은 위쪽의 “밤 끝, 매출”이에요.",
  },
  {
    id: "end",
    label: "밤 끝, 매출",
    when: "자정 뒤",
    sky: "night",
    phase: "finished",
    hint: "안내가 끝났어요. 사장님 화면에서 매출을 골라 보세요.",
  },
  {
    id: "morning",
    label: "상인회의 아침",
    when: "다음 날 아침",
    sky: "day",
    phase: "finished",
    hint: "상인회는 골목의 기록을 봐요. 가게마다 얼마를 팔았는지는 보이지 않아요.",
  },
];

const FIRST_GUEST_SCENE: SceneId = "open";

export function hasGuestsArriving(id: SceneId): boolean {
  const orderOf = (scene: SceneId) => SCENES.findIndex((entry) => entry.id === scene);
  return orderOf(id) >= orderOf(FIRST_GUEST_SCENE);
}

const PHASE_ORDER: readonly Phase[] = ["collecting", "confirmed", "operating", "finished"];
const rankOf = (phase: Phase) => PHASE_ORDER.indexOf(phase);

export function sceneOf(id: SceneId): Scene {
  return SCENES.find((scene) => scene.id === id) ?? SCENES[0];
}

function demoShop(snapshot: Snapshot) {
  return snapshot.shops.find((shop) => shop.id === DEMO_OWNER_SHOP);
}

function hasPledged(snapshot: Snapshot): boolean {
  const needMeetsDemo = (demoShop(snapshot)?.need ?? Infinity) <= PLEDGED_NEED;
  return snapshot.pledged_ids?.includes(DEMO_OWNER_SHOP) ?? needMeetsDemo;
}

function pledgedTooMany(snapshot: Snapshot): boolean {
  return hasPledged(snapshot) && (demoShop(snapshot)?.need ?? Infinity) > PLEDGED_NEED;
}

function isBeyondDecision(target: Scene): boolean {
  return rankOf(target.phase) > rankOf("confirmed");
}

function isSceneReachable(snapshot: Snapshot, target: Scene): boolean {
  if (target.id === "hello") return false;
  if (rankOf(snapshot.phase) > rankOf(target.phase)) return false;
  if (snapshot.phase === "collecting") {
    if (pledgedTooMany(snapshot) && isBeyondDecision(target)) return false;
    return !snapshot.stopped || target.phase === "collecting";
  }
  if (!snapshot.confirmed_ids.includes(DEMO_OWNER_SHOP)) return target.id === "decided";
  if (target.phase !== "operating") return true;
  const state = demoShop(snapshot)?.state;
  if (snapshot.stopped || state === "closed" || state === "cancelled") return false;
  return target.id !== "before" || state === "unknown";
}

function crowdUp(snapshot: Snapshot | undefined): SceneAction[] {
  return snapshot?.crowd_level === CROWD_BUSY ? [] : ["crowd"];
}

function stepsDuringOperating(id: SceneId, snapshot: Snapshot | undefined): SceneAction[] {
  if (id === "before") return [];
  const state = (snapshot && demoShop(snapshot)?.state) ?? "unknown";
  const crowd = crowdUp(snapshot);
  if (id === "full" && state === "full") return crowd;
  const opened: SceneAction[] = state === "open" ? crowd : ["shopOpen", ...crowd];
  if (id === "full") return [...opened, "shopFull"];
  if (id === "way") return [...opened, "guestSelects"];
  if (id === "gone") return [...opened, "guestSelects", "shopFull"];
  if (id === "arrive")
    return [...opened, "guestSelects", "shopFull", "guestGoesElsewhere", "shopOpen"];
  return opened;
}

export function planScene(snapshot: Snapshot, id: SceneId): SceneAction[] {
  const target = sceneOf(id);
  const reachable = isSceneReachable(snapshot, target);
  const start = reachable ? snapshot : undefined;
  const actions: SceneAction[] = reachable ? [] : ["reset"];
  if (id === "hello") return actions;
  const reached = rankOf(start?.phase ?? "collecting");
  if (reached === 0 && !(start && hasPledged(start))) actions.push("pledge");
  if (reached < 1 && rankOf(target.phase) >= 1) actions.push("settle");
  if (reached < 2 && rankOf(target.phase) >= 2) actions.push("open");
  if (target.phase === "operating") actions.push(...stepsDuringOperating(id, start));
  if (target.phase === "finished" && reached < 3) {
    if (reached < 2 && id === "morning")
      return [...actions, ...stepsDuringOperating("arrive", start), "guestArrives", "finish"];
    if (reached < 2) actions.push("shopOpen");
    actions.push(...crowdUp(start), "finish");
  }
  return actions;
}

export function losesRecord(snapshot: Snapshot, actions: readonly SceneAction[]): boolean {
  const untouched = snapshot.phase === "collecting" && !hasPledged(snapshot) && !snapshot.stopped;
  return actions.includes("reset") && !untouched;
}

function sceneFromSnapshot(snapshot: Snapshot): SceneId {
  if (snapshot.phase === "collecting") return hasPledged(snapshot) ? "saved" : "hello";
  if (snapshot.phase === "confirmed") return "decided";
  if (snapshot.phase === "finished") return "end";
  const state = demoShop(snapshot)?.state;
  if (state === "unknown") return "before";
  return state === "open" ? "open" : "full";
}

export function hintOf(snapshot: Snapshot, id: SceneId): string {
  if (id === "saved") {
    const need = demoShop(snapshot)?.need ?? PLEDGED_NEED;
    return `달밤한식당이 ${need}집 이상이면 열기로 했어요. 다음은 “함께 열지 결정”이에요.`;
  }
  if (id === "decided" && !snapshot.confirmed_ids.includes(DEMO_OWNER_SHOP)) {
    return "조건이 모자라 달밤한식당은 함께 열지 않아요. 위쪽의 “첫마디”를 누르면 다시 약속할 수 있어요.";
  }
  return sceneOf(id).hint;
}

const SCENES_SEEN_AS: Partial<Record<SceneId, SceneId>> = {
  way: "open",
  gone: "full",
  arrive: "open",
  morning: "end",
};

export type GuestPlace = { path: string; shop: string | null };

function sceneFromGuest(seen: SceneId, guest: GuestPlace): SceneId | null {
  const choseDemoShop = guest.shop === DEMO_OWNER_SHOP;
  if (guest.path === ARRIVAL_PATH && (seen === "open" || seen === "full")) return "arrive";
  if (seen === "open") return choseDemoShop ? "way" : "open";
  if (seen !== "full") return null;
  return choseDemoShop ? "gone" : null;
}

export function currentScene(
  snapshot: Snapshot,
  chosen: SceneId | null,
  guest: GuestPlace | null = null,
): SceneId {
  const seen = sceneFromSnapshot(snapshot);
  const followed = guest && sceneFromGuest(seen, guest);
  if (followed) return followed;
  if (chosen === "way" && seen === "full") return "gone";
  return chosen && SCENES_SEEN_AS[chosen] === seen ? chosen : seen;
}

export function ownerAddress(id: SceneId): string {
  return id === "hello" ? `${OWNER_HOME}?first=1` : OWNER_HOME;
}

export function guestAddress(id: SceneId): string {
  if (id === "way" || id === "gone") return GUEST_ON_THE_WAY;
  return id === "arrive" ? `${ARRIVAL_PATH}?from=${GUEST_FROM}` : GUEST_HOME;
}
