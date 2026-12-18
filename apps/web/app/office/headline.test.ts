import { describe, expect, it } from "vitest";
import { alleySays, defaultTab } from "./headline";
import { NIGHT_TIMELINE, reportOf } from "./report.fixture";

function withArrivalAt(at: string) {
  const [lost, taken] = NIGHT_TIMELINE.events;
  return { ...NIGHT_TIMELINE, events: [lost, { ...taken, at }] };
}

describe("alleySays: 골목의 한마디", () => {
  it("놓친 손님을 다른 가게가 이어받았으면 그대로 말한다", () => {
    expect(alleySays(reportOf()).title).toBe("달밤한식당이 놓친 손님을 밤골국수가 이어받았어요");
  });

  it("놓친 지 1분이 안 되어 도착했으면 0분 뒤라고 적지 않는다", () => {
    const says = alleySays(reportOf({ timeline: withArrivalAt("2026-12-25T22:41:20+09:00") }));
    expect(says.sub).toMatch(/^그 손님은 1분 안에 밤골국수에 도착했어요/);
  });

  it("놓친 손님이 여러 팀이면 누가 어디로 갔는지 짝짓지 않고 합계로 말한다", () => {
    const says = alleySays(reportOf({ lost_sessions: 2 }));
    expect(says.title).toBe("놓친 손님 1팀이 다른 가게에 도착했어요");
  });

  it("놓치기 전의 도착은 이어받은 손님으로 말하지 않는다", () => {
    const says = alleySays(
      reportOf({
        alternative_arrivals: 0,
        timeline: withArrivalAt("2026-12-25T22:35:00+09:00"),
      }),
    );
    expect(says.title).toBe("놓친 손님이 1팀 있었어요");
  });

  it("모으는 중이면 아직 모으는 중이라고 말한다", () => {
    const says = alleySays(reportOf({ phase: "collecting", confirmed_shops: [], timeline: null }));
    expect(says.title).toBe("아직 함께 열 가게를 모으고 있어요");
  });

  it("확정되면 몇 곳이 열기로 했는지 말한다", () => {
    const says = alleySays(reportOf({ phase: "confirmed" }));
    expect(says.title).toBe("4곳이 함께 열기로 했어요");
  });

  it("확정된 가게가 없으면 0곳이 열기로 했다고 하지 않는다", () => {
    const says = alleySays(reportOf({ phase: "confirmed", confirmed_shops: [], timeline: null }));
    expect(says.title).toBe("이번 금요일은 함께 열지 않아요");
    expect(says.sub).not.toContain("모두 맞았어요");
  });

  it("영업 중이고 사건이 없으면 합계만으로 말한다", () => {
    const says = alleySays(
      reportOf({
        phase: "operating",
        timeline: null,
        alternative_arrivals: 0,
        unmet: {},
        arrivals: 0,
        routes: 0,
      }),
    );
    expect(says.title).toBe("지금 4곳이 함께 열고 있어요");
  });

  it("타임라인이 없어도 이어받은 손님이 있으면 합계로 말한다", () => {
    const says = alleySays(reportOf({ timeline: null }));
    expect(says.title).toBe("놓친 손님 1팀이 다른 가게에 도착했어요");
  });

  it("놓친 손님만 있고 이어진 손님이 없으면 그렇게 말한다", () => {
    const says = alleySays(
      reportOf({ alternative_arrivals: 0, alternative_rate: 0, timeline: null }),
    );
    expect(says.title).toBe("놓친 손님이 1팀 있었어요");
  });

  it("아무도 도착하지 않았으면 도착한 손님이 없었다고 말한다", () => {
    const says = alleySays(
      reportOf({ arrivals: 0, unmet: {}, alternative_arrivals: 0, timeline: null }),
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
