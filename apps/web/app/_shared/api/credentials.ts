import { useSession } from "@/app/_shared/session/store";
import type { Credentials } from "./client";
import type { Role } from "./types";

export type RoleCredentials = { spaceId: string; credentials: Credentials; shopId: string | null };

export function useCredentials(role: Role): RoleCredentials | undefined {
  const spaceId = useSession((state) => state.spaceId);
  const deviceId = useSession((state) => state.deviceId);
  const session = useSession((state) => state.sessions[role]);
  if (!spaceId || !session) return undefined;
  return {
    spaceId,
    credentials: { spaceId, deviceId, token: session.token },
    shopId: session.shopId,
  };
}
