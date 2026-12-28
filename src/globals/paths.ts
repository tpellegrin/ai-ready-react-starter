/** Pages everyone can open, whatever the session (docs/routing.md). */
export const publicPaths = {
  // starter:welcome-start
  // starter:welcome-else
  // index: '/',
  // starter:welcome-end
  // starter:gen public-paths (`pnpm gen view --group public` adds paths above)
} as const;

// starter:session-start
/** Pages of signed-out visitors: the way in. */
export const guestPaths = {
  // starter:welcome-start
  index: '/',
  welcome: '/welcome',
  // starter:welcome-end
  signIn: '/sign-in',
  signUp: '/sign-up',
  // starter:demo-start
  // Starter overview alias (src/demo). Removed by `pnpm adopt --remove-demo`.
  demo: '/demo',
  // starter:demo-end
  // starter:gen guest-paths (`pnpm gen view --group guest` adds paths above)
} as const;

// starter:session-end
/**
 * Maintainer/AI note:
 * Flow paths live under the "flow" key so that fromPaths.ts helpers
 * (useFlowNav, useFlowProgress) can resolve step order automatically from
 * the URL. AppRouter routes any path starting with /flow/ through
 * CenterTransitionShell (LTR/RTL slide transitions).
 *
 * Step key order determines navigation order. Add steps in the order users
 * should experience them.
 */
export const flowPaths = {
  // starter:session-start
  onboarding: {
    welcome: '/flow/onboarding/welcome',
    preferences: '/flow/onboarding/preferences',
    complete: '/flow/onboarding/complete',
  },
  // starter:session-end
  // starter:gen flow-paths (`pnpm gen flow` adds flows above)
} as const;

// starter:session-start
/** Pages of signed-in users. */
export const userPaths = {
  // starter:welcome-start
  dashboard: '/',
  // starter:welcome-else
  // dashboard: '/app',
  // starter:welcome-end
  // starter:reference-start
  // Resource reference feature. Removed by `pnpm adopt --remove-reference`.
  resources: '/resources',
  // starter:reference-end
  // starter:gen user-paths (`pnpm gen view --group user` adds paths above)
} as const;

// starter:session-end
export const paths = {
  ...publicPaths,
  // starter:session-start
  ...guestPaths,
  onboarding: flowPaths.onboarding,
  ...userPaths,
  // starter:session-end
  flow: flowPaths,
} as const;
