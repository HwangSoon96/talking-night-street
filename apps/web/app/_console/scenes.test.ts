import { describe, expect, it } from "vitest";
import { request } from "@/app/_shared/api/client";
import type { Snapshot } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";
import { drivePledge, driveShopState, driveStep, mockState } from "@/mocks/drive";
import { signInAs } from "@/tests/render";
import { playScene } from "./playScene";
import { currentScene, guestAddress, hintOf, losesRecord, planScene, SCENES } from "./scenes";

async function snapshot(): Promise<Snapshot> {
  const { spaceId, deviceId, sessions } = useSession.getState();
  const state = await request<Snapshot>("GET", "/demo/state", {
    credentials: { spaceId: spaceId ?? "", deviceId, token: sessions.host?.token ?? "" },
  });
  return state.data;
}

describe("장면까지 가는 길", () => {
  it.each(SCENES.map((scene) => scene.id))("새 밤에서 %s 장면을 만든다", async (id) => {
    await signInAs("host");
    const { data } = await playScene(id);
    expect(currentScene(data, id)).toBe(id);
  });

  it("앞으로 갈 때는 지금 밤을 지우지 않고 모자란 것만 한다", async () => {
    await signInAs("host");
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    expect(planScene(await snapshot(), "open")).toEqual(["shopOpen", "crowd"]);
    await playScene("open");
    await playScene("gone");
    expect(mockState().epoch).toBe(1);
  });

  it.each(["open", "full", "way", "gone", "arrive", "end"] as const)(
    "%s 장면에서는 야장이 붐비고, 다시 눌러도 여유로 돌아가지 않는다",
    async (id) => {
      await signInAs("host");
      expect((await playScene(id)).data.crowd_level).toBe("보통");
      expect((await playScene(id)).data.crowd_level).toBe("보통");
    },
  );

  it("문 열기 전까지는 야장이 여유롭고, 이미 붐비면 그대로 둔다", async () => {
    await signInAs("host");
    expect((await playScene("before")).data.crowd_level).toBe("여유");
    driveStep("crowd");
    expect(planScene(await snapshot(), "open")).toEqual(["shopOpen"]);
    expect((await playScene("open")).data.crowd_level).toBe("보통");
  });

  it("뒤로 갈 때는 처음부터 다시 만들고, 기록이 사라진다고 알린다", async () => {
    await signInAs("host");
    await playScene("full");
    const full = await snapshot();
    const plan = planScene(full, "before");
    expect(plan).toEqual(["reset", "pledge", "settle", "open"]);
    expect(losesRecord(full, plan)).toBe(true);
    await playScene("before");
    expect(mockState().epoch).toBe(2);
    expect(mockState().shops.H.state).toBe("unknown");
  });

  it("0곳으로 확정했거나 안내를 멈췄거나 일찍 닫았으면 처음부터 다시 만든다", async () => {
    await signInAs("host");
    driveStep("settle");
    expect(planScene(await snapshot(), "open")[0]).toBe("reset");
    await playScene("open");
    driveStep("stop");
    expect(planScene(await snapshot(), "way")[0]).toBe("reset");
    await playScene("way");
    driveShopState("H", "closed");
    expect(planScene(await snapshot(), "full")[0]).toBe("reset");
  });

  it("사장님이 저장한 약속은 바꾸지 않고, 4집이면 함께 열지 않는 결과를 보여 준다", async () => {
    await signInAs("host");
    drivePledge("H", 4);
    const saved = await snapshot();
    expect(currentScene(saved, null)).toBe("saved");
    expect(hintOf(saved, "saved")).toContain("4집 이상");
    expect(planScene(saved, "decided")).toEqual(["settle"]);
    const { data } = await playScene("decided");
    expect(mockState().shops.H.need).toBe(4);
    expect(data.confirmed_ids).toEqual([]);
    expect(hintOf(data, "decided")).toContain("함께 열지 않아요");
  });

  it("3집보다 많이 저장했으면 결정 뒤의 장면은 기록이 사라진다고 묻고 다시 만든다", async () => {
    await signInAs("host");
    drivePledge("H", 4);
    const saved = await snapshot();
    const plan = planScene(saved, "before");
    expect(plan).toEqual(["reset", "pledge", "settle", "open"]);
    expect(losesRecord(saved, plan)).toBe(true);
  });

  it("저장한 가게를 알려 주지 않는 이전 서버에서도 조건을 보고 장면을 만든다", async () => {
    await signInAs("host");
    const fresh: Snapshot = { ...(await snapshot()), pledged_ids: undefined };
    expect(currentScene(fresh, null)).toBe("hello");
    expect(planScene(fresh, "decided")).toEqual(["pledge", "settle"]);
  });

  it("3집보다 적게 저장한 약속도 그대로 두고 이어 간다", async () => {
    await signInAs("host");
    drivePledge("H", 2);
    await playScene("open");
    expect(mockState().shops.H.need).toBe(2);
    expect(mockState().epoch).toBe(1);
  });

  it("도착 장면은 달밤한식당이 놓친 손님을 밤골국수가 받은 기록을 남긴다", async () => {
    await signInAs("host");
    await playScene("arrive");
    expect(guestAddress("arrive")).toBe("/guest?from=Y01&shop=N");
    expect(mockState().links.map((link) => `${link.step}:${link.to_shop}`)).toEqual([
      "select:H",
      "select:N",
      "route:N",
    ]);
  });

  it("바로 상인회의 아침으로 가도 놓친 손님이 이어진 기록이 남는다", async () => {
    await signInAs("host");
    const { data } = await playScene("morning");
    expect(data.phase).toBe("finished");
    expect(mockState().links.map((link) => `${link.step}:${link.to_shop}`)).toEqual([
      "select:H",
      "select:N",
      "route:N",
      "arrive:N",
    ]);
  });

  it("밤이 끝난 뒤에는 기록을 바꾸지 않고 상인회의 아침과 매출 사이를 오간다", async () => {
    await signInAs("host");
    const ended = (await playScene("end")).data;
    expect(planScene(ended, "morning")).toEqual([]);
    expect(planScene(ended, "end")).toEqual([]);
    expect(currentScene(ended, null)).toBe("end");
  });

  it.each(["owner", "guest"] as const)(
    "휴대폰 화면이 먼저 새로 참여해 %s 토큰이 무효가 되어도 장면을 만든다",
    async (role) => {
      await signInAs("host");
      await signInAs(role);
      const session = useSession.getState().sessions[role]!;
      useSession.setState((book) => ({
        sessions: { ...book.sessions, [role]: { ...session, token: "expired" } },
      }));
      const { data } = await playScene("way");
      expect(currentScene(data, "way")).toBe("way");
    },
  );

  it("도착한 손님이 뒤로 가면 도착 장면에 머물지 않고 다른 집을 고르는 장면으로 돌아간다", async () => {
    await signInAs("host");
    const { data } = await playScene("arrive");
    expect(currentScene(data, "arrive", { shop: "N" })).toBe("arrive");
    expect(currentScene(data, "arrive", { shop: null })).toBe("gone");
    expect(currentScene(data, "gone", { shop: "N" })).toBe("gone");
  });

  it("손님이 가던 중 사장님이 만석을 누르면 장면도 따라 바뀐다", async () => {
    await signInAs("host");
    await playScene("way");
    driveShopState("H", "full");
    expect(currentScene(await snapshot(), "way")).toBe("gone");
  });
});
