import { keepPreviousData, queryOptions } from '@tanstack/react-query';
// gen:write-start

import {
  // gen:delete-start
  forgetWhenUnused,
  // gen:delete-end
  useConfirmedWrite,
} from 'api/writes';
// gen:write-end

import {
  // gen:write-start
  create__Entity__,
  // gen:write-end
  // gen:delete-start
  delete__Entity__,
  // gen:delete-end
  fetch__Entity__,
  fetch__Entity__Page,
  // gen:write-start
  update__Entity__,
  // gen:write-end
} from './api';
import type {
  __Entity__Criteria,
  // gen:write-start
  __Entity__Input,
  __Entity__Page,
  // gen:write-end
} from './model';

/** Query keys owned by this feature (hierarchical, for invalidation). */
export const __entity__Keys = {
  all: ['__feature_path__'] as const,
  lists: () => [...__entity__Keys.all, 'list'] as const,
  list: (criteria: __Entity__Criteria) =>
    [...__entity__Keys.lists(), criteria] as const,
  record: (id: string) => [...__entity__Keys.all, 'record', id] as const,
};

export const __entity__PageQuery = (criteria: __Entity__Criteria) =>
  queryOptions({
    queryKey: __entity__Keys.list(criteria),
    queryFn: ({ signal }) => fetch__Entity__Page(criteria, signal),
    // The rows on screen stay until the next page or search has loaded.
    placeholderData: keepPreviousData,
  });

export const __entity__Query = (id: string) =>
  queryOptions({
    queryKey: __entity__Keys.record(id),
    queryFn: ({ signal }) => fetch__Entity__(id, signal),
  });
// gen:write-start

/**
 * Create (no id) or update. Done as soon as the server confirms it: the
 * saved record replaces its loaded copies and the lists refresh in the
 * background (only the server knows where a new record belongs).
 */
export const useSave__Entity__ = () =>
  useConfirmedWrite({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string | undefined;
      input: __Entity__Input;
    }) => (id ? update__Entity__(id, input) : create__Entity__(input)),
    reconcile: (queryClient, saved) => {
      queryClient.setQueryData(__entity__Keys.record(saved.id), saved);
      queryClient.setQueriesData<__Entity__Page>(
        { queryKey: __entity__Keys.lists() },
        (page) =>
          page && {
            ...page,
            items: page.items.map((item) =>
              item.id === saved.id ? saved : item,
            ),
          },
      );
    },
    refresh: [__entity__Keys.lists()],
  });
// gen:write-end
// gen:delete-start

export const useDelete__Entity__ = () =>
  useConfirmedWrite({
    mutationFn: (id: string) => delete__Entity__(id),
    reconcile: (queryClient, _nothing, id) => {
      queryClient.setQueriesData<__Entity__Page>(
        { queryKey: __entity__Keys.lists() },
        (page) =>
          page?.items.some((item) => item.id === id)
            ? {
                ...page,
                items: page.items.filter((item) => item.id !== id),
                total: page.total - 1,
              }
            : page,
      );
      forgetWhenUnused(queryClient, __entity__Keys.record(id));
    },
    refresh: [__entity__Keys.lists()],
  });
// gen:delete-end
