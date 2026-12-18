"use client";

import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { ApiError, request } from "./client";
import { useCredentials } from "./credentials";
import { epochLabel, guardedFetch, subscribeEpoch } from "./epochGuard";
import { queryKey, type Resource } from "./keys";
import { POLL_INTERVAL_MS } from "./queryClient";
import type {
  Envelope,
  Guide,
  Message,
  Messages,
  Owner,
  Report,
  ReportArchive,
  Role,
  ShopSummary,
  Snapshot,
} from "./types";

const polling = {
  refetchInterval: POLL_INTERVAL_MS,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
  staleTime: 0,
  structuralSharing: true,
  networkMode: "always",
} as const;

function useGuardedQuery<T>(args: {
  role: Role;
  resource: Resource;
  path: string;
  params?: Record<string, string | undefined>;
  extraKey?: unknown[];
  enabled?: boolean;
}): UseQueryResult<Envelope<T>, ApiError> {
  const queryClient = useQueryClient();
  const session = useCredentials(args.role);
  const key = queryKey(
    session?.spaceId ?? null,
    args.role,
    args.resource,
    ...(args.extraKey ?? []),
  );
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(args.params ?? {})) {
    if (value !== undefined) query.set(name, value);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- 인증 정보와 queryClient는 캐시 키가 아니라 요청 방법이다
  return useQuery<Envelope<T>, ApiError>({
    queryKey: key,
    enabled: Boolean(session) && args.enabled !== false,
    ...polling,
    queryFn: ({ signal }) => {
      if (!session) throw new ApiError(401, "UNAUTHORIZED", "세션이 없어요");
      return guardedFetch(
        () =>
          request<T>("GET", `${args.path}${suffix}`, { credentials: session.credentials, signal }),
        { queryClient, spaceId: session.spaceId, queryKey: key },
      );
    },
  });
}

export function useEpoch(role: Role): string {
  const queryClient = useQueryClient();
  const spaceId = useCredentials(role)?.spaceId ?? "";
  const label = useSyncExternalStore(
    (listener) => subscribeEpoch(queryClient, listener),
    () => epochLabel(queryClient, spaceId),
    () => "",
  );
  return `${spaceId}:${label}`;
}

export function useDemoState() {
  return useGuardedQuery<Snapshot>({ role: "host", resource: "state", path: "/demo/state" });
}

export function useOwner() {
  return useGuardedQuery<Owner>({ role: "owner", resource: "owner", path: "/owner" });
}

export function useGuide(args: { from: string; kind?: string }) {
  const kind = args.kind ?? "any";
  return useGuardedQuery<Guide>({
    role: "guest",
    resource: "guide",
    path: "/guide",
    params: { from: args.from, kind },
    extraKey: [args.from, kind],
  });
}

export function useNightSummary<T extends Report | ShopSummary>(
  role: "office" | "owner",
  night: string | undefined,
  epoch?: number,
) {
  return useGuardedQuery<T>({
    role,
    resource: "summary",
    path: "/night-summary",
    params: { night, epoch: epoch?.toString() },
    extraKey: [night ?? "", epoch ?? "current"],
  });
}

export function useReportArchive() {
  return useGuardedQuery<ReportArchive>({
    role: "office",
    resource: "archive",
    path: "/night-reports",
  });
}

function mergeMessages(previous: Message[], incoming: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const message of [...previous, ...incoming]) byId.set(message.message_id, message);
  return [...byId.values()].sort((a, b) => a.seq - b.seq);
}

function sorted(envelope: Envelope<Messages>): Envelope<Messages> {
  return { ...envelope, data: { ...envelope.data, items: mergeMessages([], envelope.data.items) } };
}

export function useMessages(role: "owner" | "guest"): {
  messages: Message[];
  latest: Message | undefined;
  isPending: boolean;
} {
  const queryClient = useQueryClient();
  const session = useCredentials(role);
  const key = queryKey(session?.spaceId ?? null, role, "messages");
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- 인증 정보와 queryClient는 캐시 키가 아니라 요청 방법이다
  const query = useQuery<Envelope<Messages>, ApiError>({
    queryKey: key,
    enabled: Boolean(session),
    ...polling,
    queryFn: ({ signal }) => {
      if (!session) throw new ApiError(401, "UNAUTHORIZED", "세션이 없어요");
      const fetchAfter = (after: number) =>
        request<Messages>("GET", `/agent/messages?after=${after}`, {
          credentials: session.credentials,
          signal,
        });
      return guardedFetch(
        async () => {
          const previous = queryClient.getQueryData<Envelope<Messages>>(key);
          const first = await fetchAfter(previous?.data.next_seq ?? 0);
          if (!previous) return sorted(first);
          if (first.epoch !== previous.epoch)
            return sorted(first.epoch > previous.epoch ? await fetchAfter(0) : first);
          return {
            ...first,
            data: {
              items: mergeMessages(previous.data.items, first.data.items),
              next_seq: Math.max(previous.data.next_seq, first.data.next_seq),
            },
          };
        },
        { queryClient, spaceId: session.spaceId, queryKey: key, compareVersion: false },
      );
    },
  });
  const messages = query.data?.data.items ?? [];
  return { messages, latest: messages.at(-1), isPending: query.isPending };
}
