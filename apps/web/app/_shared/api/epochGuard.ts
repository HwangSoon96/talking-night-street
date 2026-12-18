import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError } from "./client";
import type { Envelope } from "./types";

type EpochBook = {
  latest: Map<string, number>;
  first: Map<string, number>;
  listeners: Set<() => void>;
};

const books = new WeakMap<QueryClient, EpochBook>();

function bookOf(queryClient: QueryClient): EpochBook {
  const existing = books.get(queryClient);
  if (existing) return existing;
  const created: EpochBook = { latest: new Map(), first: new Map(), listeners: new Set() };
  books.set(queryClient, created);
  return created;
}

function epochsOf(queryClient: QueryClient): Map<string, number> {
  return bookOf(queryClient).latest;
}

export function subscribeEpoch(queryClient: QueryClient, listener: () => void): () => void {
  const { listeners } = bookOf(queryClient);
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function epochLabel(queryClient: QueryClient, spaceId: string): string {
  const { latest, first } = bookOf(queryClient);
  const current = latest.get(spaceId);
  const baseline = first.get(spaceId);
  if (current === undefined || baseline === undefined || current <= baseline) return "";
  return String(current);
}

export function knownEpoch(queryClient: QueryClient, spaceId: string): number {
  return epochsOf(queryClient).get(spaceId) ?? 1;
}

export function observeEpoch(
  queryClient: QueryClient,
  spaceId: string,
  epoch: number,
  except?: QueryKey,
): void {
  const { latest, first, listeners } = bookOf(queryClient);
  const known = latest.get(spaceId);
  if (known === undefined) first.set(spaceId, epoch);
  latest.set(spaceId, Math.max(known ?? 0, epoch));
  if (known === undefined || epoch <= known) return;
  for (const listener of listeners) listener();
  setTimeout(() => {
    void queryClient.invalidateQueries({
      queryKey: [spaceId],
      predicate: (query) => !except || query.queryHash !== hashKey(except),
    });
  }, 0);
}

export type FetchEnvelope<T> = () => Promise<Envelope<T>>;

type GuardedOptions = {
  queryClient: QueryClient;
  spaceId: string;
  queryKey: QueryKey;
  compareVersion?: boolean;
};

const MAX_ATTEMPTS = 2;

export async function guardedFetch<T>(
  fetchEnvelope: FetchEnvelope<T>,
  options: GuardedOptions,
): Promise<Envelope<T>> {
  const { queryClient, spaceId, queryKey, compareVersion = true } = options;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const response = await fetchEnvelope();
    const cached = queryClient.getQueryData<Envelope<T>>(queryKey);
    const known = epochsOf(queryClient).get(spaceId) ?? 0;
    if (response.epoch < known) {
      if (cached && cached.epoch >= known) return cached;
      continue;
    }
    if (
      compareVersion &&
      cached &&
      cached.epoch === response.epoch &&
      response.version < cached.version
    ) {
      return cached;
    }
    observeEpoch(queryClient, spaceId, response.epoch, queryKey);
    return response;
  }
  const cached = queryClient.getQueryData<Envelope<T>>(queryKey);
  if (cached) return cached;
  throw new ApiError(0, "STALE_RESPONSE", "낡은 응답만 받았어요. 잠시 뒤 다시 확인할게요");
}
