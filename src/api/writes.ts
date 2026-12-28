import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';

import { reportUnexpectedError, runDetached } from 'utils/async';

import { isApiError, isOutcomeUnknownError } from './http';
import { cacheGeneration } from './queryClient';

/**
 * What is on screen may not be what is stored: the answer got lost, or the
 * server refused because the record has changed or is gone.
 */
const leavesDoubt = (error: unknown) =>
  isOutcomeUnknownError(error) ||
  (isApiError(error) && [404, 409, 410, 412].includes(error.status ?? 0));

type ConfirmedWrite<TResult, TVariables> = {
  mutationFn: (variables: TVariables) => Promise<TResult>;
  /**
   * Put what the server confirmed into cached reads, where that is certain:
   * the saved record in its detail query, an edited row in loaded lists.
   * Leave out what only the server knows (which page a new row lands on).
   */
  reconcile?:
    | ((
        queryClient: QueryClient,
        result: TResult,
        variables: TVariables,
      ) => void)
    | undefined;
  /** Reads to fetch again in the background, by query key prefix. */
  refresh?: readonly QueryKey[] | undefined;
};

/**
 * A mutation that is done when the server confirms it.
 *
 * TanStack Query's `invalidateQueries` promise says nothing about fresh
 * data: it resolves when the refetches settle, also when they failed, and
 * waits for their retries. Awaiting it in `onSuccess` therefore keeps a
 * saved form pending for seconds and still may leave old data. Here a
 * confirmed write settles immediately, its result is reconciled into the
 * cache, and the affected reads refresh in the background; if that fails,
 * screens show their data as possibly outdated (describeQuery) with a retry
 * that only reads. The write is never sent again.
 *
 * - No answer (timeout, unreadable response) means the outcome is unknown,
 *   and a conflict (409) that somebody else was faster. Everything under the
 *   first part of the `refresh` keys is read again, the open record as well,
 *   so people see how it is now before they try again.
 * - A result that arrives after the session changed is dropped: it belongs
 *   to the previous identity.
 */
export const useConfirmedWrite = <TResult, TVariables = void>({
  mutationFn,
  reconcile,
  refresh = [],
}: ConfirmedWrite<TResult, TVariables>) => {
  const queryClient = useQueryClient();
  const readAgain = (queryKeys: readonly QueryKey[]) => {
    for (const queryKey of queryKeys) {
      runDetached(queryClient.invalidateQueries({ queryKey }));
    }
  };
  return useMutation({
    mutationFn,
    onMutate: () => cacheGeneration(queryClient),
    onSuccess: (result, variables, generation) => {
      if (generation !== cacheGeneration(queryClient)) return;
      try {
        reconcile?.(queryClient, result, variables);
      } catch (error) {
        // The write is saved; a bug here must not report it as failed.
        reportUnexpectedError(error);
      }
      readAgain(refresh);
    },
    onError: (error, _variables, generation) => {
      if (generation === cacheGeneration(queryClient) && leavesDoubt(error)) {
        readAgain(refresh.map((queryKey) => queryKey.slice(0, 1)));
      }
    },
  });
};

/**
 * Drops a deleted record's query without disturbing a page that still shows
 * it: now if nothing uses it, otherwise when the last user unmounts (a page
 * stays mounted while it animates out). Opening the record again then asks
 * the server instead of showing the deleted content.
 */
export const forgetWhenUnused = (
  queryClient: QueryClient,
  queryKey: QueryKey,
) => {
  const cache = queryClient.getQueryCache();
  const query = cache.find({ queryKey, exact: true });
  if (!query) return;
  if (query.getObserversCount() === 0) {
    cache.remove(query);
    return;
  }
  const stop = cache.subscribe((event) => {
    if (event.query !== query) return;
    if (event.type === 'removed') {
      stop();
    } else if (
      event.type === 'observerRemoved' &&
      query.getObserversCount() === 0
    ) {
      stop();
      cache.remove(query);
    }
  });
};
