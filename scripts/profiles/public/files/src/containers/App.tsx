import { RouterProvider } from 'react-router-dom';

import { reportUnexpectedError } from 'utils/async';

import { AppProviders } from './AppProviders';
import type { DataRouter } from './routing/types';

/**
 * App shell of a website: what every page needs, and one router with all of
 * them. It has no session and calls no server; a page that loads data wraps
 * that part in api/DataProvider. The router comes from the composition root
 * (composition/createApp.tsx), so tests can pass one of their own.
 */
export const App = ({ router }: { router: DataRouter }) => (
  <AppProviders>
    <RouterProvider router={router} onError={reportUnexpectedError} />
  </AppProviders>
);
