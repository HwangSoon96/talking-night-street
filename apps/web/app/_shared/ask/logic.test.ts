import { describe, expect, it } from "vitest";
import { factLabels } from "./facts";
import { parsePledgeIntent } from "./intent";
import { KILLER_QUESTION, suggestionsFor } from "./suggestions";

describe("parsePledgeIntent", () => {
  it("need와 staff를 읽는다", () => {
    expect(parsePledgeIntent({ need: 3, staff: 1 })).toEqual({ need: 3, staff: 1 });
  });
  it("범위 밖이거나 숫자가 아닌 값은 버린다", () => {
    expect(parsePledgeIntent({ need: 5, staff: 1 })).toEqual({ staff: 1 });
    expect(parsePledgeIntent({ need: 1, staff: 4 })).toBeNull();
    expect(parsePledgeIntent({ need: "3", staff: 2.5 })).toBeNull();
    expect(parsePledgeIntent({ need: 2, staff: 0 })).toEqual({ need: 2, staff: 0 });
  });
  it("객체가 아니면 null", () => {
    expect(parsePledgeIntent(null)).toBeNull();
    expect(parsePledgeIntent("x")).toBeNull();
    expect(parsePledgeIntent({})).toBeNull();
  });
});

describe("suggestionsFor", () => {
  it("모으는 중에는 킬러 질문이 첫 번째, 세 개", () => {
    const list = suggestionsFor("collecting", "open", []);
    expect(list).toHaveLength(3);
    expect(list[0]).toBe(KILLER_QUESTION);
  });
  it("이미 물은 질문은 빠지고 채워진다", () => {
    const list = suggestionsFor("collecting", "open", [KILLER_QUESTION]);
    expect(list).not.toContain(KILLER_QUESTION);
    expect(list).toHaveLength(3);
  });
  it("영업 중 만석이면 돌아간 손님 질문", () => {
    expect(suggestionsFor("operating", "full", [])[0]).toBe("돌아간 손님은 어디로 가요?");
  });
});

describe("factLabels", () => {
  it("아는 fact는 사람 말로, 모르는 fact는 생략", () => {
    expect(
      factLabels([
        "candidate.ratio_1.25",
        "break_even.36088",
        "settle.count_3",
        "unmet.korean_5",
        "zzz.unknown",
      ]),
    ).toEqual([
      "이번 금요일 지하철 승차는 평소의 1.25배예요",
      "손익 기준은 약 3만 6천 원이에요",
      "3곳이 모여 열 수 있어요",
      "한식을 찾다 못 찾은 손님 5팀",
    ]);
  });
});
