import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Turn } from "./guidance";
import { BOTH_LIT_MS, useRestingPhone } from "./useRestingPhone";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function start(turn: Turn, shown = true) {
  return renderHook(
    (props: { turn: Turn | null; shown: boolean }) => useRestingPhone(props.turn, props.shown),
    { initialProps: { turn, shown } },
  );
}

it("차례가 바뀌면 두 휴대폰을 함께 밝게 두었다가 쉬는 쪽만 덮는다", () => {
  const { result, rerender } = start("owner");
  pass(BOTH_LIT_MS);
  expect(result.current.resting).toBe("guest");
  rerender({ turn: "guest", shown: true });
  expect(result.current.resting).toBeNull();
  pass(BOTH_LIT_MS - 100);
  expect(result.current.resting).toBeNull();
  pass(100);
  expect(result.current.resting).toBe("owner");
});

it("누를 버튼이 나타나기 전에는 덮지 않는다", () => {
  const { result, rerender } = start("guest", false);
  pass(BOTH_LIT_MS * 3);
  expect(result.current.resting).toBeNull();
  rerender({ turn: "guest", shown: true });
  pass(BOTH_LIT_MS);
  expect(result.current.resting).toBe("owner");
});

it("쉬는 휴대폰을 들여다보면 걷히고, 차례가 바뀌면 다시 덮인다", () => {
  const { result, rerender } = start("owner");
  pass(BOTH_LIT_MS);
  act(() => result.current.peek("guest"));
  expect(result.current.resting).toBeNull();
  act(() => result.current.leave());
  expect(result.current.resting).toBe("guest");
  act(() => result.current.peek("owner"));
  rerender({ turn: "guest", shown: true });
  pass(BOTH_LIT_MS);
  expect(result.current.resting).toBe("owner");
});
