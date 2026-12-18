import type { QueryClient } from "@tanstack/react-query";
import { observeEpoch } from "@/app/_shared/api/epochGuard";
import type { Envelope, Snapshot } from "@/app/_shared/api/types";
import { useSession } from "@/app/_shared/session/store";

export async function refreshAfterScene(
  queryClient: QueryClient,
  envelope: Envelope<Snapshot> | undefined,
): Promise<void> {
  const { spaceId } = useSession.getState();
  if (!spaceId) return;
  if (envelope) observeEpoch(queryClient, spaceId, envelope.epoch);
  await queryClient.invalidateQueries({ queryKey: [spaceId] });
}
