import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PhoneFrame } from "./PhoneFrame";

const ANIMATION_END_IN_JSDOM = "webkitAnimationEnd";

const frame = (blocked: boolean, lit = true) => (
  <PhoneFrame
    name="한식집 사장님"
    title="사장님 화면"
    src="about:blank"
    now="2026-12-25T22:30:00+09:00"
    time="night"
    weather="sun"
    beam="owner"
    blocked={blocked}
    lit={lit}
  />
);

it("차례가 아닌 휴대폰은 누를 수 없고, 차례가 오면 다시 누를 수 있다", () => {
  const { rerender } = render(frame(true));
  expect(screen.getByTitle("사장님 화면")).toHaveAttribute("inert");
  rerender(frame(false));
  expect(screen.getByTitle("사장님 화면")).not.toHaveAttribute("inert");
});

it("대기 중이던 휴대폰은 한 번만 켜지고, 다 켜진 뒤에는 흐려지는 연출로 돌아가지 않는다", () => {
  const { rerender } = render(frame(false, false));
  const page = screen.getByTitle("사장님 화면");
  const phone = page.parentElement;
  fireEvent.load(page);
  rerender(frame(false, true));
  expect(phone).toHaveAttribute("data-power", "waking");
  fireEvent(page, new Event(ANIMATION_END_IN_JSDOM, { bubbles: true }));
  expect(phone).toHaveAttribute("data-power", "on");
});

const loadingFrame = (visit: number, settled: boolean) => (
  <PhoneFrame
    name="한식집 사장님"
    title="사장님 화면"
    src="about:blank"
    now="2026-12-25T22:30:00+09:00"
    time="dusk"
    weather="sun"
    beam="owner"
    visit={visit}
    settled={settled}
  />
);

const phoneOf = () => screen.getByTitle("사장님 화면").parentElement;

it("안쪽 화면이 준비될 때까지 스켈레톤으로 덮고, 준비되면 걷는다", () => {
  const { rerender } = render(loadingFrame(0, false));
  expect(phoneOf()).toHaveAttribute("data-loading", "true");
  rerender(loadingFrame(0, true));
  expect(phoneOf()).not.toHaveAttribute("data-loading");
});

it("한 번 걷힌 스켈레톤은 같은 화면에서 다시 덮이지 않고, 화면을 새로 열면 다시 덮인다", () => {
  const { rerender } = render(loadingFrame(0, true));
  rerender(loadingFrame(0, false));
  expect(phoneOf()).not.toHaveAttribute("data-loading");
  rerender(loadingFrame(1, false));
  expect(phoneOf()).toHaveAttribute("data-loading", "true");
});
