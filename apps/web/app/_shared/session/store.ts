"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { OwnerInvites, Reset, Role, Space } from "@/app/_shared/api/types";

export type RoleSession = { token: string; shopId: string | null };

export const DEMO_OWNER_SHOP = "H";

export type InviteBook = {
  guestInvite: string | null;
  ownerInvites: OwnerInvites | null;
  officeInvite: string | null;
};

export function inviteFor(book: InviteBook, role: Role, shopId?: string): string | null {
  if (role === "guest") return book.guestInvite;
  if (role === "office") return book.officeInvite ?? book.guestInvite;
  if (role !== "owner") return null;
  if (book.ownerInvites) return shopId ? (book.ownerInvites[shopId] ?? null) : null;
  return book.guestInvite;
}

function invitesOf(source: Space | Reset): InviteBook {
  return {
    guestInvite: source.guest_invite,
    ownerInvites: source.owner_invites ?? null,
    officeInvite: source.office_invite ?? null,
  };
}

const NO_INVITES: InviteBook = { guestInvite: null, ownerInvites: null, officeInvite: null };

export type SessionState = InviteBook & {
  spaceId: string | null;
  deviceId: string;
  sessions: Partial<Record<Role, RoleSession>>;
  light: boolean;
  openSpace(space: Space): void;
  saveSession(role: Role, spaceId: string, session: RoleSession): void;
  rememberInvite(role: Role, shopId: string | null, invite: string): void;
  resetSpace(reset: Reset): void;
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
    (setOwnCopy) => {
      const set: typeof setOwnCopy = (change) => {
        void useSession.persist.rehydrate();
        setOwnCopy(change);
      };
      return {
        spaceId: null,
        ...NO_INVITES,
        deviceId: createId(),
        sessions: {},
        light: false,
        openSpace: (space) =>
          set({
            spaceId: space.space,
            ...invitesOf(space),
            sessions: { host: { token: space.host_token, shopId: null } },
          }),
        saveSession: (role, spaceId, session) =>
          set((state) =>
            state.spaceId === spaceId
              ? { sessions: { ...state.sessions, [role]: session } }
              : { spaceId, ...NO_INVITES, sessions: { [role]: session } },
          ),
        rememberInvite: (role, shopId, invite) =>
          set((state) => {
            if (role === "guest") return { guestInvite: invite };
            if (role === "office") return { officeInvite: invite };
            if (role === "owner" && shopId)
              return { ownerInvites: { ...state.ownerInvites, [shopId]: invite } };
            return {};
          }),
        resetSpace: (reset) =>
          set((state) => ({
            ...invitesOf(reset),
            sessions: state.sessions.host ? { host: state.sessions.host } : {},
          })),
        clear: () => set({ spaceId: null, ...NO_INVITES, sessions: {} }),
        toggleLight: () => set((state) => ({ light: !state.light })),
      };
    },
    {
      name: SESSION_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        spaceId,
        guestInvite,
        ownerInvites,
        officeInvite,
        deviceId,
        sessions,
        light,
      }) => ({
        spaceId,
        guestInvite,
        ownerInvites,
        officeInvite,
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
