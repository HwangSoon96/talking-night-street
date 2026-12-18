import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AlleyStepper } from "./AlleyStepper";
import { distanceOf } from "./alleyScene";
import { SCENES } from "./scenes";

const stepper = (travel: number) => (
  <AlleyStepper current="saved" travel={travel} busy={false} calm clearance={330} />
);

describe("골목길로 보는 지금 때", () => {
  it("모든 때를 순서대로 보여 주기만 하고 누를 것은 없다", () => {
    render(stepper(0));
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
      SCENES.map((scene) => scene.label),
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("다음 때로 흐르는 동안에도 지금 때는 그대로다", () => {
    const { rerender } = render(stepper(0));
    rerender(stepper(0.5));
    const current = screen
      .getAllByRole("listitem")
      .filter((item) => item.getAttribute("aria-current") === "step");
    expect(current.map((item) => item.textContent)).toEqual(["조건 저장"]);
  });

  it.each([660, 780, 1060])("높이 %ipx에서 모든 때가 위에서 아래로 화면 안에 놓인다", (height) => {
    for (const current of SCENES.keys()) {
      const places = SCENES.map((_, order) => distanceOf(order - current, height));
      expect(places).toEqual(places.toSorted((a, b) => a - b));
      expect(places[0]).toBeGreaterThan(-height / 2);
      expect(places.at(-1)).toBeLessThan(height / 2);
    }
  });
});
