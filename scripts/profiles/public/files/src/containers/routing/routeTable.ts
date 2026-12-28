import { PublicRoutes } from 'views/public';

import type { RouteTable } from './types';

/** Every page of the website; composition/createApp.tsx mounts them. */
export const routeTable: RouteTable = { public: PublicRoutes };
