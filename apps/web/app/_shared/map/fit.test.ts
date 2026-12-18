import { describe, expect, it } from "vitest";
import { kakaoInsets, sketchInsets } from "./fit";
import { projectInto, routePath, shopPoint, smooth } from "./geometry";

describe("카카오 지도 여백", () => {
  it("상자 크기를 모르면 원래 여백을 쓴다", () => {
    expect(kakaoInsets({ width: 0, height: 0 }, 280)).toEqual({
      top: 186,
      right: 76,
      bottom: 338,
      left: 76,
    });
  });

  it("640px 높이 휴대폰에서도 길이 그려질 높이가 상자의 28% 이상 남는다", () => {
    const inset = kakaoInsets({ width: 360, height: 640 }, 280);
    expect(640 - inset.top - inset.bottom).toBeGreaterThanOrEqual(640 * 0.28);
    expect(inset.top).toBeGreaterThanOrEqual(160);
    expect(inset.bottom).toBeGreaterThanOrEqual(280);
  });

  it("높이가 넉넉하면 원래 여백을 지키고 좁은 폭에서는 옆 여백만 줄인다", () => {
    const tall = kakaoInsets({ width: 600, height: 1200 }, 280);
    expect(tall.top).toBe(186);
    expect(tall.bottom).toBe(338);
    expect(kakaoInsets({ width: 336, height: 1200 }, 280).left).toBe(34);
  });
});

describe("약도 배치", () => {
  const size = { width: 390, height: 844 };

  it("길이 위 200px부터 아래 카드 위 68px까지 안에서 190px 폭으로 그려진다", () => {
    const insets = sketchInsets(size, 296);
    expect(insets).toEqual({ top: 200, right: 100, bottom: 364, left: 100 });
  });

  it("길과 가게 점이 여백 안쪽 상자에 들어간다", () => {
    const points = [...smooth(routePath("Y01", "N")), shopPoint("N")];
    const insets = sketchInsets(size, 296);
    const project = projectInto(points, { ...size, padding: insets });
    for (const point of points) {
      const { x, y } = project(point);
      expect(x).toBeGreaterThanOrEqual(insets.left - 0.5);
      expect(x).toBeLessThanOrEqual(size.width - insets.right + 0.5);
      expect(y).toBeGreaterThanOrEqual(insets.top - 0.5);
      expect(y).toBeLessThanOrEqual(size.height - insets.bottom + 0.5);
    }
  });

  it("낮은 화면에서는 길이 그려질 높이가 상자의 28% 이상 남는다", () => {
    const insets = sketchInsets({ width: 360, height: 640 }, 280);
    expect(640 - insets.top - insets.bottom).toBeGreaterThanOrEqual(640 * 0.28);
  });
});
