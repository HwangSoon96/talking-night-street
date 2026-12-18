import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiError } from "@/app/_shared/api/client";
import type { Envelope, Snapshot } from "@/app/_shared/api/types";
import { startOver } from "./playScene";
import { refreshAfterScene } from "./refreshAfterScene";

export function useStartOver() {
  const queryClient = useQueryClient();
  return useMutation<Envelope<Snapshot>, ApiError, void>({
    meta: { role: "host" },
    mutationFn: startOver,
    onSettled: (envelope) => refreshAfterScene(queryClient, envelope),
  });
}
