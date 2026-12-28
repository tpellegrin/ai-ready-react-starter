import type { createHashRouter } from 'react-router-dom';

import type { RouteType } from 'globals/types';

export type DataRouter = ReturnType<typeof createHashRouter>;

/** The website's pages by group. Composed in routing/routeTable.ts. */
export type RouteTable = { public: RouteType[] };
