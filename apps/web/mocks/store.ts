import { initialState, type MockState } from "./engine";

export const MOCK_STORAGE_KEY = "night-street.mock";

export function readMock(): MockState {
  const raw = window.localStorage.getItem(MOCK_STORAGE_KEY);
  if (!raw) return initialState();
  try {
    return JSON.parse(raw) as MockState;
  } catch {
    return initialState();
  }
}

export function writeMock(state: MockState): void {
  window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(state));
}

export function resetMock(): void {
  window.localStorage.removeItem(MOCK_STORAGE_KEY);
}
