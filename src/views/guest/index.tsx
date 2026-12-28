import { paths } from 'globals/paths';
import type { RouteType } from 'globals/types';

// starter:welcome-start
import { Welcome } from './Welcome';
// starter:welcome-end
// starter:gen route-imports (`pnpm gen` adds view imports above)

export const GuestRoutes: RouteType[] = [
  // starter:welcome-start
  { path: paths.index, Component: Welcome },
  { path: paths.welcome, Component: Welcome },
  // starter:welcome-end
  // Code-split: the form stack (react-hook-form, schemas) loads on demand.
  {
    path: paths.signIn,
    lazy: () =>
      import('./SignIn').then(({ SignIn }) => ({ Component: SignIn })),
  },
  // starter:gen routes (`pnpm gen view|flow` registers routes above)
];
