import {
  getSafeReturnTo,
  matchesAnyPattern,
} from 'globals/navigation/returnTo';
import { RouterType } from 'globals/types';

import type { RouteTable } from './types';

/** The group of public pages: chosen by the address, not by the session. */
export const PUBLIC_GROUP = 'public';

/**
 * Which route group is mounted, where its router starts, and a destination
 * waiting for the user group (see nextRouterSession).
 */
export type RouterSession = {
  /**
   * null until the session is known (nothing is routed while restoring,
   * except public pages).
   */
  group: RouterType | typeof PUBLIC_GROUP | null;
  startPath: string;
  /** Validated path to open once onboarding completes. */
  pendingDestination: string | null;
};

const splitPath = (path: string) => {
  const index = path.search(/[?#]/);
  return index === -1
    ? { pathname: path, search: '' }
    : { pathname: path.slice(0, index), search: path.slice(index) };
};

const patternsOf = (routes: RouteTable, group: RouterType) =>
  routes[group].map((route) => route.path);

export const publicPatternsOf = (routes: RouteTable): string[] =>
  (routes.public ?? []).map((route) => route.path);

const isPublicPath = (path: string, routes: RouteTable) =>
  matchesAnyPattern(splitPath(path).pathname, publicPatternsOf(routes));

/**
 * The router session at a new address. Public pages have a router of their
 * own, which no session state replaces: they open while the session is
 * restored, after a failed check, and stay when it changes. Every other
 * address belongs to the groups the session selects (nextRouterSession).
 */
export const routerSessionAt = (
  current: RouterSession | null,
  path: string,
  routes: RouteTable,
): RouterSession => {
  const isPublic = isPublicPath(path, routes);
  if (current && isPublic === (current.group === PUBLIC_GROUP)) return current;
  return {
    group: isPublic ? PUBLIC_GROUP : null,
    startPath: path,
    pendingDestination: current?.pendingDestination ?? null,
  };
};

/**
 * Where a user who must finish onboarding first wanted to go: a safe
 * `returnTo` for the user group or a public page (sign-in after a protected
 * deep link, or from a public page), or the protected path itself (a deep
 * link restored from an existing session).
 */
const destinationAfterOnboarding = (
  lastPath: string,
  routes: RouteTable,
): string | null => {
  const userPatterns = patternsOf(routes, RouterType.user);
  const { pathname, search } = splitPath(lastPath);
  const returnTo = getSafeReturnTo(search, [
    ...userPatterns,
    ...publicPatternsOf(routes),
  ]);
  if (returnTo) return returnTo;
  const isUserOnly =
    matchesAnyPattern(pathname, userPatterns) &&
    !matchesAnyPattern(pathname, [
      ...patternsOf(routes, RouterType.guest),
      ...patternsOf(routes, RouterType.onboarding),
    ]);
  return isUserOnly ? lastPath : null;
};

/**
 * The router session after the auth state selects `group`.
 *
 * - The next router starts where the previous one ended (`lastPath`), so the
 *   unknown-route policy can honor `returnTo` (docs/routing.md).
 * - Entering onboarding keeps the user's destination aside; the onboarding
 *   flow itself always starts at its first step.
 * - Leaving onboarding for the user group opens that destination (it was
 *   validated against the user and public routes); signing out discards it,
 *   also on a public page.
 * - A public page stays whatever the session does.
 *
 * Pure, so the swap is safe to compute during render (Strict Mode replays
 * renders) and easy to test.
 */
export const nextRouterSession = (
  current: RouterSession,
  group: RouterType,
  lastPath: string,
  routes: RouteTable,
): RouterSession => {
  if (current.group === group) return current;
  if (current.group === PUBLIC_GROUP) {
    // The destination belongs to the user who is being onboarded.
    return group !== RouterType.onboarding && current.pendingDestination
      ? { ...current, pendingDestination: null }
      : current;
  }
  switch (group) {
    case RouterType.guest:
      return { group, startPath: lastPath, pendingDestination: null };
    case RouterType.onboarding:
      return {
        group,
        startPath: lastPath,
        pendingDestination:
          destinationAfterOnboarding(lastPath, routes) ??
          current.pendingDestination,
      };
    case RouterType.user: {
      const startPath = current.pendingDestination ?? lastPath;
      return {
        group: isPublicPath(startPath, routes) ? PUBLIC_GROUP : group,
        startPath,
        pendingDestination: null,
      };
    }
  }
};
