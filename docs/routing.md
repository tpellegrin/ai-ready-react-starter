# Routing

React Router 7 (data routers, hash URLs). Pages are grouped by **who can open
them**: a folder in `src/views` for each group, its addresses in
`src/globals/paths.ts`. Add one with `pnpm gen view`
([recipe](recipes/add-route.md)). Decisions: ADRs
[0002](decisions/0002-routing-model.md),
[0019](decisions/0019-product-profiles.md).

## Public pages

`src/views/public` holds the pages everyone can open. They are not "pages of
signed-out visitors": no session state takes one away.

- They compose `PublicPageLayout` (header with navigation, `main`, footer) and
  bring their sections and one `h1`. Header and footer scroll with the page.
- Nothing about them waits for a server. A page that shows data does so in a
  part of its own, with its loading and error states.

<!-- starter:session-start -->

- The address alone decides that a page is public. They have a router of their
  own, which stays mounted while the session is checked, when that check
  fails, and when somebody signs in or out.
- When one person's session ends, their cached data goes, and the public page
  on screen starts anew without it.
- A public address and one of the other groups' must never cover each other
  (`/guides/:id` and `/guides/new`): one of the pages would vanish in some
  session states. The generator refuses it and
  `src/containers/routing/routeTable.test.ts` checks every address.
- `AccountLink` in the header leads into the app. To bring people back to the
  page they came from, link to `buildSignInRedirect(paths.signIn, location)`
  instead; `returnTo` may name a public page.

## Pages that depend on the session

`src/containers/AppRouter.tsx` mounts one router at a time:

| Group        | Who opens it                               | Routes defined in                |
| ------------ | ------------------------------------------ | -------------------------------- |
| `public`     | everyone (chosen by the address, above)    | `src/views/public/index.tsx`     |
| `guest`      | only signed-out visitors: the way in       | `src/views/guest/index.tsx`      |
| `onboarding` | signed in, `user.needsOnboarding === true` | `src/views/onboarding/index.tsx` |
| `user`       | signed in and onboarded                    | `src/views/user/index.tsx`       |

Except for public pages, the group is **derived during render** from the
session (`deriveRouterType`); nothing calls "switch router". Nothing else is
routed until the session is known: while it is restored the app shows
`AppLoading`, and if the check fails, `SessionUnavailable` with a retry (which
keeps the current router). When the session changes, the next group's router
starts at the path where the previous one ended, so destinations survive.
`src/containers/routing/routeTable.ts` assembles the groups; the rules are a
pure function, `src/containers/routing/routerSession.ts`.

A group does not contain other groups' routes, so guests cannot render a
signed-in page at all. That is still **UX only**: the server must authorize
every request.

**Destinations behind required onboarding.** When signing in (or restoring a
session) leads to onboarding, the destination (a safe `returnTo`, or the
protected address that was opened) is kept aside and opened once onboarding
completes, query included. Signing out discards it. It lives in memory: after
a full reload during onboarding, people end up on their home page.

## Unknown paths and `returnTo`

An address the current group does not define renders `UnknownRoute` with a
policy per group (`src/containers/routing/unknownRoutePolicy.ts`):

| Group        | Address of another group                              | Address of nobody |
| ------------ | ----------------------------------------------------- | ----------------- |
| `guest`      | → `/sign-in?returnTo=<path+search>`                   | Not Found page    |
| `user`       | a safe `returnTo`, otherwise the first signed-in page | Not Found page    |
| `onboarding` | a safe `returnTo`, otherwise the first step           | → first step      |

If nobody has a page at `/`, it leads signed-out visitors to sign-in and
signed-in people to their first page.

`returnTo` must match a known route pattern
(`src/globals/navigation/returnTo.ts`): absolute, protocol-relative and
backslash URLs and unknown paths are ignored, so it is not an open redirect. A
guest who opens `/#/items?status=archived` signs in and lands on exactly that;
signing out on a protected page leads to sign-in for that page.

For one protected route in an otherwise open group, wrap it in `<RequireAuth>`
(`src/guards/RequireAuth.tsx`); it waits until the session is known.

<!-- starter:session-end -->

## Route definitions

```ts
// src/views/public/index.tsx
export const PublicRoutes: RouteType[] = [
  {
    path: paths.about, // declared in src/globals/paths.ts
    lazy: () => import('./About').then(({ About }) => ({ Component: About })),
  },
];
```

- Never write an address into a view: `paths.x`, and `buildPath` for those
  with parameters.
- A route is `lazy`, `Component` or `element`. Prefer `lazy`; make a page eager
  when nearly every visit starts there. `pnpm check:build` reads the route
  tables and fails when a lazy page still ends up in the initial bundle.
- Every route has `ErrorPage` as its error boundary, a step the same inside the
  flow shell. When a lazy page cannot be loaded (no connection, or a deploy
  removed the old files), it offers **Reload page**. That asks the server first
  (`src/utils/appFiles`): if nobody answers, the app stays and says so, and
  pressing again reloads in any case. It asks for the files, too, because Safari
  would answer from its memory of the failure, even after a reload. The error
  also goes to `reportUnexpectedError` (`src/utils/async`), the place for an
  error-reporting service.
- Paths under `/flow/` render inside the flow shell (slides, order of steps
  from `paths.flow`): [flows.md](flows.md). Without a page at `/`, the app
  starts with the first step.

## Addresses with parameters

`paths.itemDetail = '/items/:id'` is a pattern: lowercase fixed segments and
`:parameters`, fixed text first, no optional parts or wildcards.

- Link with `buildPath(paths.itemDetail, { id })`. Parameters are typed, and
  every value is encoded, whatever the id contains.
- Read with `usePathParams(paths.itemDetail)`.
- The value comes from the address bar: load the record, and show "does not
  exist" when the server says so. Never compute with it unchecked.
- `/items/new` wins over `/items/:id`, so a record with the id `new` could not
  be opened. The generator mentions such pairs.

## Leading on to another address

`<Redirect to>` (`src/globals/navigation/Redirect.tsx`) replaces the address, so
Back does not return to it. A page that moved keeps its old links with an entry
in the route table:

```tsx
{ path: paths.oldItems, element: <Redirect to={paths.items} /> },
```

Lint refuses React Router's `<Navigate>`. It goes once: people who ask for the
old address again while the next page loads are left with an empty one.

A page that fades out stays mounted for a moment, and by then `useLocation()`
names the next page. Whatever a page decides by its address, it decides with
`useOwnLocation()` (`src/globals/navigation/ownLocation.ts`).

## What belongs in the address

Whatever makes the page worth sharing or reloading: search, filter, sort,
page, an open record. `useSearchCriteria`
(`src/globals/navigation/searchCriteria.ts`) reads it with defaults for
anything invalid, keeps parameters of others, returns to page 1 when the
criteria change, and replaces instead of adding history while somebody types
([collections](recipes/collections.md#the-address)). Not in the address: form
input, whether a menu is open, anything private.

A page is keyed by its path: a change of the query neither remounts it nor
moves focus. After following a link, focus is on the new page's `h1` and it
starts at the top; Back and Forward return to where the page was.

## Hash routing and base paths

Everything after `#` stays in the browser, so any static host works, including
a folder of a domain, without rewrite rules. Only the files' addresses depend
on the base path ([configuration](configuration.md#base-path)).

If you move to path-based URLs, configure the host to serve `index.html` for
unknown paths and replace `createHashRouter` where the router is created. The
route tables do not change.

## Search engines and link previews

Pages are rendered in the browser. What a server sends for **every** address
is the same short `index.html`: a title and an empty `<div id="root">`. For a
public website this means:

- **Search engines** drop the part after `#`: to them the whole site is one
  page. Google also runs its scripts, later and without a guarantee; others
  may not.
- **Link previews** (chat, social networks, e-mail) read that HTML and run
  nothing. Every link of the site shows the same title and picture.
- **What helps now:** a real title, description and `og:` tags in
  `index.html`. They describe the site, not the page.
- **What it takes to be found page by page:** addresses without `#` and HTML
  per page: pre-rendered at build time, or rendered by a server. That is a
  decision of its own, outside this foundation. A common one: the pages that
  must be found live in a static site generator, the application stays here.

Look at what is served before you promise anything:
`curl -s https://example.com/ | head -40`.

## Tests

`renderApp` (`src/test/app.tsx`) renders the real shell with a memory router:

```tsx
renderApp({ initialPath: paths.about });
```

<!-- starter:session-start -->

Pass `adapter: createFakeAuthAdapter({ user: testUser })` for a signed-in
user; without it, visitors are signed out.

<!-- starter:session-end -->

`src/containers` holds the tests of routing itself; the Playwright suite proves
direct loads, reload, Back and unknown addresses on a real build.
