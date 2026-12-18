"use client";

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { useSession } from "@/app/_shared/session/store";
import { ApiError, request } from "./client";
import { useCredentials } from "./credentials";
import { knownEpoch, observeEpoch } from "./epochGuard";
import { queryKey } from "./keys";
import { useRequestIds } from "./requestIds";
import type {
  Answer,
  Changed,
  Envelope,
  Estimate,
  Linked,
  LinkStep,
  Outcome,
  Pledge,
  Progress,
  Reply,
  Reset,
  Rested,
  Role,
  SearchResult,
  ShopId,
  ShopState,
  Step,
} from "./types";

const REFRESHING_ERRORS: readonly string[] = [
  "STALE_VERSION",
  "STALE_EPOCH",
  "INVALID_PHASE",
  "PLEDGE_CLOSED",
  "SHOP_UNAVAILABLE",
  "GUIDE_STOPPED",
];

type WriteContext = { requestId: string; epoch: number; version: number };

type WriteConfig<Variables> = {
  role: Role;
  path: string;
  body(variables: Variables, context: WriteContext): unknown;
  versionedBy?: "owner";
  refreshes?: boolean;
};

function useWrite<Variables, Result>(
  config: WriteConfig<Variables>,
  onSuccess?: (envelope: Envelope<Result>) => void,
): UseMutationResult<Envelope<Result>, ApiError, Variables> {
  const queryClient = useQueryClient();
  const session = useCredentials(config.role);
  const requestIds = useRequestIds();
  const refreshesSpace = config.refreshes !== false;

  return useMutation<Envelope<Result>, ApiError, Variables>({
    meta: { role: config.role },
    retry: 0,
    networkMode: "always",
    mutationFn: async (variables) => {
      if (!session) throw new ApiError(401, "UNAUTHORIZED", "골목에 다시 들어와 주세요");
      const { id, signature } = requestIds.idFor(variables);
      const version = config.versionedBy
        ? (queryClient.getQueryData<Envelope<unknown>>(
            queryKey(session.spaceId, config.role, config.versionedBy),
          )?.version ?? 1)
        : 1;
      const body = config.body(variables, {
        requestId: id,
        epoch: knownEpoch(queryClient, session.spaceId),
        version,
      });
      try {
        const envelope = await request<Result>("POST", config.path, {
          credentials: session.credentials,
          body,
        });
        requestIds.forget();
        return envelope;
      } catch (error) {
        if (error instanceof ApiError && (error.code === "NETWORK" || error.status >= 500))
          requestIds.rememberFailure(signature, id);
        else requestIds.forget();
        throw error;
      }
    },
    onSuccess: (envelope) => {
      if (!session) return;
      observeEpoch(queryClient, session.spaceId, envelope.epoch);
      if (refreshesSpace) void queryClient.invalidateQueries({ queryKey: [session.spaceId] });
      onSuccess?.(envelope);
    },
    onError: (error) => {
      if (!session) return;
      if (REFRESHING_ERRORS.includes(error.code)) {
        void queryClient.invalidateQueries({ queryKey: [session.spaceId] });
      }
    },
  });
}

export function useStep() {
  return useWrite<Step, Progress>({
    role: "host",
    path: "/demo/step",
    body: (step, { requestId, epoch }) => ({ request_id: requestId, epoch, step }),
  });
}

export function useReset() {
  return useWrite<void, Reset>(
    {
      role: "host",
      path: "/demo/reset",
      body: (_none, { requestId, epoch }) => ({ request_id: requestId, epoch }),
    },
    (envelope) => useSession.getState().resetSpace(envelope.data),
  );
}

export type PledgeInput = Omit<Pledge, "expected_version">;

export function usePledgePreview() {
  return useWrite<PledgeInput, Estimate>({
    role: "owner",
    path: "/pledge/preview",
    versionedBy: "owner",
    refreshes: false,
    body: (input, { version }) => ({ ...input, expected_version: version }),
  });
}

export function useSavePledge() {
  return useWrite<PledgeInput, Estimate>({
    role: "owner",
    path: "/pledge",
    versionedBy: "owner",
    body: (input, { requestId, epoch, version }) => ({
      ...input,
      request_id: requestId,
      epoch,
      expected_version: version,
    }),
  });
}

export function useRestPledge() {
  return useWrite<void, Rested>({
    role: "owner",
    path: "/pledge/rest",
    versionedBy: "owner",
    body: (_none, { requestId, epoch, version }) => ({
      request_id: requestId,
      epoch,
      expected_version: version,
    }),
  });
}

export function useChangeShopState() {
  return useWrite<ShopState, Changed>({
    role: "owner",
    path: "/shop-state",
    versionedBy: "owner",
    body: (state, { requestId, epoch, version }) => ({
      request_id: requestId,
      epoch,
      state,
      expected_version: version,
    }),
  });
}

export function useSearch() {
  return useWrite<{ from: string; kind: string }, SearchResult>({
    role: "guest",
    path: "/search",
    body: (input, { requestId, epoch }) => ({ request_id: requestId, epoch, ...input }),
  });
}

export function useLink() {
  return useWrite<{ step: LinkStep; from: string; to_shop: ShopId }, Linked>({
    role: "guest",
    path: "/link",
    body: (input, { requestId, epoch }) => ({ request_id: requestId, epoch, ...input }),
  });
}

export function useRecordSales() {
  return useWrite<{ low: number; high: number }, Outcome>({
    role: "owner",
    path: "/sales",
    body: (input, { requestId, epoch }) => ({ request_id: requestId, epoch, ...input }),
  });
}

export function useChat(role: "owner" | "guest") {
  return useWrite<string, Reply>({
    role,
    path: "/agent/chat",
    body: (text, { requestId, epoch }) => ({ request_id: requestId, epoch, text }),
  });
}

export function useRespond(role: "owner" | "guest") {
  return useWrite<{ message_id: string; action: string }, Answer>({
    role,
    path: "/agent/respond",
    body: (input, { requestId, epoch }) => ({ request_id: requestId, epoch, ...input }),
  });
}

export function useTurnedAway() {
  return useWrite<1 | -1, { total: number }>({
    role: "owner",
    path: "/turned-away",
    body: (delta, { requestId, epoch }) => ({ request_id: requestId, epoch, delta }),
  });
}
