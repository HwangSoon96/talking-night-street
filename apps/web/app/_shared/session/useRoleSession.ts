"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ApiError, request } from "@/app/_shared/api/client";
import { observeEpoch } from "@/app/_shared/api/epochGuard";
import type { Joined, Role } from "@/app/_shared/api/types";
import { forgetClosedSpace, joinOneAtATime, readSharedSession } from "./sharedSession";
import { DEMO_OWNER_SHOP, inviteFor, useSession, type InviteBook, type RoleSession } from "./store";

type Status = "joining" | "ready" | "missing" | "failed";

type JoinTarget = { spaceId: string; invite: string; role: Role; shopId: string | null };

const joinsInFlight = new WeakMap<QueryClient, Map<string, Promise<void>>>();

function joinsOf(queryClient: QueryClient): Map<string, Promise<void>> {
  const existing = joinsInFlight.get(queryClient);
  if (existing) return existing;
  const created = new Map<string, Promise<void>>();
  joinsInFlight.set(queryClient, created);
  return created;
}

type JoinInputs = InviteBook & {
  spaceId: string | null;
  session: RoleSession | undefined;
  search: string;
};

function hasUsableSession(
  session: RoleSession | undefined,
  role: Role,
  shopId: string | undefined,
): boolean {
  if (!session) return false;
  return role !== "owner" || shopId === undefined || session.shopId === shopId;
}

function withoutJoinParams(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("space");
  url.searchParams.delete("invite");
  return `${url.pathname}${url.search}${url.hash}`;
}

async function join(queryClient: QueryClient, target: JoinTarget): Promise<void> {
  const key = `${target.spaceId}|${target.invite}|${target.role}|${target.shopId ?? ""}`;
  const inFlight = joinsOf(queryClient);
  const running = inFlight.get(key);
  if (running) return running;
  const attempt = joinOneAtATime(async () => {
    const shared = readSharedSession();
    const joinedElsewhere =
      shared.spaceId === target.spaceId &&
      hasUsableSession(shared.sessions[target.role], target.role, target.shopId ?? undefined);
    if (joinedElsewhere) return;
    const alreadyStored =
      shared.spaceId === target.spaceId &&
      inviteFor(shared, target.role, target.shopId ?? undefined) === target.invite;
    const { deviceId } = shared;
    const joined = await request<Joined>("POST", "/demo/join", {
      credentials: { spaceId: target.spaceId, deviceId, token: "" },
      body: { invite: target.invite, role: target.role, shop_id: target.shopId },
    });
    const { saveSession, rememberInvite } = useSession.getState();
    saveSession(target.role, joined.data.space, {
      token: joined.data.role_token,
      shopId: joined.data.shop_id,
    });
    if (!alreadyStored) rememberInvite(target.role, joined.data.shop_id, target.invite);
    observeEpoch(queryClient, joined.data.space, joined.epoch);
  }).finally(() => inFlight.delete(key));
  inFlight.set(key, attempt);
  return attempt;
}

export function decideJoin(
  inputs: JoinInputs,
  role: Role,
  shopId: string | undefined,
): JoinTarget | "ready" | "missing" {
  const { spaceId, session, search } = inputs;
  const params = new URLSearchParams(search);
  const urlSpace = params.get("space");
  const urlInvite = params.get("invite");
  const wantedShop = role === "owner" ? (shopId ?? params.get("shop") ?? undefined) : undefined;
  const shop = role === "owner" ? (wantedShop ?? DEMO_OWNER_SHOP) : null;
  const usable = hasUsableSession(session, role, wantedShop);
  if (urlSpace && urlInvite && (urlSpace !== spaceId || !usable)) {
    return { spaceId: urlSpace, invite: urlInvite, role, shopId: shop };
  }
  if (usable) return "ready";
  const invite = role === "host" ? null : inviteFor(inputs, role, shop ?? undefined);
  if (spaceId && invite) return { spaceId, invite, role, shopId: shop };
  return "missing";
}

function isRejectedInvite(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function useRoleSession(
  role: Role,
  shopId?: string,
): { status: Status; expired: boolean; retry(): void } {
  const queryClient = useQueryClient();
  const spaceId = useSession((state) => state.spaceId);
  const guestInvite = useSession((state) => state.guestInvite);
  const ownerInvites = useSession((state) => state.ownerInvites);
  const officeInvite = useSession((state) => state.officeInvite);
  const session = useSession((state) => state.sessions[role]);
  const [search] = useState(() => (typeof window === "undefined" ? "" : window.location.search));
  const [failure, setFailure] = useState<{ runKey: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sessionKey = [
    spaceId,
    guestInvite,
    officeInvite,
    JSON.stringify(ownerInvites),
    session?.token,
    session?.shopId,
  ].join("|");
  const runKey = `${sessionKey}|${attempt}`;
  const decision = useMemo(
    () =>
      decideJoin(
        { spaceId, guestInvite, ownerInvites, officeInvite, session, search },
        role,
        shopId,
      ),
    [spaceId, guestInvite, ownerInvites, officeInvite, session, search, role, shopId],
  );

  useEffect(() => {
    if (decision === "ready" || decision === "missing") return;
    join(queryClient, decision).then(
      () => window.history.replaceState(window.history.state, "", withoutJoinParams()),
      (error: unknown) => {
        forgetClosedSpace(error);
        setFailure({ runKey, expired: isRejectedInvite(error) });
      },
    );
  }, [queryClient, decision, runKey]);

  const failed = failure?.runKey === runKey && decision !== "ready";
  const status: Status = failed
    ? "failed"
    : decision === "ready"
      ? "ready"
      : decision === "missing"
        ? "missing"
        : "joining";
  return {
    status,
    expired: failed && failure.expired,
    retry() {
      setAttempt((count) => count + 1);
    },
  };
}
