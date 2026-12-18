import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { openedByConsole } from "@/app/_shared/map/walkWindow";
import { besidePhone, useWalkWindow } from "./useWalkWindow";

const HREF = "https://map.kakao.com/link/by/walk/a/b";

function Stage() {
  const stageRef = useRef<HTMLDivElement>(null);
  useWalkWindow(stageRef, true);
  return (
    <div ref={stageRef}>
      <div data-beam="owner" />
      <div data-beam="guest">
        <iframe title="손님 화면" />
      </div>
    </div>
  );
}

function insidePhone() {
  const { getByTitle } = render(<Stage />);
  vi.spyOn(window, "frameElement", "get").mockReturnValue(getByTitle("손님 화면"));
}

const fakeWindow = () => ({ close: vi.fn<() => void>() });

afterEach(() => vi.restoreAllMocks());

it("다음에 누를 휴대폰을 가리지 않는 쪽에 창을 놓는다", () => {
  const screen = { left: 0, right: 1440 };
  expect(besidePhone({ left: 357, right: 617 }, screen, "owner")).toEqual({
    left: 629,
    width: 800,
  });
  expect(besidePhone({ left: 824, right: 1084 }, screen, "guest")).toEqual({
    left: 12,
    width: 800,
  });
  expect(besidePhone({ left: 700, right: 900 }, { left: 0, right: 1180 }, "guest").width).toBe(688);
});

it("조작판 안에서는 카카오맵을 창으로 열고 앞서 연 창을 닫는다", () => {
  insidePhone();
  const [first, second] = [fakeWindow(), fakeWindow()];
  const open = vi
    .spyOn(window, "open")
    .mockReturnValueOnce(first as unknown as Window)
    .mockReturnValueOnce(second as unknown as Window);
  expect(openedByConsole({ href: HREF, shopId: "H" })).toBe(true);
  expect(open).toHaveBeenCalledWith(HREF, "_blank", expect.stringContaining("popup"));
  expect(openedByConsole({ href: HREF, shopId: "N" })).toBe(true);
  expect(first.close).toHaveBeenCalledOnce();
});

it("창이 막히거나 손님 휴대폰에서 바로 열면 원래대로 새 탭을 쓴다", () => {
  expect(openedByConsole({ href: HREF, shopId: "N" })).toBe(false);
  insidePhone();
  vi.spyOn(window, "open").mockReturnValue(null);
  expect(openedByConsole({ href: HREF, shopId: "N" })).toBe(false);
});
