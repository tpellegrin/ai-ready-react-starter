import { apiClient } from 'api/client';
import { emptyResponse, isApiError } from 'api/http';

import {
  resourceListSchema,
  resourceSchema,
  type Resource,
  type ResourceFilter,
  type ResourceInput,
} from './model';

/**
 * Resource endpoints. Each call names the schema its response must match,
 * and passes the AbortSignal through so query cancellation aborts requests.
 */
export const fetchResources = async (
  filter: ResourceFilter,
  signal?: AbortSignal,
): Promise<Resource[]> => {
  const { items } = await apiClient.request({
    path: '/resources',
    query: { status: filter === 'all' ? undefined : filter },
    schema: resourceListSchema,
    signal,
  });
  return items;
};

export const createResource = (input: ResourceInput) =>
  apiClient.request({
    method: 'POST',
    path: '/resources',
    body: input,
    schema: resourceSchema,
  });

export const updateResource = (id: string, input: ResourceInput) =>
  apiClient.request({
    method: 'PUT',
    path: `/resources/${encodeURIComponent(id)}`,
    body: input,
    schema: resourceSchema,
  });

/**
 * A resource that is already gone counts as deleted: another tab was
 * faster, or the first answer got lost and this is the second try.
 */
export const deleteResource = async (id: string): Promise<void> => {
  try {
    await apiClient.request({
      method: 'DELETE',
      path: `/resources/${encodeURIComponent(id)}`,
      schema: emptyResponse,
    });
  } catch (error) {
    if (!isApiError(error) || error.status !== 404) throw error;
  }
};
