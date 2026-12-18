import { expect, it } from "vitest";
import { signInAs } from "@/tests/render";
import { playScene } from "./playScene";
import type { SceneId } from "./scenes";
import { waitOf } from "./waits";

async function nextOf(id: SceneId) {
  return waitOf((await playScene(id)).data)?.to ?? null;
}

it("약속을 저장하면 결정으로, 결정되면 문 열기 전으로 넘어가고 영업 중에는 멈춘다", async () => {
  await signInAs("host");
  expect(await nextOf("saved")).toBe("decided");
  expect(await nextOf("decided")).toBe("before");
  expect(await nextOf("before")).toBeNull();
});

it("우리 가게가 함께 열지 않기로 정해지면 저절로 넘어가지 않는다", async () => {
  await signInAs("host");
  const decided = (await playScene("decided")).data;
  expect(waitOf({ ...decided, confirmed_ids: [] })).toBeNull();
});
