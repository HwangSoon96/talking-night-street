import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { Snapshot } from "@/app/_shared/api/types";
import { DEMO_OWNER_SHOP, useSession } from "@/app/_shared/session/store";
import { raiseCrowd } from "./playScene";

export function useCrowdOnOpening(snapshot: Snapshot, busy: boolean) {
  const queryClient = useQueryClient();
  const raisedTonight = useRef(false);

  useEffect(() => {
    if (snapshot.phase !== "operating") {
      raisedTonight.current = false;
      return;
    }
    const opened = snapshot.shops.some(
      (shop) => shop.id === DEMO_OWNER_SHOP && shop.state === "open",
    );
    if (!opened || busy || snapshot.stopped || raisedTonight.current) return;
    raisedTonight.current = true;
    const { spaceId } = useSession.getState();
    raiseCrowd().then(
      () => queryClient.invalidateQueries({ queryKey: [spaceId] }),
      () => {
        raisedTonight.current = false;
      },
    );
  }, [snapshot, busy, queryClient]);
}
