import { useQuery } from "@tanstack/react-query";
import { ApiError, request } from "@/app/_shared/api/client";
import { useCredentials } from "@/app/_shared/api/credentials";
import { queryKey } from "@/app/_shared/api/keys";
import { useOwner } from "@/app/_shared/api/queries";
import type { Estimate, Owner } from "@/app/_shared/api/types";
import { recommend, type Recommendation } from "./recommendation";

export function useRecommendation(owner: Owner): Recommendation | null {
  const session = useCredentials("owner");
  const version = useOwner().data?.version;
  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- 인증 정보와 owner는 version으로 구분한다
  const query = useQuery<Recommendation | null, ApiError>({
    queryKey: queryKey(session?.spaceId ?? null, "owner", "recommendation", version),
    enabled: Boolean(session) && version !== undefined,
    staleTime: Infinity,
    networkMode: "always",
    queryFn: ({ signal }) =>
      recommend(owner, async (input) => {
        const envelope = await request<Estimate>("POST", "/pledge/preview", {
          credentials: session?.credentials,
          body: { ...input, expected_version: version },
          signal,
        });
        return envelope.data;
      }),
  });
  return query.data ?? null;
}
