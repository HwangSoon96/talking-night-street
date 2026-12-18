import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { ApiError, request } from "@/app/_shared/api/client";
import type { Envelope, Space } from "@/app/_shared/api/types";
import { useSession } from "./store";

export function useCreateSpace(): UseMutationResult<Envelope<Space>, ApiError, void> {
  return useMutation<Envelope<Space>, ApiError, void>({
    retry: 0,
    networkMode: "always",
    mutationFn: () =>
      request<Space>("POST", "/demo/spaces", {
        credentials: { spaceId: "", deviceId: useSession.getState().deviceId, token: "" },
        body: {},
      }),
    onSuccess: (envelope) => useSession.getState().openSpace(envelope.data),
  });
}
