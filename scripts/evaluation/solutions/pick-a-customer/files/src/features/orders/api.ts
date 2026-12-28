import { apiClient } from 'api/client';

import { customerMatchesSchema, orderSchema, type OrderInput } from './model';

/** The best matches of thousands. */
export const searchCustomers = (term: string, signal?: AbortSignal) =>
  apiClient.request({
    path: '/customers',
    query: { q: term, limit: 20 },
    schema: customerMatchesSchema,
    signal,
  });

export const createOrder = (input: OrderInput) =>
  apiClient.request({
    method: 'POST',
    path: '/orders',
    body: input,
    schema: orderSchema,
  });
