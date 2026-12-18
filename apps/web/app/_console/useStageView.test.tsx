import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CUE_ATTRIBUTE, LOADING_ATTRIBUTE } from "@/app/_shared/ui";
import { useStageView } from "./useStageView";

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const LOADING = `<div ${LOADING_ATTRIBUTE}="true"></div>`;
const button = (cue: string) => `<button ${CUE_ATTRIBUTE}="${cue}"></button>`;

function watchOwner(html: string) {
  document.elementFromPoint ??= () => null;
  const page = document.createElement("main");
  page.innerHTML = html;
  document.body.append(page);
  const stage = document.createElement("div");
  stage.innerHTML = `<div data-beam="owner"><iframe></iframe></div>`;
  Object.defineProperty(stage.querySelector("iframe"), "contentDocument", { value: document });
  const ref = { current: stage };
  const { result } = renderHook(() => useStageView(ref, 0));
  const show = (next: string) => void (page.innerHTML = next);
  const look = () => act(() => vi.advanceTimersByTime(100));
  const seen = () => result.current.owner && Object.keys(result.current.owner.spots);
  return { show, look, seen };
}

it("불러오는 화면이 떠 있는 동안은 아직 보지 못한 것으로 둔다", () => {
  const { show, look, seen } = watchOwner(LOADING);
  look();
  look();
  expect(seen()).toBeNull();
  show(button("apply"));
  look();
  look();
  expect(seen()).toEqual(["apply"]);
});

it("누를 버튼이 다 놓일 때까지 기다려서 안내가 중간에 바뀌지 않는다", () => {
  const { show, look, seen } = watchOwner(button("accept"));
  look();
  expect(seen()).toBeNull();
  show(button("accept") + button("apply"));
  look();
  expect(seen()).toBeNull();
  look();
  expect(seen()).toEqual(["accept", "apply"]);
});

it("문서를 다 받기 전에는 보지 못한 것으로 둔다", () => {
  vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
  const { look, seen } = watchOwner("");
  look();
  look();
  expect(seen()).toBeNull();
});

it("한 번 자리 잡은 뒤에는 화면 안에서 다시 불러와도 계속 본다", () => {
  const { show, look, seen } = watchOwner(button("apply"));
  look();
  look();
  show(LOADING);
  look();
  expect(seen()).toEqual([]);
});
