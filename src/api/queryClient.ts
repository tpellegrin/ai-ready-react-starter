import { QueryClient, type DefaultOptions } from '@tanstack/react-query';

import { isRetryableError } from './http';

const MAX_QUERY_RETRIES = 2;

/**
 * Bounded retry policy for queries: retry only failures that retrying can fix
 * (connectivity, 408/429, 5xx), at most twice. Mutations are never retried
 * automatically (they may not be idempotent).
 */
export const shouldRetryQuery = (failureCount: number, error: unknown) =>
  failureCount < MAX_QUERY_RETRIES && isRetryableError(error);

/**
 * `networkMode: 'always'`: requests are always attempted. By default
 * TanStack Query pauses them while the browser reports being offline, which
 * looks like endless loading or saving; here they fail as network errors
 * that the UI explains and lets the user retry. Reconnecting still refreshes
 * stale reads.
 */
export const queryClientDefaults: DefaultOptions = {
  queries: {
    networkMode: 'always',
    retry: shouldRetryQuery,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  },
  mutations: {
    networkMode: 'always',
    retry: false,
  },
};

/** One client per app (created in main.tsx); tests create their own. */
export const createQueryClient = () =>
  new QueryClient({ defaultOptions: queryClientDefaults });

const generations = new WeakMap<QueryClient, number>();

/**
 * Identifies whose data the cache holds: it changes at every session
 * boundary, so work started for one identity can tell that it is over.
 */
export const cacheGeneration = (queryClient: QueryClient): number =>
  generations.get(queryClient) ?? 0;

/**
 * Session boundary: drop everything cached for the previous identity.
 * `clear()` removes every query and mutation; removing a query cancels its
 * in-flight fetch and aborts the signal passed to the query function, so a
 * late response from the previous session can never repopulate the cache.
 * Writes still in flight are not cancelled (they may be saved already);
 * useConfirmedWrite drops their results instead.
 */
export const resetSessionCache = (queryClient: QueryClient) => {
  generations.set(queryClient, cacheGeneration(queryClient) + 1);
  queryClient.clear();
};
