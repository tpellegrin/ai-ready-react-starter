import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { getErrorMessageKey } from 'api/http';
import { describeQuery } from 'api/queryView';
import { runDetached } from 'utils/async';

import { PAGE_SIZE, type InvoiceCriteria } from '../../model';
import { invoicePageQuery } from '../../queries';

/**
 * Server state lives in TanStack Query and the criteria in the page's
 * address; what the list shows is derived during render.
 */
export const useInvoicesCollection = (
  criteria: InvoiceCriteria,
  onCriteriaChange: (
    patch: Partial<InvoiceCriteria>,
    options: { replace: boolean },
  ) => void,
) => {
  const list = useQuery(invoicePageQuery(criteria));
  // A failed refresh keeps the rows on screen, marked as possibly outdated.
  const view = describeQuery(list);
  const page = view.status === 'ready' ? view.data : null;
  const pageCount = Math.max(1, Math.ceil((page?.total ?? 0) / PAGE_SIZE));

  // A link asks for a page that no longer exists, or its last row is gone:
  // show the last page there is.
  const isPastTheEnd =
    !!page && !page.items.length && page.total > 0 && criteria.page > pageCount;
  useEffect(() => {
    if (isPastTheEnd) onCriteriaChange({ page: pageCount }, { replace: true });
  }, [isPastTheEnd, pageCount, onCriteriaChange]);

  const isFiltered = criteria.q !== '' || criteria.status !== 'all';
  const status = !page
    ? view.status === 'error'
      ? 'error'
      : 'loading'
    : isPastTheEnd
      ? 'loading'
      : page.total > 0
        ? 'ready'
        : isFiltered
          ? 'noMatches'
          : 'empty';

  return {
    status,
    rows: page?.items ?? [],
    total: page?.total ?? null,
    totals: page?.totals ?? null,
    pageCount,
    loadErrorKey:
      view.status === 'error' ? getErrorMessageKey(view.error) : null,
    refreshErrorKey:
      view.status === 'ready' && view.refreshError
        ? getErrorMessageKey(view.refreshError)
        : null,
    isFetching: list.isFetching,
    /** Other rows are loading and will take the place of these. */
    isReplacing: list.isPlaceholderData,
    reload: () => runDetached(list.refetch()),
  };
};
