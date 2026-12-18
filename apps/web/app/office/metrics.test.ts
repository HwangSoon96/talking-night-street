import { describe, expect, it } from "vitest";
import { countRows, highlightRows, metricRows, shopArrivalRows } from "./metrics";
import { reportOf } from "./report.fixture";

function row(key: string, overrides: Parameters<typeof reportOf>[0] = {}) {
  const found = metricRows(reportOf(overrides)).find((item) => item.key === key);
  if (!found) throw new Error(`행 ${key}이 없어요`);
  return found;
}

describe("metricRows: 0건과 자료 없음을 구분한다", () => {
  it("영업 중에 도착이 0건이면 0건이다", () => {
    const arrivals = row("arrivals", { phase: "operating", arrivals: 0 });
    expect(arrivals.value).toBe("0건");
    expect(arrivals.empty).toBe(false);
  });

  it("영업 전에는 세지 않았다고 말한다", () => {
    const routes = row("routes", { phase: "confirmed", routes: 0 });
    expect(routes.value).toBe("아직 열기 전이에요");
    expect(routes.empty).toBe(true);
  });

  it("골목 매출 합계가 null이면 3곳부터 보여요", () => {
    const sales = row("sales", { alley_sales_total: null });
    expect(sales.value).toBe("3곳부터 보여요");
    expect(sales.empty).toBe(true);
  });

  it("골목 매출 합계는 가게별이 아니라 구간 하나로 적는다", () => {
    const sales = row("sales");
    expect(sales.value).toBe("약 18만 원 ~ 약 24만 원");
    expect(sales.next).toContain("가게별");
  });

  it("상한이 없는 구간이 섞이면 아래쪽 금액과 이상으로 적는다", () => {
    const sales = row("sales", { alley_sales_total: { low: 330_000, high: 1_000_240_000 } });
    expect(sales.value).toBe("약 33만 원 이상");
  });

  it("이행률이 null이면 자료 없음이다", () => {
    const kept = row("fulfillment", { fulfillment_rate: null });
    expect(kept.value).toBe("자료 없음");
    expect(kept.empty).toBe(true);
  });

  it("이행률 1과 확정 4곳은 4곳 중 4곳이다", () => {
    expect(row("fulfillment").value).toBe("4곳 중 4곳");
  });

  it("이행률 0은 자료 없음이 아니라 4곳 중 0곳이다", () => {
    const kept = row("fulfillment", { fulfillment_rate: 0 });
    expect(kept.value).toBe("4곳 중 0곳");
    expect(kept.empty).toBe(false);
  });
});

describe("metricRows: 놓친 손님과 이어진 손님", () => {
  it("못 찾은 손님은 업종별로 센다", () => {
    const unmet = row("unmet", { unmet: { korean: 1, cafe: 2 } });
    expect(unmet.value).toBe("3건");
    expect(unmet.detail).toBe("한식 1건, 카페 2건");
  });

  it("못 찾은 손님이 없으면 0건이다", () => {
    const unmet = row("unmet", { unmet: {} });
    expect(unmet.value).toBe("0건");
    expect(unmet.empty).toBe(false);
  });

  it("이어진 손님은 1팀 중 1팀으로 적고 퍼센트를 쓰지 않는다", () => {
    const alternative = row("alternative");
    expect(alternative.value).toBe("1팀 중 1팀");
    expect(alternative.value).not.toContain("%");
  });

  it("놓친 손님이 없으면 이어진 손님은 셀 것이 없다", () => {
    const alternative = row("alternative", {
      lost_sessions: 0,
      alternative_arrivals: 0,
      alternative_rate: null,
    });
    expect(alternative.empty).toBe(true);
    expect(alternative.detail).toContain("놓친 손님이 없어");
  });

  it("이어진 손님이 0팀이면 1팀 중 0팀이다", () => {
    const alternative = row("alternative", { alternative_arrivals: 0, alternative_rate: 0 });
    expect(alternative.value).toBe("1팀 중 0팀");
    expect(alternative.empty).toBe(false);
  });

  it("확인 안 됨도 건수로 센다", () => {
    expect(row("unknown", { unknown: 2 }).value).toBe("2건");
  });
});

describe("metricRows: 그 밤의 혼잡과 승차", () => {
  it("혼잡 단계와 승차 배수, 기준 기간을 적는다", () => {
    const crowd = row("crowd");
    expect(crowd.value).toBe("야장 보통");
    expect(crowd.detail).toBe("이 요일 밤 지하철 승차는 하루 평균의 1.25배, 최근 8주 기준");
  });

  it("승차 배수가 null이면 아직 없다고 적는다", () => {
    const crowd = row("crowd", {
      night_crowd_summary: {
        crowd_level: "여유",
        subway_ratio: null,
        as_of: "2026-12-26T00:01:00+09:00",
      },
    });
    expect(crowd.detail).toContain("승차 자료는 아직 없어요");
  });

  it("요약이 null이면 자료 없음이다", () => {
    expect(row("crowd", { night_crowd_summary: null }).value).toBe("자료 없음");
  });

  it("모든 행에 다음에 할 일이 한 줄 있다", () => {
    for (const item of metricRows(reportOf())) expect(item.next.length).toBeGreaterThan(0);
  });
});

describe("highlightRows: 먼저 볼 숫자", () => {
  it("네 숫자를 먼저 보이고 나머지 숫자와 겹치지 않는다", () => {
    const first = highlightRows(reportOf()).map((item) => item.key);
    expect(first).toEqual(["alternative", "unmet", "fulfillment", "sales"]);
    expect(countRows(reportOf()).map((item) => item.key)).toEqual(["routes", "arrivals", "unknown"]);
  });

  it("네모는 전체 수만큼 두고 지킨 수만 채운다", () => {
    const kept = highlightRows(reportOf({ fulfillment_rate: 0.75 })).find(
      (item) => item.key === "fulfillment",
    );
    expect(kept?.share).toEqual({ filled: 3, total: 4, tone: "kept" });
  });

  it("자료가 없으면 네모를 그리지 않는다", () => {
    const kept = highlightRows(reportOf({ fulfillment_rate: null })).find(
      (item) => item.key === "fulfillment",
    );
    expect(kept?.share).toBeUndefined();
  });

  it("가장 많이 놓친 업종을 더 모으라고 권한다", () => {
    expect(row("unmet", { unmet: { korean: 1, cafe: 2 } }).next).toContain("카페 가게를");
  });
});

describe("shopArrivalRows: 가게별 도착", () => {
  it("by_shop이 있으면 가게마다 건수를 적는다", () => {
    const rows = shopArrivalRows(reportOf());
    expect(rows.find((item) => item.id === "N")).toMatchObject({ name: "밤골국수", text: "1건" });
    expect(rows.find((item) => item.id === "S")?.text).toBe("0건");
  });

  it("by_shop이 null이면 숨김이고 까닭을 적는다", () => {
    const rows = shopArrivalRows(reportOf({ by_shop: null }));
    expect(rows.every((item) => item.text === "숨김")).toBe(true);
    expect(rows[0].reason).toContain("3곳");
  });
});
