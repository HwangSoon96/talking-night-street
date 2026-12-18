import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SavedDock } from "@/app/owner/_pledge/SavedStep";
import { READING_MS, useAdvanceAfterReading } from "./useAdvanceAfterReading";

function Stage({ enabled = true, onAdvance }: { enabled?: boolean; onAdvance: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  useAdvanceAfterReading({ stage, enabled, onAdvance });
  return (
    <div ref={stage}>
      <div data-beam="owner">
        <iframe title="사장님 화면" />
      </div>
    </div>
  );
}

const onAdvance = vi.fn<() => void>();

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
    vi.advanceTimersByTime(READING_MS - 500);
    expect(onAdvance).not.toHaveBeenCalled();
    vi.advanceTimersByTime(READING_MS * 3);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("사장님이 조건을 다시 고치는 동안은 기다리고, 저장 화면이 돌아오면 처음부터 센다", () => {
    const { page, saved } = openStage();
    vi.advanceTimersByTime(READING_MS / 2);
    page.body.innerHTML = "";
    vi.advanceTimersByTime(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
    page.body.innerHTML = saved;
    vi.advanceTimersByTime(READING_MS - 500);
    expect(onAdvance).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("골목에게 묻는 창이 열려 있으면 넘어가지 않는다", () => {
    const { page } = openStage();
    page.body.insertAdjacentHTML("beforeend", '<div role="dialog"></div>');
    vi.advanceTimersByTime(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
  });

  it("사장님이 화면을 만지면 시간을 다시 센다", () => {
    const { page } = openStage();
    vi.advanceTimersByTime(READING_MS - 1000);
    page.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(READING_MS - 1000);
    expect(onAdvance).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1500);
    expect(onAdvance).toHaveBeenCalledTimes(1);
  });

  it("꺼 두면 넘어가지 않는다", () => {
    openStage(false);
    vi.advanceTimersByTime(READING_MS * 3);
    expect(onAdvance).not.toHaveBeenCalled();
  });
});
