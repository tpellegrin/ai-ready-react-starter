import { queryOptions } from '@tanstack/react-query';

import { useConfirmedWrite } from 'api/writes';

import {
  createResource,
  deleteResource,
  fetchResources,
  updateResource,
} from './api';
import type { Resource, ResourceFilter, ResourceInput } from './model';

/**
 * Query keys owned by this feature (no global registry). Hierarchical, so
 * `resourceKeys.lists()` invalidates every filtered list at once.
 */
export const resourceKeys = {
  all: ['resources'] as const,
  lists: () => [...resourceKeys.all, 'list'] as const,
  list: (filter: ResourceFilter) => [...resourceKeys.lists(), filter] as const,
};

export const resourceListQuery = (filter: ResourceFilter) =>
  queryOptions({
    queryKey: resourceKeys.list(filter),
    queryFn: ({ signal }) => fetchResources(filter, signal),
  });

/**
 * Create (no id) or update. Done as soon as the server confirms it: the
 * saved row replaces the loaded one, and the lists refresh in the
 * background (a new row appears where the server sorts it).
 */
export const useSaveResource = () =>
  useConfirmedWrite({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string | undefined;
      input: ResourceInput;
    }) => (id ? updateResource(id, input) : createResource(input)),
    reconcile: (queryClient, saved) =>
      queryClient.setQueriesData<Resource[]>(
        { queryKey: resourceKeys.lists() },
        (items) => items?.map((item) => (item.id === saved.id ? saved : item)),
      ),
    refresh: [resourceKeys.lists()],
  });

export const useDeleteResource = () =>
  useConfirmedWrite({
    mutationFn: (id: string) => deleteResource(id),
    reconcile: (queryClient, _nothing, id) =>
      queryClient.setQueriesData<Resource[]>(
        { queryKey: resourceKeys.lists() },
        (items) => items?.filter((item) => item.id !== id),
      ),
    refresh: [resourceKeys.lists()],
  });
