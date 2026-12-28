import type { ReactElement } from 'react';
import { createHashRouter } from 'react-router-dom';

import { App } from 'containers/App';
import { buildRouteObjects } from 'containers/routing/buildRouteObjects';
import { routeTable } from 'containers/routing/routeTable';
import { NotFound } from 'views/system/NotFound';

/**
 * Composition root: builds the router with every page and hands it to the
 * shell. Created here, once: a router created while rendering would be
 * doubled by Strict Mode. Hash URLs work on any static host
 * (docs/routing.md).
 */
export const createApp = (): Promise<ReactElement> =>
  Promise.resolve(
    <App
      router={createHashRouter(
        buildRouteObjects(routeTable.public, <NotFound />),
      )}
    />,
  );
