import { describe, expect, it } from "vitest";
import { driveShopState, drivePledge, driveStep, mockState } from "./drive";

describe("drive: 다른 사람의 행동을 흉내 낸다", () => {
  it("공간이 없으면 만들고 단계를 진행한다", () => {
    expect(mockState().space).toBeNull();
    driveStep("settle");
    expect(mockState()).toMatchObject({ phase: "confirmed" });
    expect(mockState().space).not.toBeNull();
  });

  it("drivePledge 뒤 settle하면 한식 조건 3으로 4곳이 확정된다", () => {
    drivePledge("H", 3);
    driveStep("settle");
    expect(mockState().confirmed_ids).toEqual(["N", "S", "C", "H"]);
  });

  it("unknown인 가게를 full로 부르면 open을 먼저 거친다", () => {
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    driveShopState("H", "full");
    expect(mockState().shops.H.state).toBe("full");
    expect(mockState().spans.H).toHaveLength(1);
  });

  it("전이 표를 어기면 오류를 던진다", () => {
    drivePledge("H", 3);
    driveStep("settle");
    driveStep("open");
    driveShopState("N", "closed");
    expect(() => driveShopState("N", "open")).toThrow("closed -> open");
  });
});
