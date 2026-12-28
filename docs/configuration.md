# Configuration

All configuration comes from `VITE_*` variables. `vite.config.ts` validates
them with one Zod schema (`src/config/schema.ts`) when the dev server, a build
or the tests start, and hands the result to the app. Application code reads it
only through `src/config` (`appConfig`, build flags, `basePath`); reading
`import.meta.env` anywhere else is a lint error.

> **`VITE_*` values are public.** Vite inlines them into the JavaScript
> bundle at build time. Never put secrets in them. Changing a value requires
> a rebuild — this is build-time configuration, not runtime configuration.

## Variables

| Variable            | Required    | Values                                    | Meaning                                                          |
| ------------------- | ----------- | ----------------------------------------- | ---------------------------------------------------------------- |
| `VITE_APP_NAME`     | no          | non-empty text (default `React Starter`)  | Display name (document title, header).                           |
| `VITE_API_BASE_URL` | with an API | `https://…`, `http://localhost…`, `/path` | API origin or root-relative path, no trailing slash needed.      |
| `VITE_DEMO_MODE`    | no          | `true` / `false` (default `false`)        | Labelled demo/preview build: allows mocks in a production build. |
| `VITE_ENABLE_MOCKS` | no          | `true` / `false` (default `false`)        | Start the MSW worker (in-browser mock API) before rendering.     |

<!-- starter:session-start -->

With accounts, `VITE_API_BASE_URL` is always required, and one more is:

| Variable             | Values                           | Meaning                                        |
| -------------------- | -------------------------------- | ---------------------------------------------- |
| `VITE_AUTH_PROVIDER` | `session` (starter also: `demo`) | Which `AuthAdapter` the composition root wires |

<!-- starter:session-end -->

A `public` product starts without an API address. The dev server and the build
ask for it as soon as a page uses the API client.

Booleans must be exactly `true` or `false` (`yes`, `1`, `TRUE` are rejected
instead of guessed). Empty values count as unset.

### Rules that make invalid combinations unbuildable

- In a production build (`vite build`) without demo mode:
  `VITE_ENABLE_MOCKS=true` is rejected, and `VITE_API_BASE_URL` must use
  `https://` (plain `http://` only for localhost).
- Every problem is reported at once, with a pointer to this page, for example:

```
Invalid application configuration:
  - VITE_API_BASE_URL is required
  - VITE_ENABLE_MOCKS=true is not allowed in a production build unless VITE_DEMO_MODE=true.
See .env.example and docs/configuration.md.
```

<!-- starter:demo-start -->

- `VITE_AUTH_PROVIDER=demo` requires `VITE_DEMO_MODE=true` (the demo adapter
  signs in anyone). Demo mode also enables DemoHub and the public onboarding
  preview.

<!-- starter:demo-end -->

## Modes and committed defaults

| Command           | Mode          | File               | Setup                                                        |
| ----------------- | ------------- | ------------------ | ------------------------------------------------------------ |
| `pnpm start`      | `development` | `.env.development` | Mock API (MSW)                                               |
| `pnpm test*`      | `test`        | `.env.test`        | Tests start the MSW Node server themselves                   |
| `pnpm storybook*` | `storybook`   | `.env.storybook`   | Mock API for stories that fetch                              |
| `pnpm build`      | `production`  | `.env.production`  | No mocks; **`VITE_API_BASE_URL` comes from the environment** |

<!-- starter:demo-start -->

The starter also has `pnpm build:demo` (mode `demo`, `.env.demo`): the
labelled demo build behind its GitHub Pages preview. Adoption removes it.

<!-- starter:demo-end -->

Override locally with `.env.local` / `.env.<mode>.local` (gitignored), or with
real environment variables in CI/CD (they win over files). Example:

```bash
VITE_API_BASE_URL=https://api.example.com pnpm build
```

Storybook pins `.env.storybook` explicitly (`.storybook/vite.config.ts`),
because Storybook itself loads `.env.<NODE_ENV>` into `process.env` first.

## Build flags vs `appConfig`

- `appConfig` (`src/config/index.ts`) is the parsed, typed object for normal
  use.
- `DEMO_MODE`, `MOCKS_ENABLED`, `IS_DEV` (`src/config/buildFlags.ts`) compare
  string literals that Vite replaces at build time. Use them — not
  `appConfig` — to gate code that must be **physically absent** from a build
  (`if (MOCKS_ENABLED) await import('mocks/browser')`). `pnpm check:build`
  verifies that real builds contain no demo or mock code.

## Base path

Assets are served from `/` unless:

- `BASE_PATH=/sub/` is set (must start and end with `/`), or
- `GITHUB_PAGES=true` derives `/<repo>/` from `GITHUB_PAGES_REPO` or
  `GITHUB_REPOSITORY`.

Routing uses hash URLs (`/#/about`), so only asset URLs depend on the base.
`pnpm check:build --base /sub/` verifies `index.html` references, and the e2e
suite runs the build under a sub-path (project `production-subpath`).

## Ports of the end-to-end tests

The test servers use ports from 4173 on. When something of yours is there,
move all of them: `E2E_PORT_BASE=5173 pnpm test:e2e`.

## Adding a variable

1. Add it to `envSchema` (and `AppConfig`) in `src/config/schema.ts`, with
   cross-field rules in `parseAppConfig` if needed.
2. Declare it in `src/vite-env.d.ts` (strict `import.meta.env`: undeclared
   variables do not type-check).
3. Document it in `.env.example` and in the table above; set it in the
   committed `.env.*` files that need it.
4. Add cases to `src/config/schema.test.ts`.
