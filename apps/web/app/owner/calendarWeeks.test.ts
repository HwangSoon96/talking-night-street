import { describe, expect, it } from "vitest";
import { calendarWeeks, daysBetween } from "./calendarWeeks";

const CANDIDATES = ["2026-12-25", "2026-12-26", "2027-01-01", "2027-01-02"];

function marks(today: string, night = "2026-12-25") {
  return Object.fromEntries(
    calendarWeeks(today, night, CANDIDATES)
      .flat()
      .filter((day) => day.mark !== "none")
      .map((day) => [day.date, day.mark]),
  );
}

describe("함께 여는 밤 달력", () => {
  it("월요일부터 두 주를 해를 넘겨 보인다", () => {
    const days = calendarWeeks("2026-12-23", "2026-12-25", CANDIDATES).flat();
    expect(days).toHaveLength(14);
    expect(days[0].date).toBe("2026-12-21");
    expect(days[13].date).toBe("2027-01-03");
  });

  it("정해진 밤, 오늘, 남은 후보일을 구분한다", () => {
    expect(marks("2026-12-23")).toEqual({
      "2026-12-23": "today",
      "2026-12-25": "together",
      "2026-12-26": "candidate",
      "2027-01-01": "candidate",
      "2027-01-02": "candidate",
    });
  });

  it("일요일에도 그 주의 월요일부터 시작하고 남은 날을 센다", () => {
    expect(calendarWeeks("2026-12-20", "2026-12-25", CANDIDATES)[0][0].date).toBe("2026-12-14");
    expect(daysBetween("2026-12-23", "2026-12-25")).toBe(2);
  });
});
