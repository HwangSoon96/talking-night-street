import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SavedDock } from "@/app/owner/_pledge/SavedStep";
import { SAVED_PLEDGE_SELECTOR } from "@/app/owner/_pledge/savedPledgeMark";
import { LEFT_AFTER_SCROLL_MS, useAdvanceAfterReading } from "./useAdvanceAfterReading";

const READING_MS = 5_000;

function Stage({ enabled = true, onAdvance }: { enabled?: boolean; onAdvance: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const progress = useAdvanceAfterReading({
    stage,
    enabled,
    selector: SAVED_PLEDGE_SELECTOR,
    readingMs: READING_MS,
    onAdvance,
  });
  return (
    <div ref={stage}>
      <output>{progress ?? "멈춤"}</output>
      <div data-beam="owner">
        <iframe title="사장님 화면" />
      </div>
    </div>
  );
}

const onAdvance = vi.fn<() => void>();

const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function openStage(enabled = true) {
  const view = render(<Stage enabled={enabled} onAdvance={onAdvance} />);
  const page = view.container.querySelector("iframe")!.contentDocument!;
  const saved = render(<SavedDock onRevise={() => undefined} />).container.innerHTML;
  page.body.innerHTML = saved;
  return { ...view, page, saved };
}

beforeEach(() => {
  onAdvance.mockClear();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("저장한 약속을 읽은 뒤 넘어가기", () => {
  it("읽을 시간이 지나면 한 번만 넘어간다", () => {
    openStage();
    pass(READING_MS - 500);
    expect(onAdvance).not.toHaveBeenCalled();
    pass(READING_MS * 3);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("사장님이 조건을 다시 고치는 동안은 기다리고, 저장 화면이 돌아오면 처음부터 센다", () => {
    const { page, saved } = openStage();
    pass(READING_MS / 2);
    page.body.innerHTML = "";
    pass(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
    page.body.innerHTML = saved;
    pass(READING_MS - 500);
    expect(onAdvance).not.toHaveBeenCalled();
    pass(1000);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("골목에게 묻는 창이 열려 있으면 넘어가지 않는다", () => {
    const { page } = openStage();
    page.body.insertAdjacentHTML("beforeend", '<div role="dialog"></div>');
    pass(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
  });

  it("사장님이 화면을 누르면 시간을 다시 센다", () => {
    const { page } = openStage();
    pass(READING_MS - 1000);
    page.dispatchEvent(new Event("click"));
    pass(READING_MS - 1000);
    expect(onAdvance).not.toHaveBeenCalled();
    pass(1500);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it.each(["wheel", "touchmove", "pointerdown"])(
    "%s로 스크롤하면 처음으로 돌아가지 않고 1초만 남긴다",
    (scroll) => {
      const { page } = openStage();
      pass(READING_MS - 500);
      page.dispatchEvent(new Event(scroll));
      page.dispatchEvent(new Event(scroll));
      pass(LEFT_AFTER_SCROLL_MS - 250);
      expect(onAdvance).not.toHaveBeenCalled();
      pass(500);
      expect(onAdvance).toHaveBeenCalledTimes(1);
    },
  );

  it("남은 시간이 넉넉할 때 스크롤하면 시간이 되돌아가지 않는다", () => {
    const { page } = openStage();
    pass(READING_MS / 2);
    page.dispatchEvent(new Event("wheel"));
    pass(READING_MS / 2 + 250);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("지난 만큼을 0에서 1까지 알리고, 고치는 동안에는 알리지 않는다", () => {
    const { page, container } = openStage();
    const shown = () => container.querySelector("output")?.textContent;
    pass(250);
    expect(shown()).toBe("0");
    pass(3000);
    expect(shown()).toBe("0.6");
    page.body.innerHTML = "";
    pass(250);
    expect(shown()).toBe("멈춤");
  });

  it("꺼 두면 넘어가지 않는다", () => {
    openStage(false);
    pass(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
  });
});
