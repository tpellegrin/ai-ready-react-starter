import { RouterType } from 'globals/types';

import { publicPatternsOf } from './routerSession';
import type { RouteTable } from './types';
import type { UnknownRoutePolicy } from './UnknownRoute';

/** Where signed-in users start: "/", or their first page if it is not theirs. */
const homeOf = (patterns: readonly string[]) =>
  patterns.includes('/') ? '/' : (patterns[0] ?? '/');

/**
 * Unknown-route behavior per group (documented in docs/routing.md):
 * - guest: protected paths → sign-in with returnTo; unknown → Not Found.
 * - user: safe returnTo → destination; guest/onboarding-only paths → home;
 *   unknown → Not Found.
 * - onboarding: safe returnTo → destination; anything else → first step.
 * A "/" that nobody defines leads home: to sign-in, or to the first page of
 * signed-in users.
 * Public pages belong to no group: AppRouter opens them from every one, and
 * returnTo may name one, except that onboarding comes first (the router
 * session keeps that destination for later).
 */
export const createUnknownRoutePolicy = (
  group: RouterType,
  routes: RouteTable,
  signInPath: string,
): UnknownRoutePolicy => {
  const own = routes[group].map((route) => route.path);
  const others = Object.values(RouterType)
    .filter((other) => other !== group)
    .flatMap((other) => routes[other].map((route) => route.path))
    .filter((path) => !own.includes(path));
  const publicPatterns = publicPatternsOf(routes);

  switch (group) {
    case RouterType.guest:
      return {
        returnToPatterns: [...own, ...publicPatterns],
        publicPatterns,
        otherPatterns: [],
        protectedPatterns: others,
        signInPath,
        home: [...own, ...publicPatterns].includes('/') ? '/' : signInPath,
        showNotFound: true,
      };
    case RouterType.user:
      return {
        returnToPatterns: [...own, ...publicPatterns],
        publicPatterns,
        otherPatterns: others,
        home: homeOf(own),
        showNotFound: true,
      };
    case RouterType.onboarding:
      return {
        returnToPatterns: own,
        publicPatterns,
        otherPatterns: others,
        home: own[0] ?? '/',
        showNotFound: false,
      };
  }
};
