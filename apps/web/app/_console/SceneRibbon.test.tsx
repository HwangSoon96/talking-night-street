import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SceneRibbon } from "./SceneRibbon";

const ribbon = (travel: number) => (
  <SceneRibbon current="saved" travel={travel} disabled={false} onChoose={() => undefined} />
);

describe("때 고르기", () => {
  it("다음 때로 흐르는 동안에도 단추는 한 벌이고 지금 때는 그대로 눌려 있다", () => {
    const { rerender } = render(ribbon(0));
    const names = () => screen.getAllByRole("button").map((button) => button.textContent);
    const still = names();
    rerender(ribbon(0.5));
    expect(names()).toEqual(still);
    expect(screen.getByRole("button", { name: "조건 저장" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "함께 열지 결정" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("고르는 일을 맡기지 않으면 지금 때만 보여 준다", () => {
    render(<SceneRibbon current="saved" disabled={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("조건 저장")).toHaveAttribute("aria-current", "step");
  });
});
