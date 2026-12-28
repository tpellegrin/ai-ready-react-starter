import { apiClient } from 'api/client';
import { emptyResponse, isApiError } from 'api/http';
import { formatSort } from 'globals/navigation/searchCriteria';

import {
  customerPageSchema,
  invoicePageSchema,
  invoiceSchema,
  PAGE_SIZE,
  type InvoiceCriteria,
  type InvoiceInput,
} from './model';

/**
 * Endpoints of this feature. Each call names the schema its response must
 * match and passes the AbortSignal through, so query cancellation aborts it.
 */
const path = '/invoices';
const recordPath = (id: string) => `${path}/${encodeURIComponent(id)}`;

export const fetchInvoicePage = (
  { q, status, sort, page }: InvoiceCriteria,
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
    schema: invoicePageSchema,
    signal,
  });

export const fetchInvoice = (id: string, signal?: AbortSignal) =>
  apiClient.request({
    path: recordPath(id),
    schema: invoiceSchema,
    signal,
  });

export const createInvoice = (input: InvoiceInput) =>
  apiClient.request({
    method: 'POST',
    path,
    body: input,
    schema: invoiceSchema,
  });

export const updateInvoice = (id: string, input: InvoiceInput) =>
  apiClient.request({
    method: 'PUT',
    path: recordPath(id),
    body: input,
    schema: invoiceSchema,
  });

/**
 * A record that is already gone counts as deleted: another tab was faster,
 * or the first answer got lost and this is the second try.
 */
export const deleteInvoice = async (id: string): Promise<void> => {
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

/** The best matches of thousands; '' for the ones used last. */
export const searchCustomers = (term: string, signal?: AbortSignal) =>
  apiClient.request({
    path: '/customers',
    query: { q: term || undefined, limit: 20 },
    schema: customerPageSchema,
    signal,
  });
