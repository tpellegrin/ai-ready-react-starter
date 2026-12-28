import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { apiClient } from 'api/client';
import { useConfirmedWrite } from 'api/writes';

/** In the feature: model.ts */
const itemSchema = z.object({ id: z.string(), name: z.string() });
type Item = z.infer<typeof itemSchema>;

/** api.ts: every request names the shape its answer must have. */
const fetchItems = (signal: AbortSignal) =>
  apiClient.request({ path: '/items', schema: z.array(itemSchema), signal });
const renameItem = ({ id, name }: Item) =>
  apiClient.request({
    method: 'PATCH',
    path: `/items/${encodeURIComponent(id)}`,
    body: { name },
    schema: itemSchema,
  });

/** queries.ts: read with useQuery(itemListQuery()). */
export const itemKeys = {
  all: ['items'] as const,
  lists: () => [...itemKeys.all, 'list'] as const,
};
export const itemListQuery = () =>
  queryOptions({
    queryKey: itemKeys.lists(),
    queryFn: ({ signal }) => fetchItems(signal),
  });

/**
 * Done as soon as the server confirms. Lists refresh in the background; if
 * that fails the write still counts, and nothing sends it again.
 */
export const useRenameItem = () =>
  useConfirmedWrite({
    mutationFn: renameItem,
    reconcile: (queryClient, saved) =>
      queryClient.setQueryData(itemListQuery().queryKey, (items) =>
        items?.map((item) => (item.id === saved.id ? saved : item)),
      ),
    refresh: [itemKeys.lists()],
  });
