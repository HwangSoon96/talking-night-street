"use client";

import {
  useMutationState,
  useQueryClient,
  type Mutation,
  type MutationState,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { useLink } from "@/app/_shared/api/mutations";
import type { Envelope, Linked, ShopId } from "@/app/_shared/api/types";

type ArrivalVariables = { step: "arrive"; from: string; to_shop: ShopId };

export type ArrivalProgress =
  | { status: "waiting" }
  | { status: "sending" }
  | { status: "failed"; retry(): void }
  | { status: "last-night"; arriveNow(): void }
  | { status: "done"; linked: Linked };

function isArrivalAt(shopId: ShopId) {
  return (mutation: Mutation<unknown, Error, unknown, unknown>): boolean => {
    const variables = mutation.state.variables as Partial<ArrivalVariables> | undefined;
    return variables?.step === "arrive" && variables.to_shop === shopId;
  };
}

function isFromThisNight(state: MutationState, epoch: number): boolean {
  if (state.status !== "success") return true;
  const sent = state.data as Envelope<Linked> | undefined;
  return (sent?.epoch ?? 0) >= epoch;
}

export function useArrival(args: {
  shopId: ShopId;
  from: string;
  ready: boolean;
  epoch: number;
}): ArrivalProgress {
  const { shopId, from, ready, epoch } = args;
  const queryClient = useQueryClient();
  const link = useLink();
  const send = link.mutate;
  const attempts = useMutationState({
    filters: { predicate: isArrivalAt(shopId) },
    select: (mutation) => mutation.state,
  });

  useEffect(() => {
    if (!ready) return;
    const alreadySent = queryClient.getMutationCache().findAll({
      predicate: (mutation) => isArrivalAt(shopId)(mutation),
    });
    if (alreadySent.length > 0) return;
    send({ step: "arrive", from, to_shop: shopId });
  }, [ready, queryClient, send, from, shopId]);

  const latest = attempts.filter((attempt) => isFromThisNight(attempt, epoch)).at(-1);
  const linked = (latest?.data as Envelope<Linked> | undefined)?.data;
  if (latest?.status === "success" && linked) return { status: "done", linked };
  if (latest?.status === "error") {
    return {
      status: "failed",
      retry: () => send({ step: "arrive", from, to_shop: shopId }),
    };
  }
  if (latest) return { status: "sending" };
  if (attempts.length > 0) {
    return {
      status: "last-night",
      arriveNow: () => send({ step: "arrive", from, to_shop: shopId }),
    };
  }
  return { status: "waiting" };
}
