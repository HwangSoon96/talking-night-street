import { describe, expect, it } from "vitest";
import { clockLabel, josa, kindLabel, SHOP_NAMES, wonLabel } from "./format";

describe("clockLabel", () => {
  it("24시간제 시각을 12시간제 글로 바꾼다", () => {
    expect(clockLabel("23:30")).toBe("11시 30분");
    expect(clockLabel("10:31")).toBe("10시 31분");
    expect(clockLabel("12:05")).toBe("12시 5분");
  });

  it("자정 직후는 12시로 읽는다", () => {
    expect(clockLabel("00:01")).toBe("12시 1분");
  });

  it("정각에는 분을 붙이지 않는다", () => {
    expect(clockLabel("23:00")).toBe("11시");
  });

  it("UTC 시각은 서울 시각으로 바꾼다", () => {
    expect(clockLabel("2026-12-19T14:30:00Z")).toBe("11시 30분");
    expect(clockLabel("2026-12-19T14:30:00+00:00")).toBe("11시 30분");
  });

  it("오프셋이 있는 시각도 서울 시각으로 읽는다", () => {
    expect(clockLabel("2026-12-19T23:30:00+09:00")).toBe("11시 30분");
  });
});

describe("wonLabel", () => {
  it("천 원 단위로 어림해서 읽는다", () => {
    expect(wonLabel(36088)).toBe("약 3만 6천 원");
    expect(wonLabel(40000)).toBe("약 4만 원");
    expect(wonLabel(8000)).toBe("약 8천 원");
    expect(wonLabel(125400)).toBe("약 12만 5천 원");
  });

  it("0원은 어림하지 않는다", () => {
    expect(wonLabel(0)).toBe("0원");
  });
});

describe("josa", () => {
  it("받침이 있으면 앞 조사를 쓴다", () => {
    expect(josa("음료 1잔", "을", "를")).toBe("음료 1잔을");
    expect(josa("한식집", "이", "가")).toBe("한식집이");
  });

  it("받침이 없으면 뒤 조사를 쓴다", () => {
    expect(josa("카페", "이", "가")).toBe("카페가");
    expect(josa("국수", "을", "를")).toBe("국수를");
  });
});

describe("kindLabel", () => {
  it("종류 코드를 한글로 바꾼다", () => {
    expect(kindLabel("korean")).toBe("한식");
    expect(kindLabel("noodle")).toBe("국수");
    expect(kindLabel("snack")).toBe("분식");
    expect(kindLabel("cafe")).toBe("카페");
  });

  it("모르는 종류는 그대로 돌려준다", () => {
    expect(kindLabel("bar")).toBe("bar");
  });
});

describe("SHOP_NAMES", () => {
  it("네 가게의 표시 이름이 있다", () => {
    expect(Object.keys(SHOP_NAMES).sort()).toEqual(["C", "H", "N", "S"]);
    expect(SHOP_NAMES.H).toEqual({ name: "달밤한식당", kind: "korean" });
  });
});
