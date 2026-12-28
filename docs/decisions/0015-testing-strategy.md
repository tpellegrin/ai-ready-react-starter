# 0015 — Testing strategy

## Status

Accepted (2026-10)

## Decision

| Layer                        | Tool                                          | Proves                                                         |
| ---------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| Unit / integration           | Vitest + Testing Library (jsdom) + MSW        | Logic, components, full data path through the real HTTP client |
| Components in a real browser | Storybook + Vitest browser mode (Chromium)    | Interactions, focus, axe (violations fail)                     |
| Built application            | Playwright + axe                              | Routing, deep links, auth journeys, base paths, reduced motion |
| Build output                 | `scripts/check-build.mjs`                     | Budgets, lazy routes, no demo/mock/test code, base path        |
| Scaffolding                  | `gen:check`, `adopt:check` (temporary copies) | Generated/adopted projects pass every gate                     |

- Tests fail on unhandled requests (unit) and on console/page errors (e2e).
- Defect-fixing changes add a test that fails without the fix.
- Fault injection (`src/mocks/faults.ts`) drives error states without
  test-only code paths in the app.

## Why

jsdom cannot verify real focus, routing over hash URLs, service workers under
a sub-path or reduced motion; e2e alone is too slow to cover component
states. Each layer covers what the previous cannot.

## Consequences

CI needs Chromium for Storybook and e2e jobs (cached per Playwright version).

## Change guidance

Put a test at the lowest layer that can prove the behavior. Keep e2e focused
on journeys and deployment properties.

## Amendment (2026-10): browsers and Strict Mode

- Storybook tests run in Chromium and WebKit; production e2e specs run in
  desktop Chromium and mobile WebKit (iPhone viewport); a `dev` project runs
  the Vite dev server, where Strict Mode replays effects. Why: a flow
  transition defect only appeared under Strict Mode, and mobile WebKit
  exposed focus loss, reduced-motion leaks and an overlapping header that
  desktop Chromium did not.
- Generic accessibility and reduced-motion e2e checks live with the
  production target, so they survive adoption.
- Tooling (scripts) has its own Vitest project with fixture tests.

## Amendment (2026-12): one file at a time in each browser

By default Vitest opens a session per core for Chromium and again for WebKit.
All of them load the stories from one dev server, so they mostly wait for it:
72 s on 8 cores instead of 46 s with one session each (54 files). Stories ran
into their time limit, and now and then WebKit never opened a page and the run
hung. Measure again before you raise `maxWorkers` in `vitest.config.ts`.

## Amendment (2026-12): wait for the event, not for a time

A test waits for what should happen (`findBy…`, `waitFor`), or holds the answer
back and gives it itself. A fixed wait is right only before "nothing
happened": there, a slow machine cannot turn a pass into a failure.
