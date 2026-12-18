import { useSession, type SessionState } from "./store";

const JOIN_LOCK = "night-street.join";

export function readSharedSession(): SessionState {
  void useSession.persist.rehydrate();
  return useSession.getState();
}

export async function joinOneAtATime<T>(join: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return join();
  return navigator.locks.request(JOIN_LOCK, join);
}
