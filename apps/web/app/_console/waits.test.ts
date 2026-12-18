import { expect, it } from "vitest";
import { signInAs } from "@/tests/render";
import { playScene } from "./playScene";
import type { SceneId } from "./scenes";
import type { PageView } from "./useStageView";
import { hasLeftForAlternative, waitOf } from "./waits";

async function nextOf(id: SceneId) {
  return waitOf((await playScene(id)).data)?.to ?? null;
}

it("약속을 저장하면 결정으로, 결정되면 문 열기 전으로 넘어가고 영업 중에는 멈춘다", async () => {
  await signInAs("host");
  expect(await nextOf("saved")).toBe("decided");
  expect(await nextOf("decided")).toBe("before");
  expect(await nextOf("before")).toBeNull();
});

it("밤이 끝나면 매출 결과를 8초 보인 뒤 상인회의 아침으로 넘어가고, 함께 열지 않은 가게면 넘어가지 않는다", async () => {
  await signInAs("host");
  const ended = (await playScene("end")).data;
  expect(waitOf(ended)?.to).toBe("morning");
  expect(waitOf(ended)?.readingMs).toBe(8_000);
  expect(waitOf({ ...ended, confirmed_ids: [] })).toBeNull();
});

it("우리 가게가 함께 열지 않기로 정해지면 저절로 넘어가지 않는다", async () => {
  await signInAs("host");
  const decided = (await playScene("decided")).data;
  expect(waitOf({ ...decided, confirmed_ids: [] })).toBeNull();
});

it("만석 뒤 손님이 권한 집의 길 찾기를 누른 다음에만 도착한 것으로 본다", () => {
  const spot = { top: 0, left: 0, width: 1, height: 1, radius: "0px", uncovered: true };
  const guestAt = (shop: string, cue: "route" | "routed"): PageView => ({
    path: "/guest",
    shop,
    spots: { [cue]: spot },
  });
  expect(hasLeftForAlternative("gone", guestAt("N", "route"))).toBe(false);
  expect(hasLeftForAlternative("gone", guestAt("C", "routed"))).toBe(false);
  expect(hasLeftForAlternative("way", guestAt("N", "routed"))).toBe(false);
  expect(hasLeftForAlternative("gone", guestAt("N", "routed"))).toBe(true);
});
