import { describe, expect, it } from "vitest";
import { request } from "@/app/_shared/api/client";
import type { Snapshot } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import type { Cue } from "@/app/_shared/ui";
import { driveShopState } from "@/mocks/drive";
import { signInAs } from "@/tests/render";
import { guidanceOf } from "./guidance";
import { playScene } from "./playScene";
import { currentScene, type SceneId } from "./scenes";
import { NOTHING_SEEN, type PageView, type StageView } from "./useStageView";

const SPOT = { top: 0, left: 0, width: 1, height: 1, radius: "0px", uncovered: true };

function page(path: string, shop: string | null, ...cues: Cue[]): PageView {
  return { path, shop, spots: Object.fromEntries(cues.map((cue) => [cue, SPOT])) };
}

const guestAt = (shop: string | null, ...cues: Cue[]): StageView => ({
  owner: page("/owner", null),
  guest: page("/guest", shop, ...cues),
});

async function snapshot(): Promise<Snapshot> {
  const { spaceId, deviceId, sessions } = useSession.getState();
  const state = await request<Snapshot>("GET", "/demo/state", {
    credentials: { spaceId: spaceId ?? "", deviceId, token: sessions.host?.token ?? "" },
  });
  return state.data;
}

async function nightAt(id: SceneId): Promise<Snapshot> {
  await signInAs("host");
  return (await playScene(id)).data;
}

describe("지금 누를 곳", () => {
  it("함께 열기로 정해지면 사장님이 확인할 때까지 확인 버튼을 가리킨다", async () => {
    const night = await nightAt("decided");
    const seen = (...cues: Cue[]) =>
      guidanceOf(night, "decided", { owner: page("/owner", null, ...cues), guest: null });
    expect(seen("acknowledge")).toMatchObject({ turn: "owner", target: "acknowledge" });
    expect(seen()).toMatchObject({ turn: null, target: null });
  });

  it("약속을 정하는 동안 사장님 화면에 보이는 버튼을 차례로 가리킨다", async () => {
    const night = await nightAt("hello");
    const targetOf = (...cues: Cue[]) =>
      guidanceOf(night, "hello", { owner: page("/owner", null, ...cues), guest: null });
    expect(targetOf("apply", "accept")).toMatchObject({ turn: "owner", target: "apply" });
    expect(targetOf("look")).toMatchObject({ turn: "owner", target: "look" });
    expect(targetOf("save").hint).toContain("저장할게요");
  });

  it("사장님이 쉬기로 하면 다시 생각해 볼 버튼을 가리켜 시연이 이어지게 한다", async () => {
    const night = await nightAt("hello");
    const guidance = guidanceOf(night, "hello", {
      owner: page("/owner", null, "reconsider"),
      guest: null,
    });
    expect(guidance).toMatchObject({ turn: "owner", target: "reconsider" });
    expect(guidance.hint).toContain("다시 생각해 볼게요");
  });

  it("손님이 달밤한식당을 고르면 길 찾기를, 길 찾기를 누르면 사장님 차례를 안내하고, 만석을 누르면 손님 차례로 돌아온다", async () => {
    const open = await nightAt("open");
    expect(guidanceOf(open, "open", guestAt(null))).toMatchObject({
      turn: "guest",
      target: "shop-H",
    });

    const way = currentScene(open, "open", guestAt("H").guest);
    expect(way).toBe("way");
    expect(guidanceOf(open, way, guestAt("H", "route"))).toMatchObject({
      turn: "guest",
      target: "route",
    });
    expect(guidanceOf(open, way, guestAt("H", "routed"))).toMatchObject({
      turn: "owner",
      target: "full",
    });

    driveShopState("H", "full");
    const full = await snapshot();
    const gone = currentScene(full, way, guestAt("H").guest);
    expect(gone).toBe("gone");
    expect(guidanceOf(full, gone, guestAt("H"))).toMatchObject({
      turn: "guest",
      target: "alternative",
    });
  });

  it("검색으로 찾은 집이 있으면 그 집을 안내하고, 고르면 길 찾기를 안내한다", async () => {
    const open = await nightAt("open");
    const searched = (found: Cue) => ({
      owner: null,
      guest: { ...page("/guest", null), found },
    });
    const toSnack = guidanceOf(open, "open", searched("shop-S"));
    expect(toSnack).toMatchObject({ turn: "guest", target: "shop-S" });
    expect(toSnack.hint).toContain("방금 찾은 골목분식점을");
    expect(guidanceOf(open, "open", searched("shop-H")).target).toBe("shop-H");
    expect(guidanceOf(open, "open", guestAt("S", "route"))).toMatchObject({ target: "route" });

    const full = await nightAt("full");
    expect(guidanceOf(full, "full", searched("shop-C")).target).toBe("shop-C");
  });

  it.each(["N", "S", "C"])(
    "손님 받는 중에 다른 집(%s)의 길 찾기를 눌러도 사장님이 만석을 누를 차례로 넘어간다",
    async (shop) => {
      const open = await nightAt("open");
      const scene = currentScene(open, "open", guestAt(shop).guest);
      expect(scene).toBe("open");
      const next = guidanceOf(open, scene, guestAt(shop, "routed"));
      expect(next).toMatchObject({ turn: "owner", target: "full" });
      expect(next.hint).toContain("만석이에요");
    },
  );

  it("밤골국수 보기를 누른 뒤에는 밤골국수를, 고른 뒤에는 길 찾기를 안내한다", async () => {
    const night = await nightAt("gone");
    const listed = currentScene(night, "gone", guestAt(null).guest);
    expect(listed).toBe("gone");
    expect(guidanceOf(night, listed, guestAt(null))).toMatchObject({
      turn: "guest",
      target: "shop-N",
    });
    expect(guidanceOf(night, listed, guestAt("N", "route"))).toMatchObject({
      turn: "guest",
      target: "route",
    });
    const elsewhere = guidanceOf(night, listed, guestAt("C", "routed"));
    expect(elsewhere.turn).toBe("guest");
    expect(elsewhere.hint).toContain("밤골국수를 골라 보세요");
  });

  it("손님이 목록으로 돌아오거나 도착하면 장면도 따라간다", async () => {
    const open = await nightAt("open");
    expect(currentScene(open, "way", guestAt(null).guest)).toBe("open");
    const arrived = await nightAt("arrive");
    const atDoor = guestAt("N");
    expect(currentScene(arrived, "arrive", atDoor.guest)).toBe("arrive");
    expect(guidanceOf(arrived, "arrive", atDoor)).toMatchObject({ turn: "guest", target: null });
    expect(guidanceOf(arrived, "arrive", atDoor).hint).toContain("QR을 누르면");
    driveShopState("H", "open");
    expect(currentScene(await snapshot(), "arrive", atDoor.guest)).toBe("arrive");
  });

  it("휴대폰 화면을 아직 읽지 못했으면 고른 장면의 안내를 그대로 쓴다", async () => {
    const night = await nightAt("gone");
    expect(guidanceOf(night, "gone", NOTHING_SEEN)).toMatchObject({
      turn: "guest",
      target: "alternative",
    });
  });
});
