import { describe, expect, it } from "vitest";
import { alleySays, defaultTab } from "./headline";
import { reportOf } from "./report.fixture";

describe("alleySays: 골목의 한마디", () => {
  it("놓친 손님을 다른 가게가 이어받았으면 그대로 말한다", () => {
    expect(alleySays(reportOf()).title).toBe("한식집이 놓친 손님을 국수집이 이어받았어요");
  });

  it("모으는 중이면 아직 모으는 중이라고 말한다", () => {
    const says = alleySays(
      reportOf({ phase: "collecting", confirmed_shops: [], timeline: undefined }),
    );
    expect(says.title).toBe("아직 함께 열 가게를 모으고 있어요");
  });

  it("확정되면 몇 곳이 열기로 했는지 말한다", () => {
    const says = alleySays(reportOf({ phase: "confirmed" }));
    expect(says.title).toBe("4곳이 함께 열기로 했어요");
  });

  it("영업 중이고 사건이 없으면 합계만으로 말한다", () => {
    const says = alleySays(
      reportOf({
        phase: "operating",
        timeline: undefined,
        alternative_arrivals: 0,
        unmet: {},
        arrivals: 0,
        routes: 0,
      }),
    );
    expect(says.title).toBe("지금 4곳이 함께 열고 있어요");
  });

  it("타임라인이 없어도 이어받은 손님이 있으면 합계로 말한다", () => {
    const says = alleySays(reportOf({ timeline: undefined }));
    expect(says.title).toBe("놓친 손님 1팀이 다른 가게에 도착했어요");
  });

  it("놓친 손님만 있고 이어진 손님이 없으면 그렇게 말한다", () => {
    const says = alleySays(
      reportOf({ alternative_arrivals: 0, alternative_rate: 0, timeline: undefined }),
    );
    expect(says.title).toBe("놓친 손님이 1팀 있었어요");
  });

  it("아무도 도착하지 않았으면 도착한 손님이 없었다고 말한다", () => {
    const says = alleySays(
      reportOf({ arrivals: 0, unmet: {}, alternative_arrivals: 0, timeline: undefined }),
    );
    expect(says.title).toBe("도착한 손님이 없었어요");
  });

  it("손님이나 매출이 늘었다고 장담하지 않는다", () => {
    const text = JSON.stringify(alleySays(reportOf()));
    expect(text).not.toMatch(/늘었|증가|매출이 올/);
  });
});

describe("defaultTab", () => {
  it("단계에 맞는 탭을 기본으로 고른다", () => {
    expect(defaultTab("collecting")).toBe("plan");
    expect(defaultTab("confirmed")).toBe("plan");
    expect(defaultTab("operating")).toBe("live");
    expect(defaultTab("finished")).toBe("morning");
  });
});
