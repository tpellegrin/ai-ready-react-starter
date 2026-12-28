import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { resetSessionCache } from 'api/queryClient';
import { AuthProvider } from 'auth/AuthProvider';
import type { AuthAdapter, User } from 'auth/types';

import { AppProviders } from './AppProviders';
import { AppRouter } from './AppRouter';
import type { RouteTable, RouterFactory } from './routing/types';
import { SessionMonitor } from './session/SessionMonitor';

export type AppProps = {
  authAdapter: AuthAdapter;
  queryClient: QueryClient;
  /** Test seams (see src/test/app.tsx); production uses the defaults. */
  routes?: RouteTable | undefined;
  createRouter?: RouterFactory | undefined;
  initialPath?: string | undefined;
};

/**
 * App shell: global providers in dependency order. Dependencies (auth
 * adapter, query client) come from the composition root
 * (composition/createApp.tsx) so tests and adopted apps can substitute them.
 *
 * Maintainer/AI note: keep the shell generic; feature providers belong in
 * the feature or route that needs them.
 */
export const App = ({
  authAdapter,
  queryClient,
  routes,
  createRouter,
  initialPath,
}: AppProps) => {
  // Session boundary: user-scoped server state never outlives its identity.
  // The first answer about the session is none: what a public page loaded
  // before it belongs to the same visitor.
  const handleIdentityChange = useCallback(
    (_next: User | null, previous: User | null | undefined) => {
      if (previous !== undefined) resetSessionCache(queryClient);
    },
    [queryClient],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppProviders>
        <AuthProvider
          adapter={authAdapter}
          onIdentityChange={handleIdentityChange}
        >
          <SessionMonitor queryClient={queryClient} />
          <AppRouter
            routes={routes}
            createRouter={createRouter}
            initialPath={initialPath}
          />
        </AuthProvider>
      </AppProviders>
    </QueryClientProvider>
  );
};
