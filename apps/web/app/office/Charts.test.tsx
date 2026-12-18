import { render } from "@testing-library/react";
import { cloneElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import ArrivalChart from "./ArrivalChart";
import OpenCountChart from "./OpenCountChart";

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: ReactElement<{ width: number; height: number }>;
    }) => cloneElement(children, { width: 400, height: 200 }),
  };
});

describe("상인회 그래프", () => {
  it("가게별 도착 그래프의 그림은 Tab으로 닿지 않고 application 역할이 없다", () => {
    const { container } = render(<ArrivalChart bars={[{ name: "국수집", count: 3 }]} />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector('[role="application"]')).toBeNull();
  });

  it("시간대별 가게 수 그래프의 그림은 Tab으로 닿지 않고 application 역할이 없다", () => {
    const { container } = render(
      <OpenCountChart points={[{ label: "19시", count: 2 }] as never} maxShops={3} />,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector('[role="application"]')).toBeNull();
    expect(container.querySelector('[tabindex]:not([tabindex="-1"])')).toBeNull();
  });
});
