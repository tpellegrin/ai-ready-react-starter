import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { forgetWhenUnused, useConfirmedWrite } from 'api/writes';

import {
  createInvoice,
  deleteInvoice,
  fetchInvoice,
  fetchInvoicePage,
  searchCustomers,
  updateInvoice,
} from './api';
import type { InvoiceCriteria, InvoiceInput, InvoicePage } from './model';

/** Query keys owned by this feature (hierarchical, for invalidation). */
export const invoiceKeys = {
  all: ['invoices'] as const,
  lists: () => [...invoiceKeys.all, 'list'] as const,
  list: (criteria: InvoiceCriteria) =>
    [...invoiceKeys.lists(), criteria] as const,
  record: (id: string) => [...invoiceKeys.all, 'record', id] as const,
};

export const invoicePageQuery = (criteria: InvoiceCriteria) =>
  queryOptions({
    queryKey: invoiceKeys.list(criteria),
    queryFn: ({ signal }) => fetchInvoicePage(criteria, signal),
    // The rows on screen stay until the next page or search has loaded.
    placeholderData: keepPreviousData,
  });

export const invoiceQuery = (id: string) =>
  queryOptions({
    queryKey: invoiceKeys.record(id),
    queryFn: ({ signal }) => fetchInvoice(id, signal),
  });

/** What the customer field offers; `null` until it is opened. */
export const customerSearchQuery = (term: string | null) =>
  queryOptions({
    queryKey: ['customers', 'search', term] as const,
    queryFn: ({ signal }) => searchCustomers(term ?? '', signal),
    enabled: term !== null,
    placeholderData: keepPreviousData,
  });

/**
 * Create (no id) or update. Done as soon as the server confirms it: the
 * saved record replaces its loaded copies and the lists refresh in the
 * background (only the server knows where a new record belongs).
 */
export const useSaveInvoice = () =>
  useConfirmedWrite({
    mutationFn: ({
      id,
      input,
    }: {
      id?: string | undefined;
      input: InvoiceInput;
    }) => (id ? updateInvoice(id, input) : createInvoice(input)),
    reconcile: (queryClient, saved) => {
      queryClient.setQueryData(invoiceKeys.record(saved.id), saved);
      queryClient.setQueriesData<InvoicePage>(
        { queryKey: invoiceKeys.lists() },
        (page) =>
          page && {
            ...page,
            items: page.items.map((item) =>
              item.id === saved.id ? saved : item,
            ),
          },
      );
    },
    refresh: [invoiceKeys.lists()],
  });

export const useDeleteInvoice = () =>
  useConfirmedWrite({
    mutationFn: (id: string) => deleteInvoice(id),
    reconcile: (queryClient, _nothing, id) => {
      queryClient.setQueriesData<InvoicePage>(
        { queryKey: invoiceKeys.lists() },
        (page) =>
          page?.items.some((item) => item.id === id)
            ? {
                ...page,
                items: page.items.filter((item) => item.id !== id),
                total: page.total - 1,
              }
            : page,
      );
      forgetWhenUnused(queryClient, invoiceKeys.record(id));
    },
    refresh: [invoiceKeys.lists()],
  });
