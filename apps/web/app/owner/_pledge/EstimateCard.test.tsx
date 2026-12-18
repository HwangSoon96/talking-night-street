import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Estimate } from "@/app/_shared/api/types";
import { EstimateCard } from "./EstimateCard";

function estimate(reason: string | null): Estimate {
  return { eligible: false, count: 2, reason, target: 36088, teams: 1, saved: false };
}

const REASON_SENTENCES: [string, RegExp][] = [
  ["insufficient", /함께 열겠다는 집이 아직 모자라요/],
  ["excluded_no_show", /두 번 열지 못하셔서/],
  ["withdrawn", /빠지겠다고 하셔서/],
  ["already_open", /이미 열려 있는 시간이라/],
];

describe("조건 사유", () => {
  it.each(REASON_SENTENCES)("%s 사유를 쉬운 말로 보인다", (reason, sentence) => {
    render(<EstimateCard estimate={estimate(reason)} kind="korean" close="22:00" stale={false} />);
    expect(screen.getByText(sentence)).toBeInTheDocument();
  });

  it("사유가 없으면 이유 줄을 그리지 않는다", () => {
    render(<EstimateCard estimate={estimate(null)} kind="korean" close="22:00" stale={false} />);
    expect(screen.queryByText(/모자라요|빠지겠다고|이미 열려/)).not.toBeInTheDocument();
  });

  it("모르는 사유는 이유 줄을 그리지 않는다", () => {
    render(
      <EstimateCard estimate={estimate("not_enough")} kind="korean" close="22:00" stale={false} />,
    );
    expect(screen.queryByText(/모자라요/)).not.toBeInTheDocument();
  });
});
