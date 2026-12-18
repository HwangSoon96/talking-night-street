import {
  MutationCache,
  QueryCache,
  QueryClient,
  type QueryClientConfig,
} from "@tanstack/react-query";
import { useSession } from "@/app/_shared/session/store";
import type { Role } from "./types";
import { forgetClosedSpace, readSharedSession } from "@/app/_shared/session/sharedSession";
import { ApiError, rejectedCredentialsOf } from "./client";

const ROLES = new Set<string>(["host", "owner", "guest", "office"]);

function isExpiredToken(error: ApiError): boolean {
  return error.status === 401 || error.code === "INVALID_TOKEN";
}

function dropExpiredSession(role: unknown, error: unknown) {
  if (!(error instanceof ApiError) || !isExpiredToken(error)) return;
  if (typeof role !== "string" || !ROLES.has(role)) return;
  const { sessions } = readSharedSession();
  const rejected = rejectedCredentialsOf(error)?.token;
  if (rejected !== undefined && sessions[role as Role]?.token !== rejected) return;
  const rest = { ...sessions };
  delete rest[role as Role];
  useSession.setState({ sessions: rest });
}

function dropRejectedAccess(role: unknown, error: unknown) {
  forgetClosedSpace(error);
  dropExpiredSession(role, error);
}

export const POLL_INTERVAL_MS = 2000;

function retryTransientFailure(failureCount: number, error: Error): boolean {
  const clientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !clientError && failureCount < 2;
}

export function makeQueryClient(options: { retry?: boolean } = {}): QueryClient {
  const config: QueryClientConfig = {
    queryCache: new QueryCache({
      onError: (error, query) => dropRejectedAccess(query.queryKey[1], error),
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) =>
        dropRejectedAccess(mutation.options.meta?.role, error),
    }),
    defaultOptions: {
      queries: {
        staleTime: 0,
        retry: options.retry === false ? false : retryTransientFailure,
        refetchOnWindowFocus: true,
        refetchIntervalInBackground: false,
        structuralSharing: true,
        networkMode: "always",
      },
      mutations: { retry: 0, networkMode: "always" },
    },
  };
  return new QueryClient(config);
}
