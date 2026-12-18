"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Role, Space } from "@/app/_shared/api/types";

export type RoleSession = { token: string; shopId: string | null };

export type SessionState = {
  spaceId: string | null;
  guestInvite: string | null;
  deviceId: string;
  sessions: Partial<Record<Role, RoleSession>>;
  light: boolean;
  openSpace(space: Space): void;
  saveSession(role: Role, spaceId: string, session: RoleSession): void;
  setInvite(invite: string): void;
  clear(): void;
  toggleLight(): void;
};

export const SESSION_STORAGE_KEY = "night-street.session";

export function createId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [hex.slice(0, 4), hex.slice(4, 6), hex.slice(6, 8), hex.slice(8, 10), hex.slice(10)]
    .map((part) => part.join(""))
    .join("-");
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      spaceId: null,
      guestInvite: null,
      deviceId: createId(),
      sessions: {},
      light: false,
      openSpace: (space) =>
        set({
          spaceId: space.space,
          guestInvite: space.guest_invite,
          sessions: { host: { token: space.host_token, shopId: null } },
        }),
      saveSession: (role, spaceId, session) =>
        set((state) =>
          state.spaceId === spaceId
            ? { sessions: { ...state.sessions, [role]: session } }
            : { spaceId, guestInvite: null, sessions: { [role]: session } },
        ),
      setInvite: (invite) => set({ guestInvite: invite }),
      clear: () => set({ spaceId: null, guestInvite: null, sessions: {} }),
      toggleLight: () => set((state) => ({ light: !state.light })),
    }),
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ spaceId, guestInvite, deviceId, sessions, light }) => ({
        spaceId,
        guestInvite,
        deviceId,
        sessions,
        light,
      }),
    },
  ),
);

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === SESSION_STORAGE_KEY) void useSession.persist.rehydrate();
  });
}
