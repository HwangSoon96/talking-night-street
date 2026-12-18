"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiError, request } from "@/app/_shared/api/client";
import { observeEpoch } from "@/app/_shared/api/epochGuard";
import type { Joined, Role } from "@/app/_shared/api/types";
import { useSession, type SessionState } from "./store";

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

function hasUsableSession(state: SessionState, role: Role, shopId: string | undefined): boolean {
  const session = state.sessions[role];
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
  const attempt = (async () => {
    const { deviceId } = useSession.getState();
    const joined = await request<Joined>("POST", "/demo/join", {
      credentials: { spaceId: target.spaceId, deviceId, token: "" },
      body: { invite: target.invite, role: target.role, shop_id: target.shopId },
    });
    const { saveSession, setInvite } = useSession.getState();
    saveSession(target.role, joined.data.space, {
      token: joined.data.role_token,
      shopId: joined.data.shop_id,
    });
    setInvite(target.invite);
    observeEpoch(queryClient, joined.data.space, joined.epoch);
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, attempt);
  return attempt;
}

function decideJoin(role: Role, shopId: string | undefined): JoinTarget | "ready" | "missing" {
  const state = useSession.getState();
  const params = new URLSearchParams(window.location.search);
  const urlSpace = params.get("space");
  const urlInvite = params.get("invite");
  const shop = role === "owner" ? (shopId ?? null) : null;
  if (
    urlSpace &&
    urlInvite &&
    (urlSpace !== state.spaceId || !hasUsableSession(state, role, shopId))
  ) {
    return { spaceId: urlSpace, invite: urlInvite, role, shopId: shop };
  }
  if (hasUsableSession(state, role, shopId)) return "ready";
  if (role !== "host" && state.spaceId && state.guestInvite) {
    return { spaceId: state.spaceId, invite: state.guestInvite, role, shopId: shop };
  }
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
  const sessionKey = useSession((state) =>
    [
      state.spaceId,
      state.guestInvite,
      state.sessions[role]?.token,
      state.sessions[role]?.shopId,
    ].join("|"),
  );
  const [failure, setFailure] = useState<{ runKey: string; expired: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runKey = `${sessionKey}|${attempt}`;
  const decision = typeof window === "undefined" ? "missing" : decideJoin(role, shopId);

  useEffect(() => {
    const target = decideJoin(role, shopId);
    if (target === "ready" || target === "missing") return;
    join(queryClient, target).then(
      () => window.history.replaceState(window.history.state, "", withoutJoinParams()),
      (error: unknown) => setFailure({ runKey, expired: isRejectedInvite(error) }),
    );
  }, [queryClient, role, shopId, sessionKey, runKey]);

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
