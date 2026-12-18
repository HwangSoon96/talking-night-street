import { describe, expect, it } from "vitest";
import { breakEvenTarget, judgeSettlement, teamsFor } from "./pledge";
import { canOrder, canTransition, lastOrderAt, marginMinutes, walkMinutes } from "./rules";
import { DEFAULT_COST } from "./night";

const settle = (needs: number[], noShows: number[] = []) =>
  judgeSettlement(
    needs.map((need, index) => ({ id: `s${index}`, need, no_show_count: noShows[index] ?? 0 })),
  );

describe("성사 판정", () => {
  it("A-01 조건 2·3·3·4·8·3은 5곳이 성사되고 마지막만 5로 바꾸면 0곳이다", () => {
    expect(settle([2, 3, 3, 4, 8, 3]).count).toBe(5);
    expect(settle([2, 3, 3, 4, 8, 5]).count).toBe(0);
  });

  it("A-01 미이행 2회 가게는 성사 셈에서 빠지고 사유를 돌려준다", () => {
    const result = settle([2, 3, 3, 4, 8, 3], [0, 0, 0, 2, 0, 0]);
    expect(result.excludedNoShow).toEqual(["s3"]);
    expect(result.ids).not.toContain("s3");
    expect(result.count).toBe(4);
  });

  it("시연 기본값 2·2·3·4는 0곳이고 한식을 3으로 낮추면 4곳이다", () => {
    expect(settle([2, 2, 3, 4]).count).toBe(0);
    expect(settle([2, 2, 3, 3]).count).toBe(4);
  });
});

describe("손익", () => {
  it("추가 인건비 21,400원을 재료비 40.7%를 빼고 올림하면 36,088원이다", () => {
    expect(breakEvenTarget(DEFAULT_COST)).toBe(36088);
    expect(teamsFor(36088, 67000)).toBe(1);
    expect(teamsFor(36088, null)).toBeNull();
  });

  it("22시 이후 시간에만 premium_bp를 더한다", () => {
    expect(breakEvenTarget({ ...DEFAULT_COST, premium_bp: 5000 })).toBeGreaterThan(36088);
    expect(breakEvenTarget({ ...DEFAULT_COST, close: "24:00" })).toBe(0);
  });
});

describe("주문 가능 시각", () => {
  const at = (clock: string) => `2026-12-25T${clock}:00+09:00`;

  it("B-01 마감 23:20, 도보 8분이면 23:07은 가능하고 23:08은 불가능하다", () => {
    expect(canOrder(at("23:07"), 8, "23:20")).toBe(true);
    expect(canOrder(at("23:08"), 8, "23:20")).toBe(false);
  });

  it("남는 시간은 분 단위로 내림한다", () => {
    expect(marginMinutes(at("22:30"), 8, "23:40")).toBe(62);
    expect(lastOrderAt("2026-12-26T00:10:00+09:00", "23:30")).toBe("2026-12-25T23:30:00+09:00");
  });

  it("도보 시간은 야장 8분, 골목 안 2분, 출발지 미상 8분이다", () => {
    expect(walkMinutes("Y01")).toBe(8);
    expect(walkMinutes("A1", ["A1"])).toBe(2);
    expect(walkMinutes(undefined)).toBe(8);
  });
});

describe("가게 상태 전이 표", () => {
  it("unknown→open/cancelled, open→full/soldout/closed, full·soldout→open/closed, 나머지는 변경 불가", () => {
    expect(canTransition("unknown", "open")).toBe(true);
    expect(canTransition("unknown", "full")).toBe(false);
    expect(canTransition("open", "full")).toBe(true);
    expect(canTransition("open", "cancelled")).toBe(false);
    expect(canTransition("full", "open")).toBe(true);
    expect(canTransition("soldout", "closed")).toBe(true);
    expect(canTransition("closed", "open")).toBe(false);
    expect(canTransition("cancelled", "open")).toBe(false);
  });
});
