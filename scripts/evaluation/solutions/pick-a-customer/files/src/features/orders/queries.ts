import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import { useConfirmedWrite } from 'api/writes';

import { createOrder, searchCustomers } from './api';

/** What the customer field offers; `null` until somebody opens it. */
export const customerSearchQuery = (term: string | null) =>
  queryOptions({
    queryKey: ['orders', 'customers', term] as const,
    queryFn: ({ signal }) => searchCustomers(term ?? '', signal),
    enabled: term !== null,
    placeholderData: keepPreviousData,
  });

/** No list of orders is loaded anywhere yet, so nothing has to refresh. */
export const useCreateOrder = () =>
  useConfirmedWrite({ mutationFn: createOrder });
