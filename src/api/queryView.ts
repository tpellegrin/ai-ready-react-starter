import type { UseQueryResult } from '@tanstack/react-query';

import { isAccessLostError } from './http';

export type QueryView<TData> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | {
      status: 'ready';
      data: TData;
      /** A read is running: a refresh, or new criteria over the last result. */
      isUpdating: boolean;
      /** Why the last refresh failed, or null. `data` may be out of date. */
      refreshError: unknown;
    };

/**
 * What a screen may show for a query. One answer for every data screen, so
 * they all recover the same way:
 *
 * - Nothing loaded yet: `loading`, or `error` (offer a retry).
 * - A refresh failed: still `ready`, with `refreshError`. Useful data stays
 *   on screen; say it may be out of date and offer a retry, which only
 *   reads (OutdatedNotice).
 * - Access was lost or the record is gone (401, 403, 404, 410): `error`,
 *   even with data in the cache. Content the server no longer grants is
 *   never shown.
 */
export const describeQuery = <TData>(
  query: Pick<
    UseQueryResult<TData>,
    'data' | 'error' | 'isFetching' | 'isPlaceholderData'
  >,
): QueryView<TData> => {
  const { data, error, isFetching, isPlaceholderData } = query;
  if (error && (data === undefined || isAccessLostError(error))) {
    return { status: 'error', error };
  }
  if (data === undefined) return { status: 'loading' };
  return {
    status: 'ready',
    data,
    isUpdating: isFetching || isPlaceholderData,
    refreshError: error ?? null,
  };
};
