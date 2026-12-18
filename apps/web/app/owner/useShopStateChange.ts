"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useChangeShopState } from "@/app/_shared/api/mutations";
import type { ShopState } from "@/app/_shared/api/types";

const REPEAT_GUARD_MS = 900;

export const STALE_VERSION_MESSAGE = "다른 휴대폰에서 먼저 바꿨어요. 지금 상태를 다시 불러왔어요";
export const NETWORK_MESSAGE = "인터넷이 끊겨 손님에게 아직 전해지지 않았어요";

export type ShopStateChange = {
  busy: boolean;
  locked: boolean;
  blocked: boolean;
  pendingState: ShopState | null;
  networkFailure: ShopState | null;
  request(state: ShopState): void;
  retry(): void;
};

export function useShopStateChange(): ShopStateChange {
  const queryClient = useQueryClient();
  const mutation = useChangeShopState();
  const [networkFailure, setNetworkFailure] = useState<ShopState | null>(null);
  const [locked, setLocked] = useState(false);
  const lockRef = useRef(false);
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(unlockTimer.current), []);

  function lock() {
    clearTimeout(unlockTimer.current);
    lockRef.current = true;
    setLocked(true);
    unlockTimer.current = setTimeout(unlock, REPEAT_GUARD_MS);
  }

  function unlock() {
    clearTimeout(unlockTimer.current);
    lockRef.current = false;
    setLocked(false);
  }

  function send(state: ShopState) {
    setNetworkFailure(null);
    lock();
    mutation.mutate(state, {
      onError(error) {
        unlock();
        if (error.code === "NETWORK") setNetworkFailure(state);
        else if (error.code === "STALE_VERSION") toast.error(STALE_VERSION_MESSAGE);
        else if (error.status === 422) void queryClient.invalidateQueries();
        else toast.error("저장하지 못했어요. 한 번 더 눌러 주세요");
      },
    });
  }

  return {
    busy: mutation.isPending,
    locked,
    blocked: mutation.isPending || locked,
    pendingState: mutation.isPending ? (mutation.variables ?? null) : null,
    networkFailure,
    request(state) {
      if (mutation.isPending || lockRef.current) return;
      send(state);
    },
    retry() {
      if (networkFailure && !mutation.isPending) send(networkFailure);
    },
  };
}
