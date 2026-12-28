# Guardrails

Which invariant is enforced by which check, what each check cannot see, and
what still needs a reviewer. `pnpm verify` runs every check locally; CI runs
the same package scripts as parallel jobs (`.github/workflows/ci.yml`), all
required. `pnpm docs:check` fails when the two drift apart.

## Commands

| Command                                        | Runs                                                                                                                                                       | CI job      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `pnpm validate`                                | format, lint (ESLint + boundaries + project rules), Stylelint, types, translations, docs, architecture fixtures, composition plans, tooling and unit tests | `validate`  |
| `pnpm audit --prod --audit-level=high`         | advisories in runtime dependencies                                                                                                                         | `audit`     |
| `pnpm test:cov`                                | unit tests with coverage floors                                                                                                                            | `coverage`  |
| `pnpm build` + `pnpm check:build`              | real build; budgets, lazy routes, no demo/mock/test code or source maps, base path                                                                         | `build`     |
| `pnpm test:storybook` + `pnpm storybook:build` | every story in Chromium and WebKit (play functions, axe); static catalog                                                                                   | `storybook` |
| `pnpm test:e2e`                                | built apps in desktop Chromium and mobile WebKit, the dev server under Strict Mode (and the starter's demo builds)                                         | `e2e`       |
| `pnpm design:regress`                          | composition plans' regression scenarios against their reviewed baselines (`design/<task>/baselines`); a missing baseline fails, nothing is written         | `e2e`       |
| `pnpm gen:check`                               | every generator: refusals, dry runs, registrations, generated code passes the gates (temporary copy)                                                       | `generator` |

<!-- starter:maintenance-start -->

Two more exist only in the starter; the first adoption removes them:

| Command               | Runs                                                                                                                                                                                                                                                                     | CI job                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| `pnpm adopt:baseline` | with `--check` (part of `validate`): `starter.baseline.json` matches the removable code. Without: rewrites it after you changed demo or reference code                                                                                                                   | `validate`                    |
| `pnpm adopt:check`    | adoption in temporary copies: the command itself (`lifecycle`), then each scenario's product passing its own ordinary `pnpm verify`, with the report checked for missing steps; a deliberately broken product must fail; `design` builds two pages from reference images | `adoption` (one per scenario) |

`pnpm eval` is not a check. It measures what the platform gives to somebody with
a task ([evaluation](evaluation.md)).

<!-- starter:maintenance-end -->

`pnpm verify` runs them all and prints one line per check; failures show
their problems as `file:line rule message` with the full log path, and
`reports/verify/report.json` records every step. Useful options: `--only`,
`--skip`, `--bail`, `--json`, `--list`, and `--affected [--base <ref>]`,
which picks a conservative subset for the current diff and says what it
skipped and why:

- Tooling, configuration, dependencies, a deleted or renamed asset, or a
  file type it does not classify: everything.
- Production code, locales or assets: the builds, every Storybook story
  (which stories a change reaches cannot be told from folders: stories
  render shared components, and the preview loads providers, copy, fonts
  and every feature's mocks) and the end-to-end tests. Assets also rebuild
  Storybook and are never passed to Prettier.
- Unit tests: `vitest related` (the real module graph); all of them for
  locales, deletions or shared test infrastructure. ESLint is narrowed only
  for tests, stories and e2e files; production code re-lints everything
  (type-aware rules re-check importers).
- Stories alone: only those stories.
- Composition plans, their reference images and baselines (`design/`): the
  plan check and the design regression check (which also follow production
  code and e2e changes); images are never passed to Prettier. Other files
  under `design/` select everything.

`--affected` is for iterating; merge readiness is `pnpm verify` and CI.

Browsers: `pnpm exec playwright install chromium webkit`.

## Invariants

| Invariant                                                                                                                                      | Enforced by                                                                                                                                                                      | Where                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| One Node/pnpm baseline; lockfile matches `package.json`                                                                                        | `engines` + `engine-strict`, `packageManager`, `--frozen-lockfile` in CI                                                                                                         | `package.json`, `.npmrc`, `.github/actions/setup`                      |
| Strict types for app, tests and tooling                                                                                                        | `tsc -b` over three projects                                                                                                                                                     | `tsconfig.*.json`                                                      |
| No unsafe `any`, floating or misused promises; `void promise` is not handling                                                                  | type-aware ESLint (errors); fixture `floating-promise-void`                                                                                                                      | `eslint.config.js`                                                     |
| Layer matrix: shared layers never depend on features, views or the app shell; no cycles                                                        | `boundaries/dependencies`, `import/no-cycle`; positive and negative fixtures                                                                                                     | `eslint/boundaries.js`, `pnpm arch:check`                              |
| Features are imported only through `index.ts` and never import each other (aliases, relative paths, re-exports, `import()`)                    | `boundaries/dependencies`; fixtures                                                                                                                                              | same                                                                   |
| Shared components and layouts are used through their `index`; `_` styled elements stay in their folder                                         | `boundaries/dependencies` (component elements), `starter/no-internal-styled-imports`; fixtures                                                                                   | `eslint/boundaries.js`, `eslint/plugin.js`                             |
| Styled elements are named `_<Component><Part>`, live in `styles.ts`, are imported by name; exports are explicit (no local `export *`)          | `starter/styled-element-names`, `no-restricted-imports` (styled outside styles), `no-restricted-syntax`; fixtures                                                                | `eslint.config.js`, `eslint/plugin.js`                                 |
| Shared UI never fetches; requests go through `apiClient`                                                                                       | boundaries (`@tanstack/react-query`, `msw` in UI), `no-restricted-globals`/`-properties` for `fetch`, XHR, WebSocket, EventSource, `sendBeacon` outside `src/api/http`; fixtures | `eslint.config.js`                                                     |
| Browser storage (`localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`) only in auth adapters, the language preference and mocks    | `no-restricted-globals`/`-properties` with an allow-list; fixtures                                                                                                               | `eslint.config.js`                                                     |
| Production code never imports demo, tests, stories, test utilities or mocks                                                                    | boundaries, `import/no-extraneous-dependencies`; fixtures; `check:build` inspects the shipped modules                                                                            | `eslint/boundaries.js`, `scripts/check-build.mjs`                      |
| Configuration is read only in `src/config`; invalid combinations cannot build                                                                  | `no-restricted-syntax`; the Zod schema, checked by `vite.config.ts` in every build and dev start; fixture `reads-import-meta-env`                                                | `src/config/schema.ts`                                                 |
| Architecture and safety rules are not suppressed inline                                                                                        | `starter/no-protected-suppression`, re-run by `arch:check` with inline config off (a blanket disable cannot hide itself)                                                         | `eslint/plugin.js`, `scripts/architecture/check.mjs`                   |
| Colors come from the theme; no stylesheets or other styling systems; no `transition: all` or inline transitions                                | Stylelint (`color-no-hex`, `color-named`, color functions, transition values); `no-restricted-imports`/`-syntax`; fixtures                                                       | `.stylelintrc.cjs`, `eslint.config.js`                                 |
| Every locale has the same keys and `{placeholders}`; literal keys exist; pseudo-locale current; keys typed                                     | `pnpm i18n:check` (+ `I18nKey` in `t()`)                                                                                                                                         | `scripts/i18n-check.mjs`, `scripts/lib/i18n.mjs`                       |
| Flow ids match their URL segment; step paths unique, ordered, routed; every `/flow/` route declared                                            | `validateFlowContract` on the real paths and routes (`pnpm test:run`)                                                                                                            | `src/flows/contract.ts`, `src/containers/routing/flowContract.test.ts` |
| A redirect arrives, also when somebody asks twice: `<Redirect>`, never `<Navigate>`                                                            | `no-restricted-imports`; fixture `view-uses-navigate`; unit tests                                                                                                                | `eslint.config.js`, `src/globals/navigation/Redirect.test.tsx`         |
| Docs reference existing files, headings and scripts; verify and CI agree                                                                       | `pnpm docs:check`                                                                                                                                                                | `scripts/check-docs.mjs`                                               |
| Tests never hit the network or an unknown endpoint                                                                                             | MSW fails the test on any unhandled request                                                                                                                                      | `src/test/setup.ts`                                                    |
| Coverage does not regress                                                                                                                      | global and per-module floors                                                                                                                                                     | `vitest.config.ts`                                                     |
| Components are accessible (names, roles, contrast, focus, WCAG 2.2 target size)                                                                | axe in every story (Chromium, WebKit) and on key pages (desktop and mobile)                                                                                                      | `.storybook/preview.tsx`, `e2e/fixtures.ts`                            |
| Nothing is wider than the screen, down to 320 px (WCAG 1.4.10)                                                                                 | measured with every axe check in e2e and in every design capture; key pages also at 320 px                                                                                       | `e2e/fixtures.ts` (`tooWide`, `expectFitsSmallScreen`)                 |
| Flow transitions settle and keep focus in the page, also under Strict Mode                                                                     | unit tests with and without Strict Mode; e2e on built apps and the dev server                                                                                                    | `src/containers/RouteTransitions`, `e2e/production`, `e2e/dev`         |
| The focus stays in the page when the focused control goes ("Try again", an edited row)                                                         | unit tests                                                                                                                                                                       | `src/globals/context/NavigationContext/useFocusKeeper.test.tsx`        |
| Motion respects `prefers-reduced-motion` (≤ 100 ms)                                                                                            | e2e measurement with a control test                                                                                                                                              | `e2e/fixtures.ts` (`longestMotion`)                                    |
| Runtime errors cannot hide behind passing e2e assertions; flaky tests fail                                                                     | page/console errors fail every e2e test (exempt: exact engine notices about deliberate markup, `ENGINE_NOTICES`); `failOnFlakyTests` on CI                                       | `e2e/fixtures.ts`, `playwright.config.ts`                              |
| What people download stays within budget; pages meant to load on demand do; assets resolve under the base path                                 | sizes as downloaded, the lazy routes read from the route tables, `index.html` URL check                                                                                          | `performance-budgets.json`, `scripts/check-build.mjs`                  |
| Reference images, plans and evidence never ship                                                                                                | `check:build` refuses modules from `design/` or `reports/`                                                                                                                       | `scripts/check-build.mjs`                                              |
| Composition plans are valid, match the images they were written from and map regions to real public exports, never internals                   | `pnpm design:check` (read-only; schema, hashes, cross-references, catalog facts, name collisions); tests with fixtures                                                           | `scripts/lib/design/check.mjs`                                         |
| Reviewed design baselines still match; missing ones fail; baselines are written only on request                                                | `pnpm design:regress` (Playwright snapshots, default thresholds, per platform)                                                                                                   | `playwright.design.config.ts`, `e2e/design/capture.spec.ts`            |
| Generated code follows the conventions; generators stay usable after adoption                                                                  | `pnpm gen:check` (runs in products too)                                                                                                                                          | `scripts/check-generator.mjs`                                          |
| What `pnpm catalog --task` recommends exists here: imports, files, headings, commands; every example works; questions people ask still find it | `pnpm test:tooling` (a list of questions people ask), a unit test that uses each example, and `pnpm gen:check` runs the advertised commands                                      | `scripts/lib/capabilities.test.mjs`, `scripts/catalog/examples`        |
| A confirmed write is never repeated or reported as failed because a later read fails                                                           | unit tests of the shared hook; the tests every `--pattern crud` feature gets                                                                                                     | `src/api/writes.ts`, `scripts/templates/feature`                       |
| The brand keeps readable contrast                                                                                                              | a test over every pair the components use                                                                                                                                        | `src/styles/themes/brand.test.ts`                                      |
| Runtime dependencies have no known high advisories                                                                                             | `pnpm audit --prod --audit-level=high`                                                                                                                                           | CI `audit`, `SECURITY.md`                                              |
| Commit messages are single-line Conventional Commits                                                                                           | commitlint (husky `commit-msg`)                                                                                                                                                  | `commitlint.config.cjs`                                                |

<!-- starter:session-start -->

With accounts, two more:

| Invariant                                                                                                                    | Enforced by                                                                         | Where                                                                |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Session ordering, deadlines and failure policy                                                                               | unit tests (races, adapter replacement, unmount, Strict Mode, timeouts, 401 policy) | `src/auth`, `src/containers/session`                                 |
| Public pages stay reachable in every session state; no address belongs to two groups; one identity never sees another's data | unit tests over every address of the real route tables; browser journeys            | `src/containers/routing`, `src/containers/AppRouter.public.test.tsx` |

<!-- starter:session-end -->

<!-- starter:maintenance-start -->

In the starter, two more:

| Invariant                                                                                                           | Enforced by                                                                                    | Where                                                    |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Adoption removes only unchanged starter code, all or nothing, and repeating it changes nothing                      | tests on a small project (refusals, failure injection, a killed run); the `lifecycle` scenario | `scripts/lib/adoption`, `scripts/adoption/lifecycle.mjs` |
| Every way to adopt leaves a product that passes its own checks, and whose checks still catch the product's mistakes | `pnpm adopt:check`                                                                             | `scripts/check-adoption.mjs`, `scripts/adoption`         |

<!-- starter:maintenance-end -->

## Not machine-checked: review these

The checks above are narrow on purpose. Reviewers (and agents) still own:

- **Product judgment:** whether a new shared component was needed at all,
  or whether an existing one (`pnpm catalog`) or a local wrapper would do;
  whether code belongs in a feature or a shared layer.
- **Domain neutrality of the starter** (in starter-maintenance mode) and of
  shared layers in a product.
- **Logic separation:** meaningful state, derived values and handlers in
  `logic.ts`; tiny presentational components without one.
- **Theme usage beyond colors:** spacing, typography and radii from tokens
  (structural sizes such as `max-width: 40rem` are fine); `Box` only as a
  visible surface.
- **Design fidelity:** whether a page matches its reference images. The
  design checks prove facts and structure (regions present, arrangement,
  containment); the agent records what it saw, and only a person sets
  `review.human` in a plan.
- **Accessibility beyond axe:** keyboard paths, focus order and focus
  return, announcements, sensible headings and labels. axe finds a subset of
  problems; it is not proof of accessibility.
- **Performance beyond budgets:** budgets catch size regressions, not slow
  renders or waterfalls.
- **Security and authorization:** the server authorizes every request; the
  client cannot.
- **Copy quality and translations** (the checks only prove the keys and
  placeholders exist).
- **Dynamic translation keys** (built from variables) are only type-checked
  when they come from a typed map.

## When a check fails

Fix the cause; the diagnostic names the approved alternative. Do not lower
a threshold, raise a budget, skip a test, disable Strict Mode or add a
suppression to make a change pass. Protected rules cannot be disabled inline
at all; other inline disables need a reason after `--`.

## Evolving limits deliberately

Products grow: budgets, coverage floors, rules and contracts are expected to
change — reviewably, never to hide a failure.

- **Performance budgets** (`performance-budgets.json`, kB as downloaded):
  - `initialJs`: the JavaScript of every visit. `onDemandJs`: the most any one
    page adds. `css`, `preloadedFonts`.
  - **Measure**: `pnpm build && pnpm check:build` prints each size next to its
    limit; `reports/build/dist.json` lists the modules of every chunk, so you
    see what came in.
  - **Remove eager weight first**: pages are loaded on demand by default
    (`pnpm gen view`); load what few people need with `import()`. A page that is
    registered as lazy and still lands in the first download fails the check.
  - **Then raise the limit**, in the change that needs it: sizes before and
    after and the cause in the commit, a little above the new size rather than
    a round number far above it. Never to turn an unexplained failure green.
  - Lower it when you removed weight, so that it keeps working.
- **Coverage floors** (`vitest.config.ts`): raise them as coverage grows.
  Lowering one needs a stated reason (code removed with its tests, a module
  moved) and an equivalent protection where the risk moved.
- **Boundary and lint rules:** change `eslint/boundaries.js` or
  `eslint.config.js` together with a fixture that proves the new rule, the
  docs, and an ADR when it changes the architecture
  (`docs/decisions/README.md`).
- **Contracts** (auth adapter, HTTP client, flow paths, generators): update
  the contract's tests, the recipe and `docs/migration-notes.md`.

Adding a check: add it to `pnpm verify` (`scripts/lib/verify-steps.mjs`),
to CI, and to this page; give it positive and negative fixtures or tests and
a diagnostic that says how to fix the problem. A check that has not finished
after 15 minutes is stopped and fails, so nobody waits for one that hangs.
When its log ends with everything done, it was Node: version 24 can lock itself
up while it exits
([nodejs/node#54918](https://github.com/nodejs/node/issues/54918)). Run it
again.
