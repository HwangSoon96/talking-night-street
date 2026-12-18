import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PhoneFrame } from "./PhoneFrame";

const frame = (blocked: boolean) => (
  <PhoneFrame
    name="한식집 사장님"
    title="사장님 화면"
    src="about:blank"
    now="2026-12-25T22:30:00+09:00"
    time="night"
    weather="sun"
    beam="owner"
    blocked={blocked}
  />
);

it("차례가 아닌 휴대폰은 누를 수 없고, 차례가 오면 다시 누를 수 있다", () => {
  const { rerender } = render(frame(true));
  expect(screen.getByTitle("사장님 화면")).toHaveAttribute("inert");
  rerender(frame(false));
  expect(screen.getByTitle("사장님 화면")).not.toHaveAttribute("inert");
});
