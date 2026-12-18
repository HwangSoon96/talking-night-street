import { useSyncExternalStore } from "react";

const SHOW_IN_TAB_KEY = "night-street.show";
const OPENED = "opened";
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const isOpened = () => window.sessionStorage.getItem(SHOW_IN_TAB_KEY) === OPENED;

export function openShowInTab(): void {
  window.sessionStorage.setItem(SHOW_IN_TAB_KEY, OPENED);
  for (const listener of listeners) listener();
}

export function useShowOpenedInTab(): boolean {
  return useSyncExternalStore(subscribe, isOpened, () => false);
}
