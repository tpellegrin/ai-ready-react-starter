import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router-dom';

import { App } from 'containers/App';
import { buildRouteObjects } from 'containers/routing/buildRouteObjects';
import { routeTable } from 'containers/routing/routeTable';
import type { RouteType } from 'globals/types';
import { NotFound } from 'views/system/NotFound';

import { createTestQueryClient } from './utils';

/**
 * Renders the real App shell with a memory router. `pages` replaces the
 * website's pages, for tests of what every page shares.
 */
export const renderApp = ({
  initialPath = '/',
  pages = routeTable.public,
  // Pages that load data use this one instead of api/DataProvider's own, so
  // nothing stays cached between tests.
  queryClient = createTestQueryClient(),
}: {
  initialPath?: string;
  pages?: RouteType[];
  queryClient?: ReturnType<typeof createTestQueryClient>;
} = {}) => {
  const router = createMemoryRouter(buildRouteObjects(pages, <NotFound />), {
    initialEntries: [initialPath],
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <App router={router} />
    </QueryClientProvider>,
  );
  return {
    ...utils,
    queryClient,
    /** Where the app is, and Back (`navigate(-1)`). */
    router: () => router,
  };
};
