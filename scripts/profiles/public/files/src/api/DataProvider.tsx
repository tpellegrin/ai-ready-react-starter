import { QueryClientContext, QueryClientProvider } from '@tanstack/react-query';
import { useContext, type ReactNode } from 'react';

import { createQueryClient } from './queryClient';

const queryClient = createQueryClient();

/**
 * The query cache for features that load or send data. Wrap a feature with
 * it where a page uses one (`pnpm gen view --group public --feature` does):
 * its code then loads with that page, and the rest of the website stays
 * free of it. Pages share the cache; an outer one, as in tests, wins.
 */
export const DataProvider = ({ children }: { children: ReactNode }) =>
  useContext(QueryClientContext) ? (
    children
  ) : (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
