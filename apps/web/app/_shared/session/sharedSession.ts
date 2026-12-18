import { ApiError, rejectedCredentialsOf } from "@/app/_shared/api/client";
import { useSession, type SessionState } from "./store";

const JOIN_LOCK = "night-street.join";

export function readSharedSession(): SessionState {
  void useSession.persist.rehydrate();
  return useSession.getState();
}

export function forgetClosedSpace(error: unknown): void {
  if (!(error instanceof ApiError) || error.code !== "INVALID_SPACE") return;
  const closedSpaceId = rejectedCredentialsOf(error)?.spaceId;
  if (!closedSpaceId || useSession.getState().spaceId !== closedSpaceId) return;
  if (readSharedSession().spaceId === closedSpaceId) useSession.getState().clear();
}

export async function joinOneAtATime<T>(join: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return join();
  return navigator.locks.request(JOIN_LOCK, join);
}
