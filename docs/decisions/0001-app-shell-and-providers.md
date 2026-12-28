# 0001 — App Shell and Provider Composition

## Status

Accepted

## Decision

The application uses a centralized app shell (`src/containers/App.tsx`) to compose all global providers (Data, Theme, i18n, Auth, Routing).

## Why

This approach ensures a predictable initialization order and a single source of truth for the application's global state and infrastructure. It simplifies testing by allowing developers to wrap test components in the same provider stack.

## Consequences

- All global infrastructure must be added to this shell.
- Provider order must be preserved if dependencies exist (e.g., `AuthProvider` may depend on `I18nProvider`).
- Avoid adding provider-specific logic directly to views.

## Change guidance

To add a new global provider, wrap the existing tree in `src/containers/App.tsx`. Ensure it is placed at the correct level of the hierarchy.

## Amendment (2026-10)

- `App` receives its dependencies as props (`authAdapter`, `queryClient`,
  and optionally `routes`, `createRouter`, `initialPath`) from the
  composition root (`src/main.tsx`), so tests and adopted apps substitute
  them without module mocks.
- Provider order: QueryClient → Theme (+ global styles) → I18n → Toast →
  Auth (clears the query cache on identity change) → Navigation →
  ProgressBar → AppRouter.
- Startup failures (invalid configuration, adapter creation) render a plain
  error message instead of a blank page.

## Amendment (2026-12): what a product does not have stays out

- `App` is split: `AppProviders` (theme, words, focus) is the same in every
  product; `App` adds what the product has. With accounts that is the query
  client, the session and its router; without them, only the routes
  ([0019](0019-product-profiles.md)). `src/containers/composition/createApp`
  decides which, once, instead of conditions spread over the code.
- The toast region loads with the first message. Why: its library was 12.6 kB
  of every first visit, for something most visits never show.
