import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReadingSection } from "./ReadingSection";
import { NightSchedule } from "./NightSchedule";
import { NIGHT_TIMELINE, reportOf } from "./report.fixture";

const FINISHED_NOW = "2026-12-26T00:01:00+09:00";

function arrivalRow(name: string): HTMLElement {
  const row = screen.getByRole("rowheader", { name }).closest("tr");
  if (!row) throw new Error(`${name} 행이 없어요`);
  return row;
}

describe("읽을 것: 그림 대신 표로 값을 보인다", () => {
  it("가게별 도착과 가게 수 그림은 Tab으로 닿지 않고 application 역할이 없다", () => {
    const { container } = render(<ReadingSection report={reportOf()} now={FINISHED_NOW} />);
    expect(container.querySelector('[role="application"]')).toBeNull();
    expect(container.querySelector('[tabindex]:not([tabindex="-1"])')).toBeNull();
    expect(
      container.querySelectorAll('[aria-hidden="true"] a, [aria-hidden="true"] button'),
    ).toHaveLength(0);
  });

  it("가게별 도착 네모는 서버가 준 도착 수만큼 처음부터 모두 그려진다", () => {
    render(<ReadingSection report={reportOf()} now={FINISHED_NOW} />);
    expect(arrivalRow("밤골국수").querySelectorAll("i")).toHaveLength(1);
    expect(arrivalRow("골목분식점").querySelectorAll("i")).toHaveLength(0);
    expect(within(arrivalRow("밤골국수")).getByText("1건")).toBeInTheDocument();
  });

  it("10분마다 주문할 수 있던 가게 수를 막대와 표가 같은 값으로 보인다", () => {
    const { container } = render(<ReadingSection report={reportOf()} now={FINISHED_NOW} />);
    const bars = [...container.querySelectorAll("li[data-none] b")].map((bar) => bar.textContent);
    const cells = [
      ...container.querySelectorAll('table[aria-label="시간대별 주문할 수 있던 가게 수"] td'),
    ].map((cell) => cell.textContent);
    expect(bars).toEqual(["1", "1", "1", "2", "2", "1", "1", "1", "1", "1", "0", "0"]);
    expect(cells).toEqual(bars.map((count) => `${count}곳`));
  });

  it("영업 중이면 아직 오지 않은 때는 0이 아니라 아직이에요라고 적는다", () => {
    const { container } = render(
      <ReadingSection report={reportOf({ phase: "operating" })} now="2026-12-25T22:30:00+09:00" />,
    );
    const cells = [
      ...container.querySelectorAll('table[aria-label="시간대별 주문할 수 있던 가게 수"] td'),
    ].map((cell) => cell.textContent);
    expect(cells.slice(4).every((text) => text === "아직이에요")).toBe(true);
    expect(screen.getByRole("heading", { name: "지금까지 기록에서 읽을 것" })).toBeInTheDocument();
  });
});

describe("밤 시간표", () => {
  it("끝난 밤은 인쇄가 언제 찍혀도 값이 맞도록 열린 막대를 처음부터 끝까지 그린다", () => {
    const { container } = render(
      <NightSchedule
        night="2026-12-25"
        report={reportOf()}
        timeline={NIGHT_TIMELINE}
        now={FINISHED_NOW}
        mode="morning"
      />,
    );
    const bars = container.querySelectorAll('[style*="--cut"]');
    expect(bars).toHaveLength(2);
    for (const bar of bars) expect((bar as HTMLElement).style.getPropertyValue("--cut")).toBe("0%");
    expect(container.querySelector('[role="application"]')).toBeNull();
    expect(container.querySelector('[tabindex]:not([tabindex="-1"])')).toBeNull();
  });

  it("영업 중에는 지금 시각까지만 보이고 시각 슬라이더로 옮길 수 있다", () => {
    render(
      <NightSchedule
        night="2026-12-25"
        report={reportOf({ phase: "operating" })}
        timeline={NIGHT_TIMELINE}
        now="2026-12-25T22:30:00+09:00"
        mode="live"
      />,
    );
    const slider = screen.getByRole("slider");
    expect(slider).toHaveAttribute("max", "30");
    expect(slider).toHaveAttribute("aria-valuetext", "10시 30분");
    expect(screen.getByRole("button", { name: "밤 돌려 보기" })).toBeInTheDocument();
  });
});
