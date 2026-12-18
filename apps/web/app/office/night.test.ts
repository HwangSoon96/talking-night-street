import { describe, expect, it } from "vitest";
import { nightLabel, pastReportParser, reportLabel } from "./night";

describe("밤의 이름", () => {
  it("날짜를 요일까지 읽는다", () => {
    expect(nightLabel("2026-12-25")).toBe("12월 25일 금요일 밤");
    expect(nightLabel("2027-01-01")).toBe("1월 1일 금요일 밤");
  });

  it("같은 날짜의 보고서는 회차로 구분한다", () => {
    expect(reportLabel({ night: "2026-12-25", epoch: 1 })).toBe("12월 25일 금요일 밤, 1회차");
  });
});

describe("주소에 적힌 지난 보고서", () => {
  it("적은 값을 그대로 다시 읽는다", () => {
    const past = { night: "2026-12-25", epoch: 12 };
    expect(pastReportParser.parse(pastReportParser.serialize(past))).toEqual(past);
  });

  it.each(["", "1", "2026-12-25", "2026-12-25.0", "2026-13-40.1", "어제.1"])(
    "읽을 수 없는 값 %j은 고르지 않은 것으로 본다",
    (value) => {
      expect(pastReportParser.parse(value)).toBeNull();
    },
  );
});
