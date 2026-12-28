import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router-dom';

import type { AuthAdapter } from 'auth/types';
import { App } from 'containers/App';
import type { RouteTable, RouterFactory } from 'containers/routing/types';
import type { RouteType } from 'globals/types';

export type { RouteTable } from 'containers/routing/types';

import { createFakeAuthAdapter } from './auth';
import { createTestQueryClient } from './utils';

/** Memory router that starts where the previous router group ended. */
export const memoryRouterFactory: RouterFactory = (routes, { initialPath }) =>
  createMemoryRouter(routes, { initialEntries: [initialPath] });

/**
 * Renders the real App shell (providers, AppRouter, transitions) with
 * injected dependencies and a memory router. `pages` replaces the app's
 * routes with public ones, for tests of what every page shares.
 */
export const renderApp = ({
  adapter = createFakeAuthAdapter(),
  initialPath = '/',
  pages,
  routes = pages && { guest: [], onboarding: [], user: [], public: pages },
  queryClient = createTestQueryClient(),
}: {
  adapter?: AuthAdapter;
  initialPath?: string;
  pages?: RouteType[];
  routes?: RouteTable | undefined;
  queryClient?: ReturnType<typeof createTestQueryClient>;
} = {}) => {
  let current: ReturnType<RouterFactory> | null = null;
  const utils = render(
    <App
      authAdapter={adapter}
      queryClient={queryClient}
      routes={routes}
      createRouter={(...args) => {
        current = memoryRouterFactory(...args);
        return current;
      }}
      initialPath={initialPath}
    />,
  );
  return {
    ...utils,
    adapter,
    queryClient,
    /** The router on screen now: its address, and Back (`navigate(-1)`). */
    router: () => {
      if (!current) throw new Error('No router yet (still loading?)');
      return current;
    },
  };
};
