import { describe, expect, it } from "vitest";
import { initialState } from "./engine";
import { MOCK_STORAGE_KEY, readMock, resetMock, writeMock } from "./store";

describe("mock 저장소", () => {
  it("저장한 밤을 같은 브라우저에서 다시 읽는다", () => {
    const state = { ...initialState(), space: "demo09", version: 7 };
    writeMock(state);
    expect(window.localStorage.getItem(MOCK_STORAGE_KEY)).toContain("demo09");
    expect(readMock()).toMatchObject({ space: "demo09", version: 7 });
  });

  it("아무것도 없거나 깨졌으면 처음 상태를 준다", () => {
    expect(readMock().space).toBeNull();
    window.localStorage.setItem(MOCK_STORAGE_KEY, "{broken");
    expect(readMock().space).toBeNull();
  });

  it("지난 보고서 칸이 없던 때 저장한 밤도 이어서 읽는다", () => {
    const older = { ...initialState(), space: "demo09", archive: undefined };
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(older));
    expect(readMock()).toMatchObject({ space: "demo09", archive: [] });
  });

  it("resetMock은 저장된 밤을 지운다", () => {
    writeMock({ ...initialState(), space: "demo09" });
    resetMock();
    expect(readMock().space).toBeNull();
  });
});
