# 0002 — App-State-Based Routing Model

## Status

Accepted

## Decision

The project uses a specialized `AppRouter` that switches between different router configurations (Guest, Onboarding, User) based on the current authentication and onboarding state.

## Why

This provides hard boundaries between different phases of the user journey. It prevents unauthenticated users from accessing protected routes at the router level and simplifies route guard logic by making it implicit in the current router state.

## Consequences

- Routes must be categorized into one of the three states.
- Redirection between states is handled automatically by the `AppRouter`.
- Deep linking must account for the state-based switching.

## Change guidance

Add new routes to the appropriate route array in `src/views/guest/index.tsx`, `src/views/onboarding/index.tsx`, or `src/views/user/index.tsx`.

## Amendment (2026-10)

- The router group is derived during render from auth state
  (`deriveRouterType`); nothing switches routers imperatively. The guest
  onboarding preview exists only in demo builds.
- Unknown paths follow a per-group policy (Not Found page, or sign-in with a
  validated `returnTo`), and the next router starts where the previous one
  ended, so deep links survive sign-in.
- Lazy routes carry their error boundary in the loaded module; failed chunk
  loads offer a reload.
- Details: `docs/routing.md`.

## Amendment (2026-10): routing waits for the session; destinations

- Nothing is routed until the session is known; a failed start shows
  `SessionUnavailable` and a retry keeps the current router.
- A destination behind required onboarding is kept (validated against the
  user routes) and opened when onboarding completes
  (`src/containers/routing/routerSession.ts`); the hash router factory
  applies a start path that differs from the URL.

## Amendment (2026-12): public pages, records, one list of routes

- Three kinds of pages, by who opens them: `public` (everyone, whatever the
  session), `guest` (only signed out, such as sign-up), `user`. Public pages
  do not wait for the session check and stay mounted when it answers. An
  address in two groups is refused by a test over the real route tables and by
  `pnpm gen view`. Guest-only was not enough: signing in made such pages
  unreachable.
- Paths may have parameters (`/invoices/:id`). `buildPath` encodes them and is
  typed from the pattern, `useSearchCriteria` keeps search, filter and page in
  the address, and `returnTo` accepts the patterns of the user routes.
- `lazy:` in `src/views/<group>/index.tsx` is the only place that says a page
  loads on demand. `pnpm check:build` reads the route tables and compares them
  with the build. It used to have its own list, which nobody updated.
- Back returns to the scroll position; a link opens a page at its top.
- `Redirect` replaces `<Navigate>`, which goes only once: interrupted by a second
  click, it left an empty page. Pages decide by their own address
  (`useOwnLocation`), because one that fades out already reads the next one's.
