import { describe, expect, it } from "vitest";
import { NIGHT_TIMELINE } from "./report.fixture";
import { openShopCounts, shopOpenWindows, windowIndex } from "./stair";

describe("openShopCounts: 시간대별 주문 가능한 가게 수", () => {
  it("10분 간격 12칸으로 나누어 켜진 가게를 센다", () => {
    const points = openShopCounts(NIGHT_TIMELINE);
    expect(points).toHaveLength(12);
    expect(points.map((point) => point.count)).toEqual([1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 0, 0]);
  });

  it("칸 이름은 서울 시각의 쉬운 말이다", () => {
    const labels = openShopCounts(NIGHT_TIMELINE).map((point) => point.label);
    expect(labels.slice(0, 2)).toEqual(["10시", "10시 10분"]);
    expect(labels.at(-1)).toBe("11시 50분");
  });

  it("아직 닫히지 않은 구간은 지금 시각이 든 칸까지만 켜진 것으로 세고 앞날은 비워 둔다", () => {
    const live = {
      ...NIGHT_TIMELINE,
      shops: [
        {
          id: "N",
          last_order: "23:40",
          open_spans: [{ from: "2026-12-25T22:00:00+09:00", to: null }],
        },
      ],
    };
    const counts = openShopCounts(live, "2026-12-25T22:30:00+09:00").map((point) => point.count);
    expect(counts.slice(0, 5)).toEqual([1, 1, 1, 1, null]);
  });

  it("가게가 하나도 없던 칸은 null이 아니라 0이다", () => {
    expect(openShopCounts(NIGHT_TIMELINE).at(-1)?.count).toBe(0);
  });
});

describe("shopOpenWindows: 가게별로 켜진 칸", () => {
  it("밤골국수는 10시부터 11시 30분 칸까지 켜져 있다", () => {
    const night = shopOpenWindows(NIGHT_TIMELINE).find((row) => row.id === "N");
    expect(night?.windows.filter(Boolean)).toHaveLength(10);
    expect(night?.windows.slice(-2)).toEqual([false, false]);
  });

  it("10분 칸의 중간에 열었다가 같은 칸에서 닫아도 그 칸은 켜져 있다", () => {
    const brief = {
      ...NIGHT_TIMELINE,
      shops: [
        {
          id: "H",
          last_order: "23:30",
          open_spans: [{ from: "2026-12-25T22:32:10+09:00", to: "2026-12-25T22:34:40+09:00" }],
        },
      ],
    };
    const [row] = shopOpenWindows(brief);
    expect(row.windows.flatMap((on, index) => (on ? [index] : []))).toEqual([3]);
  });
});

describe("windowIndex: 사건이 든 칸", () => {
  it("10시 41분은 10시 40분 칸(다섯째)에 든다", () => {
    expect(windowIndex(NIGHT_TIMELINE, "2026-12-25T22:41:00+09:00")).toBe(4);
  });

  it("시간표 밖의 시각은 null이다", () => {
    expect(windowIndex(NIGHT_TIMELINE, "2026-12-25T21:00:00+09:00")).toBeNull();
    expect(windowIndex(NIGHT_TIMELINE, "2026-12-26T00:30:00+09:00")).toBeNull();
  });
});
