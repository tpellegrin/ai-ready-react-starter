# Migration notes

What changed in the starter and what a product that was adopted earlier does
about it. Newest first. How to take a change without losing your own:
[adoption guide](adoption.md#taking-updates-from-the-starter). Decisions are
in the ADRs named in brackets.

- [1.0.0-rc.2, from 1.0.0-rc.1](#100-rc2-from-100-rc1)
- [Completion pass, after `40cc3de`](#completion-pass-after-40cc3de)
- [From `9a5e655` to the 2026-10 foundation](#from-9a5e655-to-the-2026-10-foundation)

# 1.0.0-rc.2, from 1.0.0-rc.1

No component, prop or command was removed. The topics are independent unless
they say otherwise; the first three are worth taking soon.

## Take soon

- **Security.** `react-router-dom` 7.18.4 has two advisories of high severity
  (GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj): `pnpm up react-router-dom@^7.18.5`.
- **Saved, but shown as if it were not** [0011]. `await invalidateQueries()` in
  `onSuccess` also resolves when the reload failed, and waits for its retries.
  Every feature that copied `src/features/resources/queries.ts` has this. Take
  `src/api/writes.ts` and `src/api/queryView.ts`, write mutations with
  `useConfirmedWrite`, read lists with `describeQuery`
  ([recipe](recipes/data-and-forms.md)).
- **Your own `pnpm verify`** [0008, 0016]. In an adopted product it ran the
  starter's adoption check and failed. `pnpm verify --skip adoption` avoids
  that; with the whole release
  ([how](adoption.md#a-whole-release)) it is gone. So is
  `STARTER_NESTED_VERIFY`.

## What looks different

- `1rem` is 16 px. The text style of `body` was also on `html`, which made it
  14 px [0005]. Everything measured in `rem` grows by a seventh. Text variants
  keep their names. Compare your pages before and after.
- Headings have no margin of their own, like paragraphs: containers set the
  distance.
- Compact controls are 36 px tall, others 44 px; fields use 16 px text on touch
  screens, because iOS zooms into smaller ones. Their border is darker (3:1,
  WCAG 1.4.11).
- Checkboxes and radio buttons are drawn in the brand's colors instead of the
  browser's.
- The header of signed-in pages folds into a "Menu" button on phones. Its links
  are in `UserPageLayout`, built on the new `SiteHeader`.
- A field with an error has a frame in the error color, without a prop.
- `CardBase` is white on the page's ground; the grey one looked disabled.
- The sign-in page sits in the middle of the window and names the product. Its
  English title and button say "Sign in", no longer "Sign In".
- In a flow, the content and the button at the bottom share one column, with
  margins on phones. `MAX_WIDTH` in `BaseLayout/styles.ts` is replaced by
  `layoutColumn` (`src/styles/mixins.ts`).

## Theme

- Your colors, type and shapes belong in `src/styles/themes/brand.ts`. If you
  changed `base.ts`, move the differences there: the app, tests and Storybook
  use `brand`.
- A theme object of your own needs the new keys: `colorScheme`,
  `colors.border.control`, `colors.action.onPrimary` and `onAccent`,
  `fontFamilies.heading`, `lineHeights`, `letterSpacings`,
  `borderRadii.button` and `control`, `layout`. `extendTheme(base, { … })` fills
  in what you leave out.
- `colors.text.link` colors the links in texts, tables and page headers. It is
  `inherit` until a brand sets it.
- Fonts are WOFF2, one file per script (`src/styles/fonts.ts`), and
  `index.html` preloads the Latin one. `pnpm check:build` refuses TTF, OTF and
  WOFF. For a font of your own: `pnpm font:fallback <file.woff2>`.

## Languages

- Only English is part of the app; other languages load when used [0007].
  Tests and Storybook add all of them before they render: `addEveryLocale()`
  (`src/test/locales.ts`) in `src/test/setup.ts` and `.storybook/preview.tsx`.
- `lang` is stored only after somebody chose a language.
- The languages are listed once, in `src/i18n/languages.ts`. If you added or
  removed one, make that change there and drop yours in `src/i18n/index.ts`,
  `provider.tsx`, `LanguageSelector`, `src/test/setup.ts` and
  `.storybook/preview.tsx`. `flow.common.language.en`, `.pt` and `.es` are
  gone; the names are in the list. `I18nProvider` no longer detects the
  language: a test that relied on it sets one with `setLocale` or
  `initialLocale`.
- `pnpm i18n:release` lists texts that nobody translated yet.

## Session and routes

- `App` is split into `AppProviders` and `App`, and
  `src/containers/composition/createApp.tsx` builds it [0001]. `main.tsx` no
  longer knows about sessions. `App`'s props are the same.
- `RouteTable` has an optional group `public`, for pages open to everyone in
  every session state [0002]. Without it nothing changes.
- `AuthProvider`: `onIdentityChange(next, previous)` receives
  `previous: undefined` for the first answer about the session. Handlers that
  clear caches should skip that case.
- `<main>` holds the page only; header and footer are beside it. Tests that
  looked for the navigation inside `main` need `banner`.
- Three defects are fixed [0002]: "Page not found" appeared for a moment on the
  way from a protected address to sign-in; `RequireAuth` did not bring people
  back to its page; a redirect interrupted by a second click left an empty page.
  Take `src/globals/navigation/Redirect.tsx`, `ownLocation.ts`, `UnknownRoute`,
  `buildRouteObjects` and `RequireAuth`.
- Lint refuses `<Navigate>`: use `<Redirect to>`
  ([why](routing.md#leading-on-to-another-address)).
- Back returns to the scroll position, and focus moves to the new page's `h1`
  when signing in or out replaces the page. Remove your own code for either.
- While a dialog is open, screen readers no longer reach the page behind it. It
  was inside `aria-live`, and such regions are never hidden: take
  `AnimatedOutlet`, and keep `aria-live` off whole pages.
- A page without a layout of its own scrolls. It was cut off at the window's
  edge: at 400 % zoom nobody could reach the button of the sign-in page. Take
  `AnimatedOutlet` with its styles [0006]; `expectFitsSmallScreen` in
  `e2e/fixtures.ts` finds pages with this problem.
- "Page not found", the error page and "We couldn't check your session" share
  `src/views/system/common/SystemPageLayout`: away from the window's edge, with
  one `main`. If you changed one of them, keep yours.
- "Reload page" did nothing in Safari after a dropped connection, because WebKit
  remembers a preloaded script that failed. Take `src/utils/appFiles`, its
  line in `eslint.config.js` and `src/views/system/ErrorPage`. The texts of `errors.outdated` now fit
  both causes, no connection and a new version.
- Crashed pages, pages that could not be loaded and a failed start arrive at
  `reportUnexpectedError` (`src/utils/async`). It was meant to be the place for
  an error-reporting service, but only background work reached it: pass it as
  `onError` to `RouterProvider`.
- When a dialog closes and the button that opened it is gone, focus goes to
  `fallbackFocus` or else to the page's `h1`, instead of nowhere [0014]. So it
  does when any focused control goes while its page stays, such as "Try again":
  take `src/globals/context/NavigationContext` and `src/utils/focus`.

## Configuration and build

- Variables are validated by `vite.config.ts` only; the app receives the result
  as `__APP_CONFIG__` [0010]. Merge the `define` in `vite.config.ts` together
  with `src/config/index.ts` and `errors.ts`.
- `performance-budgets.json` is a flat list, in kB as downloaded [0008]:
  `initialJs`, `onDemandJs`, `css`, `preloadedFonts`. Measure
  (`pnpm build && pnpm check:build`) and set your own.
- The check no longer has a list of lazy pages: it reads `lazy:` in
  `src/views/<group>/index.tsx`. If you edited that list, drop it.

## Forms and data

- `applyServerFieldErrors` is unchanged. `applyServerErrors` also returns the
  message for the form, including errors on fields it does not have [0012].
- Requests are attempted when the browser believes it is offline, and fail with
  a message, instead of waiting without a word (`src/api/queryClient.ts`).
- A `Button` with `isPending` ignores a second tap that arrives before the
  pending state does. `ConfirmDialog` used to delete twice then.
- 413 and 415 have messages of their own; so has a write whose answer never
  came (`getWriteErrorMessageKey`).
- After a 409, or a write whose answer never came, `useConfirmedWrite` reads all
  of the feature again, the open record included [0011]. The text for 409 asks
  people to look at it before they try again.
- `toPlainDate(date)` (`src/forms`) gives the day where the person is.
  `toISOString().slice(0, 10)` gives the one in Greenwich.

## Tools

- `pnpm gen` exits with 0 (done or possible), 1 (refused), 2 (not a valid
  command) or 3 (writing failed), and prints its plan with `--json`. The plain
  `gen feature <name>` still makes the simple list.
- `pnpm catalog --task "…"` finds a solution for a task [0018]. The other
  commands and their JSON are unchanged.
- Design plans may have a `brief` instead of references, and `public` pages
  [0017]. A capture may name regions that are `hidden` there, such as the
  navigation behind the "Menu" button. Existing plans stay valid.
- `expectNoA11yViolations` (`e2e/fixtures.ts`) and design captures also fail
  when something is wider than the screen. The layouts cut that off, so
  comparing the document's width with the window's never noticed.
  `expectFitsSmallScreen` checks a page at 320 px.
- `pnpm verify` stops with exit code 2 when `--group` names no group or the
  options leave no step to run. It used to report that all had passed. A check
  that has not finished after 15 minutes is stopped and fails.
- Storybook tests run one file at a time in each browser [0015]: `maxWorkers` in
  `vitest.config.ts`. That is faster, and runs no longer hang now and then.
- End-to-end helpers moved: `fakeSessionApi` and `signInWithForm` to
  `e2e/session.ts`, those of the demo to `e2e/demo/fixtures.ts`.
  `allowedConsoleErrors` takes one pattern; a second one was silently ignored,
  so your list may hide less than you think.
- `E2E_PORT_BASE` moves the test servers when port 4173 is taken.

## New dependency

`downshift`, for `Combobox` only [0014]. It is in the bundle of a page that uses
it and in no other.

# Completion pass, after `40cc3de`

For copies taken from the first version of the foundation (commit
`40cc3de`).

## Auth adapter contract v3 [0003]

- Every method receives an `AbortSignal`: `signIn(credentials, signal)`,
  `signOut(signal)`, `completeOnboarding(signal)` (and `restoreSession` as
  before). Pass it to your requests.
- `signOut` must reject when the server session could not be ended; the
  provider then keeps the session (it used to clear it locally and rethrow).
  Resolve when the server answers that there was no session.
- `completeOnboarding` rejects with `AuthError('unauthenticated')` when
  there is no session (the provider ends the session as expired).
- `useAuth()` adds `verifySession()` and `sessionEndReason`; `AuthErrorCode`
  adds `timeout`. Map auth errors to copy with `getAuthErrorMessageKey`
  (`src/auth/messages.ts`).
- Fake adapters in tests: `createFakeAuthAdapter` already matches.

## HTTP client [0011]

- `ApiErrorKind` adds `timeout`; the app client times out after 15 s
  (`timeoutMs` per request to change it). `isRetryableError` is false for
  timeouts.
- The `headers` option receives `{ method, path }`.
- The session adapter takes `{ csrf }` (the composition root passes
  `csrfToken` from `src/api/client.ts`).

## Components and imports [0013, 0014]

- Import shared components and layouts only through their index; prop
  types are exported from it (`BoxProps`, `FlexProps`, `LayoutHeaderProps`,
  `LayoutFooterProps`, `MainLayoutProps`, `ControlSize`, …). Replace deep
  imports such as `components/Box/types` or `…/MainLayout/types`.
- `_` elements may only be imported from `./styles`; `BaseLayout` no longer
  re-exports its styles. Local `export *` is replaced by explicit exports.
- `styled-components` factories are imported only in `styles.ts(x)` files
  and `src/styles`.
- `LayoutTransitionContainer` is a component; `UserPageLayout`'s header
  moved navigation and language to a second row (no overlap on phones).
- Small form controls are 24px tall (WCAG 2.2 target size).

## Tooling [0008, 0015, 0016]

- `pnpm validate` runs through `scripts/verify.mjs` (also `docs:check` and
  `test:tooling`); `pnpm verify` adds the audit. Install WebKit for
  Storybook and e2e: `pnpm exec playwright install chromium webkit`.
- `pnpm gen` adds `component`, `view` and `flow`; keep the `starter:gen`
  markers in `paths.ts`, the route tables, `UserPageLayout` and
  `src/mocks/handlers.ts`.
- Flow step headings can use `flow.common.step` (`Step {current} of
{total}`).

## Image-guided composition [0017]

For projects that already have the 2026-10 foundation:

- New command `pnpm design` (`init`, `check`, `capture`, `regress`) and
  scripts `design:check` and `design:regress`, both in `pnpm verify`
  (`design` is part of `pnpm validate`); CI's e2e job runs
  `pnpm design:regress`. Without `design/<task>/plan.json` files both pass
  at once.
- `pnpm catalog` also lists view-group page shells
  (`src/views/<group>/common`, e.g. `UserPageLayout`) as layouts.
- `pnpm check:build` fails when a build contains anything from `design/` or
  `reports/`.
- `e2e/fixtures.ts` exports `axeViolations(page)`;
  `expectNoA11yViolations` is unchanged.

# From `9a5e655` to the 2026-10 foundation

For projects that started from the earlier version of this starter. Each item
says what changed and what to do. Decisions are recorded in the ADRs
referenced in brackets.

## Toolchain [0009]

- **Node 24 LTS** is required (`.nvmrc`, `engines`, `engine-strict`). pnpm is
  pinned via `packageManager` (use Corepack).
- `pnpm typecheck` is `tsc -b` over three projects (`tsconfig.app.json`,
  `tsconfig.test.json`, `tsconfig.node.json`) with
  `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Expect to add
  `| undefined` to optional props you pass `undefined` to, and to handle
  possibly-undefined array/record access.
- `pnpm lint` covers the whole repository with type-aware rules and zero
  warnings. Replace `void promise` with `await` or
  `runDetached(promise, onError)` (`src/utils/async`).
- New scripts: `test:cov`, `check:build`, `test:storybook`, `storybook`,
  `storybook:build`, `test:e2e`, `gen`, `gen:check`, `adopt`, `adopt:check`,
  `verify`. `validate.yml` is replaced by `ci.yml`.

## Configuration [0010]

- `VITE_API_BASE_URL` and `VITE_AUTH_PROVIDER` are **required**; booleans must
  be exactly `true`/`false`. `pnpm build` fails until `VITE_API_BASE_URL` is
  provided by the environment. See `docs/configuration.md`.
- Read configuration through `src/config` (`appConfig`, `DEMO_MODE`,
  `MOCKS_ENABLED`, `IS_DEV`, `basePath`); `import.meta.env` elsewhere and
  `process.env` in browser code are lint errors.

## Authentication [0003 amendment]

- `AuthAdapter` v2: `restoreSession(signal) → User | null`,
  `signIn(credentials) → User` (reject with `AuthError('invalid_credentials')`),
  `signOut()`, `completeOnboarding() → User`. Adapters no longer hold or
  broadcast state.
- `AuthProvider` requires an `adapter` prop; the composition root creates it
  (`src/containers/composition/createAuthAdapter.ts`). The mock adapter is now
  the demo adapter in `src/demo/auth` (demo builds only); the reference real
  adapter is `src/auth/adapters/session.ts`.
- `useAuth()` exposes `status` (`initializing | authenticated |
unauthenticated | error`), `user`, `error`, `isAuthenticated`,
  `isInitialized`, and async `signIn`, `signOut`, `restoreSession`,
  `completeOnboarding`.
- `RouterSwitcher`/`switchRouter` and `RequireOnboarding` are removed: the
  router group follows auth state. Finish onboarding by calling
  `completeOnboarding()`.

## Routing [0002 amendment]

- `src/containers/Router` is replaced by `src/containers/routing`
  (`routeTable`, `buildRouteObjects`, unknown-route policy).
- `RouteType` supports `lazy`. Unknown paths render Not Found (or sign-in with
  `returnTo` for protected paths) instead of redirecting to `/`.
- `RequireAuth` is a named export and waits for the session.
- `src/views/ErrorPage.tsx` moved to `src/views/system/ErrorPage`.

## Data [0011]

- Removed: `src/api/demoApi.ts`, `src/api/queryKeys.ts`,
  `src/globals/react-query.ts`. Use `apiClient.request({ path, schema,
signal })` (`src/api/client.ts`), feature-owned keys and `queryOptions`
  (`features/<name>/queries.ts`), and `createQueryClient()`
  (`src/api/queryClient.ts`).
- Responses must match a Zod schema; failures are `ApiError`s. Show them with
  `t(getErrorMessageKey(error))`.

## Forms [0012]

- `LabeledInputField` and `utils/form` are removed. Use `Field` with `Input`,
  `Select`, `Textarea`, plus `Checkbox`/`RadioGroup`, React Hook Form and
  Zod (`docs/recipes/data-and-forms.md`).
- `Input` numeric mode reports `number | null` via `onValueChange`; `value`
  accepts `null` for empty.

## Components [0014]

- Removed (unused or broken): `Carousel`, `AutoFitText`,
  `Animations/AnimatedAmount`, `Form/FileInput`, `Form/Range`,
  `LabeledInputField`, and the hooks `useDisableBodyTextSelect`,
  `useGlobalMouseEventListener`, `useGlobalTouchEventListener`,
  `useNavigation`, `usePersistScrollPosition`, `useTouchGestureNavigation`,
  `useTransitionLock`; utils `css`, `form`, `links`; `styles/themes/light.ts`.
- `Button`: `startIcon`/`endIcon` work (decorative), `isPending` +
  `pendingLabel` replace manual disabling while saving. `ButtonBase` renders a
  `<button>` only. `LinkBase` takes `to` (in-app) or `href` and no longer
  rewrites relative URLs.
- `Text`: `as` accepts text elements only; without `variant`/`color` it
  inherits (the old defaults `body`/`default` were not valid tokens and had
  no effect).
- `Progress` requires `label`. `LanguageSelector` moved to
  `components/LanguageSelector/`. `Control` renders a `div` root.
- New: `Field`, `Checkbox`, `RadioGroup`, `Dialog`, `ConfirmDialog`,
  `Toast` (`useToast`), `InlineAlert`, `LoadingState`, `Skeleton`,
  `EmptyState`, `ErrorState`, `Spinner`.
- Route transition components moved from `src/components/CenterOnlyTransition`
  (and `AnimatedOutlet`) to `src/containers/RouteTransitions/`;
  `OverlayRoleContext` moved to `src/utils/transitions/overlayRole.ts`.

## Styles and i18n [0005, 0007 amendments]

- `styled-normalize` → `modern-normalize`. `src/styles/colors.ts` and
  `src/i18n/numberFormat.ts` are the new homes of color and number helpers.
- `I18nProvider` accepts `initialLocale`; a pseudo-locale is generated by
  `pnpm i18n:pseudo` and must stay current.

## Structure [0013]

- Product code goes in `src/features/<name>` and is imported through its
  `index.ts`. Import rules are enforced (`docs/architecture/boundaries.md`);
  move code that violates them rather than suppressing the rule.

## Tests [0015]

- Use `renderWithProviders` / `renderApp` (`src/test`), `createFakeAuthAdapter`
  (`src/test/auth.ts`) and MSW handlers; a request without a handler fails the
  test. Storybook and Playwright suites run in CI.
