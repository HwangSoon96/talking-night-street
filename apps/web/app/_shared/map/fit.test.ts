import { describe, expect, it } from "vitest";
import { kakaoInsets, pillWidth, placeLabels, sketchInsets } from "./fit";
import { projectInto, routePath, shopPoint, smooth, startPoint } from "./geometry";

describe("카카오 지도 여백", () => {
  it("상자 크기를 모르면 원래 여백을 쓴다", () => {
    expect(kakaoInsets({ width: 0, height: 0 }, 280)).toEqual({
      top: 186,
      right: 76,
      bottom: 354,
      left: 76,
    });
  });

  it("640px 높이 휴대폰에서도 길이 그려질 높이가 상자의 35% 이상 남는다", () => {
    const inset = kakaoInsets({ width: 360, height: 640 }, 280);
    expect(640 - inset.top - inset.bottom).toBeGreaterThanOrEqual(640 * 0.35);
    expect(inset.top).toBeGreaterThanOrEqual(110);
    expect(inset.bottom).toBeGreaterThanOrEqual(280);
  });

  it("높이가 넉넉하면 원래 여백을 지키고 좁은 폭에서는 옆 여백만 줄인다", () => {
    const tall = kakaoInsets({ width: 600, height: 1200 }, 280);
    expect(tall.top).toBe(186);
    expect(tall.bottom).toBe(354);
    expect(kakaoInsets({ width: 336, height: 1200 }, 280).left).toBe(34);
  });
});

describe("약도 배치", () => {
  const size = { width: 336, height: 214 };

  it("길과 가게 점이 이름표 여백 안쪽 상자에 들어간다", () => {
    const path = smooth(routePath("Y01", "N"));
    const points = [...path, shopPoint("N")];
    const insets = sketchInsets(size, { goneBelow: false });
    const project = projectInto(points, { ...size, padding: insets });
    for (const point of points) {
      const { x, y } = project(point);
      expect(x).toBeGreaterThanOrEqual(insets.left - 0.5);
      expect(x).toBeLessThanOrEqual(size.width - insets.right + 0.5);
      expect(y).toBeGreaterThanOrEqual(insets.top - 0.5);
      expect(y).toBeLessThanOrEqual(size.height - insets.bottom + 0.5);
    }
  });

  it("출발, 목표, 만석 가게가 같은 곳이면 만석 이름표를 아래로 내려 겹치지 않게 한다", () => {
    const goal = { x: 180, y: 150 };
    const placement = placeLabels({
      start: goal,
      goal,
      goalLabel: "국수집",
      gone: goal,
      goneLabel: "국수집 지금 못 가요",
    });
    expect(placement.gone).toBe("below");
    expect(placement.start).toBe("right");
  });

  it("멀리 떨어져 겹치지 않으면 기본 자리에 둔다", () => {
    const placement = placeLabels({
      start: { x: 40, y: 190 },
      goal: { x: 250, y: 90 },
      goalLabel: "국수집",
      gone: { x: 220, y: 140 },
      goneLabel: "한식집 지금 못 가요",
    });
    expect(placement).toEqual({ gone: "left", start: "right" });
    expect(pillWidth("국수집")).toBe(79);
  });

  it("야장에서 출발하는 실제 길에서도 목표와 출발 이름표가 겹치지 않는다", () => {
    const points = [...smooth(routePath("Y01", "N")), shopPoint("N")];
    const project = projectInto(points, {
      ...size,
      padding: sketchInsets(size, { goneBelow: false }),
    });
    const placement = placeLabels({
      start: project(startPoint("Y01")),
      goal: project(shopPoint("N")),
      goalLabel: "국수집",
    });
    expect(placement.start).toBe("right");
  });
});
