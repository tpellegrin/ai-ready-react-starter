import { NotFound } from 'views/system/NotFound';

import { useOwnLocation } from 'globals/navigation/ownLocation';
import { Redirect } from 'globals/navigation/Redirect';
import {
  buildSignInRedirect,
  getSafeReturnTo,
  matchesAnyPattern,
} from 'globals/navigation/returnTo';

export type UnknownRoutePolicy = {
  /** Valid `returnTo` targets. */
  returnToPatterns: readonly string[];
  /** Pages open in every session state (AppRouter hands over to them). */
  publicPatterns: readonly string[];
  /** Routes owned by other groups: leaving them goes to `home`. */
  otherPatterns: readonly string[];
  /** Guest only: paths that require signing in (sent to sign-in with returnTo). */
  protectedPatterns?: readonly string[] | undefined;
  signInPath?: string | undefined;
  /** Where the group starts; "/" leads there if it has no page. */
  home: string;
  /** Render a Not Found page for paths no group defines (else go home). */
  showNotFound: boolean;
};

/**
 * Renders for any path the current route group does not define. Because
 * route groups swap with auth state, this is also where a pending
 * destination (`?returnTo=`) is honored after sign-in.
 */
export const UnknownRoute = ({ policy }: { policy: UnknownRoutePolicy }) => {
  const { location } = useOwnLocation();

  // AppRouter is about to replace this router with the public pages'.
  if (matchesAnyPattern(location.pathname, policy.publicPatterns)) return null;

  const returnTo = getSafeReturnTo(location.search, policy.returnToPatterns);
  if (returnTo) return <Redirect to={returnTo} />;

  if (
    policy.signInPath &&
    policy.protectedPatterns &&
    matchesAnyPattern(location.pathname, policy.protectedPatterns)
  ) {
    return <Redirect to={buildSignInRedirect(policy.signInPath, location)} />;
  }

  const isStart = location.pathname === '/' && policy.home !== '/';
  if (isStart || matchesAnyPattern(location.pathname, policy.otherPatterns)) {
    return <Redirect to={policy.home} />;
  }

  return policy.showNotFound ? <NotFound /> : <Redirect to={policy.home} />;
};
