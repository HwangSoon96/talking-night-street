import type { SessionState } from "@/app/_shared/session/store";

export const BASE = "http://localhost:8000/api";

export const signedIn: Partial<SessionState> = {
  spaceId: "sp1",
  guestInvite: "inv1",
  ownerInvites: { N: "own-N", S: "own-S", C: "own-C", H: "own-H" },
  officeInvite: "off1",
  deviceId: "dev1",
  sessions: {
    host: { token: "host-tok", shopId: null },
    owner: { token: "owner-tok", shopId: "N" },
    guest: { token: "guest-tok", shopId: null },
    office: { token: "office-tok", shopId: null },
  },
};

export function envelope<T>(data: T, epoch = 1, version = 1) {
  return { epoch, version, now: "2026-12-25T21:00:00+09:00", data };
}

export function marker(data: unknown): string {
  return (data as { marker: string }).marker;
}
