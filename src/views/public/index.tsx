// starter:welcome-start
// starter:welcome-else
// import { paths } from 'globals/paths';
// starter:welcome-end
import type { RouteType } from 'globals/types';

// starter:welcome-start
// starter:welcome-else
// import { Home } from './Home';
// starter:welcome-end
// starter:gen route-imports (`pnpm gen` adds view imports above)

/**
 * Pages everyone can open: signed out, signed in, while the session is
 * checked and when that check fails (docs/routing.md#public-pages). Pages
 * only for signed-out visitors, such as sign-in, are views/guest.
 */
export const PublicRoutes: RouteType[] = [
  // starter:welcome-start
  // starter:welcome-else
  // { path: paths.index, Component: Home },
  // starter:welcome-end
  // starter:gen routes (`pnpm gen view --group public` registers routes above)
];
