import { apiClient } from 'api/client';
// gen:delete-start
import { emptyResponse, isApiError } from 'api/http';
// gen:delete-end
import { formatSort } from 'globals/navigation/searchCriteria';

import {
  __entity__PageSchema,
  __entity__Schema,
  PAGE_SIZE,
  type __Entity__Criteria,
  // gen:write-start
  type __Entity__Input,
  // gen:write-end
} from './model';

/**
 * Endpoints of this feature. Each call names the schema its response must
 * match and passes the AbortSignal through, so query cancellation aborts it.
 */
const path = '/__feature_path__';
const recordPath = (id: string) => `${path}/${encodeURIComponent(id)}`;

export const fetch__Entity__Page = (
  { q, status, sort, page }: __Entity__Criteria,
  signal?: AbortSignal,
) =>
  apiClient.request({
    path,
    query: {
      q: q || undefined,
      status: status === 'all' ? undefined : status,
      sort: formatSort(sort),
      page,
      pageSize: PAGE_SIZE,
    },
    schema: __entity__PageSchema,
    signal,
  });

export const fetch__Entity__ = (id: string, signal?: AbortSignal) =>
  apiClient.request({
    path: recordPath(id),
    schema: __entity__Schema,
    signal,
  });
// gen:write-start

export const create__Entity__ = (input: __Entity__Input) =>
  apiClient.request({
    method: 'POST',
    path,
    body: input,
    schema: __entity__Schema,
  });

export const update__Entity__ = (id: string, input: __Entity__Input) =>
  apiClient.request({
    method: 'PUT',
    path: recordPath(id),
    body: input,
    schema: __entity__Schema,
  });
// gen:write-end
// gen:delete-start

/**
 * A record that is already gone counts as deleted: another tab was faster,
 * or the first answer got lost and this is the second try.
 */
export const delete__Entity__ = async (id: string): Promise<void> => {
  try {
    await apiClient.request({
      method: 'DELETE',
      path: recordPath(id),
      schema: emptyResponse,
    });
  } catch (error) {
    if (!isApiError(error) || error.status !== 404) throw error;
  }
};
// gen:delete-end
